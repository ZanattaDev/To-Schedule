import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { aggregateClients, assertCrm, findClient, metricsOf, phoneTaken } from "@/lib/crm";
import { parseTags } from "@/lib/crm-shared";
import { clientSchema } from "@/lib/client-schema";
import { db } from "@/lib/db";
import { toLocal } from "@/lib/time";

/** Ficha completa: dados, métricas, preferidos, gasto por mês, histórico e anotações. */
export const GET = apiRoute(async (_req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertCrm(membership);
  const client = await findClient(company.id, id);
  const tz = company.timezone;

  const [agg, history, notes, favService, favProvider] = await Promise.all([
    aggregateClients(company.id, [id]),
    db.appointment.findMany({
      where: { clientId: id, companyId: company.id },
      include: { service: { select: { name: true, color: true } }, provider: { select: { color: true, user: { select: { name: true } } } } },
      orderBy: { startAt: "desc" },
      take: 60,
    }),
    db.clientNote.findMany({
      where: { clientId: id },
      include: { author: { select: { user: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.appointment.groupBy({ by: ["serviceId"], where: { clientId: id, status: "DONE" }, _count: { _all: true }, orderBy: { _count: { serviceId: "desc" } }, take: 1 }),
    db.appointment.groupBy({ by: ["providerId"], where: { clientId: id, status: "DONE" }, _count: { _all: true }, orderBy: { _count: { providerId: "desc" } }, take: 1 }),
  ]);

  // Gasto nos últimos 6 meses (para o mini gráfico)
  const nowLocal = toLocal(new Date(), tz).date;
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(+nowLocal.slice(0, 4), +nowLocal.slice(5, 7) - 1 - (5 - i), 1));
    return d.toISOString().slice(0, 7);
  });
  const monthly = months.map((m) => ({
    month: m,
    cents: history.filter((h) => h.status === "DONE" && toLocal(h.startAt, tz).date.startsWith(m)).reduce((t, h) => t + h.priceCents, 0),
  }));

  const [svc, prov] = await Promise.all([
    favService[0] ? db.service.findUnique({ where: { id: favService[0].serviceId }, select: { name: true } }) : null,
    favProvider[0] ? db.membership.findUnique({ where: { id: favProvider[0].providerId }, select: { user: { select: { name: true } } } }) : null,
  ]);

  return json({
    client: {
      id: client.id,
      name: client.name,
      phone: client.phone,
      email: client.email,
      birthDate: client.birthDate,
      gender: client.gender,
      instagram: client.instagram,
      source: client.source,
      notes: client.notes,
      tags: parseTags(client.tags),
      marketingOptIn: client.marketingOptIn,
      createdAt: client.createdAt.toISOString(),
    },
    metrics: metricsOf(agg.get(id), client.createdAt, tz),
    favorite: {
      service: svc ? { name: svc.name, times: favService[0]._count._all } : null,
      provider: prov ? { name: prov.user.name, times: favProvider[0]._count._all } : null,
    },
    monthly,
    history: history.map((h) => {
      const s = toLocal(h.startAt, tz);
      return {
        id: h.id,
        date: s.date,
        startMin: s.minutes,
        status: h.status,
        priceCents: h.priceCents,
        notes: h.notes,
        service: h.service,
        provider: { name: h.provider.user.name, color: h.provider.color },
      };
    }),
    notes: notes.map((n) => ({ id: n.id, text: n.text, createdAt: n.createdAt.toISOString(), author: n.author?.user.name ?? null, mine: n.authorId === membership.id })),
    canErase: membership.role === "OWNER",
    today: nowLocal,
  });
});

export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertCrm(membership);
  await findClient(company.id, id);
  const data = await readBody(req, clientSchema);
  const dup = await phoneTaken(company.id, data.phone, id);
  if (dup) throw new ApiError(409, `Esse telefone já é de ${dup.name}`, { fields: { phone: "Telefone já cadastrado" }, existingId: dup.id });
  await db.client.update({ where: { id }, data });
  return json({ ok: true });
});

/**
 * LGPD (direito de eliminação): apaga os dados pessoais e as anotações.
 * Os atendimentos ficam, anônimos, porque compõem o faturamento da empresa.
 */
export const DELETE = apiRoute(async (_req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertCrm(membership);
  if (membership.role !== "OWNER") throw new ApiError(403, "Só o dono pode apagar os dados de um cliente");
  await findClient(company.id, id);
  await db.$transaction([
    db.clientNote.deleteMany({ where: { clientId: id } }),
    db.appointment.updateMany({ where: { clientId: id }, data: { notes: null } }),
    db.client.update({
      where: { id },
      data: { name: "Cliente removido", phone: null, email: null, birthDate: null, gender: null, instagram: null, notes: null, tags: "[]", source: null, marketingOptIn: false, erasedAt: new Date() },
    }),
  ]);
  await logAuthEvent("client_erased", membership.userId, id);
  return json({ ok: true });
});
