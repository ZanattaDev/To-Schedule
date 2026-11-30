import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { agendaScope, assertCanTouchProvider, assertNotBlocked, assertSlotAvailable, blocksOver, FREEING, getProvider } from "@/lib/agenda";
import { db } from "@/lib/db";
import { onlyDigits } from "@/lib/documents";
import { isDateStr, zonedToUtc } from "@/lib/time";

const schema = z.object({
  providerId: z.string().max(40),
  serviceId: z.string().max(40),
  date: z.string().refine(isDateStr, "Data inválida"),
  startMin: z.number().int().min(0).max(24 * 60 - 5),
  clientId: z.string().max(40).optional(),
  newClient: z
    .object({
      name: z.string().trim().min(2, "Nome do cliente").max(120),
      phone: z.string().max(30).transform(onlyDigits).optional(),
    })
    .optional(),
  notes: z.string().trim().max(500).optional(),
  outsideHours: z.boolean().optional(),
});

export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  const { all } = agendaScope(membership);
  const body = await readBody(req, schema);
  assertCanTouchProvider(membership, body.providerId);
  await getProvider(company.id, body.providerId);

  const service = await db.service.findFirst({
    where: { id: body.serviceId, companyId: company.id, active: true },
    include: { providers: { where: { membershipId: body.providerId } } },
  });
  if (!service) throw new ApiError(404, "Serviço não encontrado");
  if (service.providers.length === 0) throw new ApiError(422, "Esse profissional não faz esse serviço");

  if (!body.clientId && !body.newClient) throw new ApiError(422, "Escolha ou cadastre o cliente", { fields: { client: "Escolha o cliente" } });
  const tz = company.timezone;

  await assertSlotAvailable({
    providerId: body.providerId,
    date: body.date,
    startMin: body.startMin,
    duration: service.durationMin,
    tz,
    // encaixe fora do expediente só para dono/recepção
    outsideHours: Boolean(body.outsideHours && all),
  });

  const startAt = zonedToUtc(body.date, body.startMin, tz);
  const endAt = new Date(startAt.getTime() + service.durationMin * 60_000);

  const appointment = await db.$transaction(async (tx) => {
    let clientId = body.clientId;
    if (clientId) {
      const exists = await tx.client.findFirst({ where: { id: clientId, companyId: company.id, erasedAt: null }, select: { id: true } });
      if (!exists) throw new ApiError(404, "Cliente não encontrado");
    } else {
      // Mesmo telefone = mesmo cliente: evita ficha duplicada quando a recepção não achou na busca
      const phone = body.newClient!.phone || null;
      const existing = phone ? await tx.client.findFirst({ where: { companyId: company.id, phone, erasedAt: null }, select: { id: true } }) : null;
      clientId = existing?.id ?? (await tx.client.create({ data: { companyId: company.id, name: body.newClient!.name, phone } })).id;
    }
    const created = await tx.appointment.create({
      data: {
        companyId: company.id,
        providerId: body.providerId,
        serviceId: service.id,
        clientId,
        startAt,
        endAt,
        priceCents: service.priceCents,
        notes: body.notes || null,
        createdById: membership.id,
      },
    });
    // Rechecagem dentro da transação: dois pedidos ao mesmo tempo não marcam o mesmo horário.
    const clash = await tx.appointment.count({
      where: { providerId: body.providerId, id: { not: created.id }, status: { notIn: FREEING }, startAt: { lt: endAt }, endAt: { gt: startAt } },
    });
    if (clash > 0) throw new ApiError(409, "Alguém acabou de marcar esse horário. Escolha outro.", { conflict: true });
    assertNotBlocked(await tx.timeBlock.count({ where: blocksOver(body.providerId, startAt, endAt) }));
    return created;
  });

  return json({ ok: true, id: appointment.id }, 201);
});
