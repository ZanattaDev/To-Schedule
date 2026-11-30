import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertCanTouchProvider, getProvider } from "@/lib/agenda";
import { cancelNote } from "@/lib/agenda-shared";
import { db } from "@/lib/db";
import { isDateStr, toLocal, zonedToUtc } from "@/lib/time";

const schema = z.object({
  providerId: z.string().max(40),
  date: z.string().refine(isDateStr, "Data inválida"),
  startMin: z.number().int().min(0).max(24 * 60),
  endDate: z.string().refine(isDateStr, "Data inválida").optional(),
  endMin: z.number().int().min(0).max(24 * 60),
  reason: z.string().trim().max(120).optional(),
  // o que fazer se já houver cliente marcado nesse período
  onConflict: z.enum(["ask", "keep", "cancel"]).default("ask"),
});

export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  const body = await readBody(req, schema);
  assertCanTouchProvider(membership, body.providerId);
  await getProvider(company.id, body.providerId);
  const tz = company.timezone;
  const startAt = zonedToUtc(body.date, body.startMin, tz);
  const endAt = zonedToUtc(body.endDate ?? body.date, body.endMin, tz);
  if (endAt <= startAt) throw new ApiError(422, "O fim precisa ser depois do início");
  if (endAt.getTime() - startAt.getTime() > 60 * 24 * 60 * 60_000) throw new ApiError(422, "Bloqueio de no máximo 60 dias");
  const now = new Date();
  if (endAt <= now) throw new ApiError(422, "Esse horário já passou");

  const result = await db.$transaction(async (tx) => {
    // cria primeiro: já segura a escrita, e nenhum agendamento novo escapa da conferência
    const block = await tx.timeBlock.create({
      data: { membershipId: body.providerId, startAt, endAt, reason: body.reason || null },
    });
    // só horários que ainda não começaram: o que já aconteceu não é cancelado
    const found = await tx.appointment.findMany({
      where: {
        companyId: company.id,
        providerId: body.providerId,
        status: { in: ["SCHEDULED", "CONFIRMED"] },
        startAt: { lt: endAt, gt: now },
        endAt: { gt: startAt },
      },
      include: {
        client: { select: { name: true, phone: true } },
        service: { select: { name: true } },
        payments: { where: { voidedAt: null }, select: { id: true } },
      },
      orderBy: { startAt: "asc" },
    });
    const conflicts = found.map((a) => {
      const s = toLocal(a.startAt, tz);
      return { id: a.id, client: a.client.name, phone: a.client.phone, service: a.service.name, date: s.date, startMin: s.minutes, paid: a.payments.length > 0 };
    });
    // lançar o erro desfaz o bloqueio criado acima
    if (conflicts.length && body.onConflict === "ask") {
      throw new ApiError(409, "Já tem cliente marcado nesse período", { conflicts });
    }
    const canceled: typeof conflicts = [];
    if (body.onConflict === "cancel") {
      for (const a of found) {
        // pago não é cancelado sozinho: precisa estornar antes
        if (a.payments.length) continue;
        await tx.appointment.update({
          where: { id: a.id },
          data: { status: "CANCELED", notes: cancelNote(a.notes, body.reason || "Horário bloqueado"), coverKind: null, coverId: null, discountCents: a.coverKind ? 0 : a.discountCents },
        });
        canceled.push(conflicts.find((c) => c.id === a.id)!);
      }
    }
    return { id: block.id, canceled, kept: conflicts.filter((c) => !canceled.includes(c)) };
    // férias podem cancelar muitos horários de uma vez: dá mais tempo que o padrão (5s)
  }, { maxWait: 10_000, timeout: 30_000 });

  return json({ ok: true, ...result }, 201);
});
