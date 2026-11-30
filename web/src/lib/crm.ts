import "server-only";
import { ApiError } from "./api";
import { db } from "./db";
import { hasPermission } from "./permissions";
import { toLocal } from "./time";
import type { ClientMetrics, Segment } from "./crm-shared";

const DAY = 86_400_000;
const OPEN = ["SCHEDULED", "CONFIRMED"];

type Agg = { visits: number; spent: number; first: Date | null; last: Date | null; next: Date | null; noShows: number };

/** Agrega o histórico de atendimentos de vários clientes de uma vez (3 consultas, qualquer quantidade). */
export async function aggregateClients(companyId: string, clientIds?: string[]) {
  const where = { companyId, ...(clientIds ? { clientId: { in: clientIds } } : {}) };
  const now = new Date();
  const [done, upcoming, noShows] = await Promise.all([
    db.appointment.groupBy({
      by: ["clientId"],
      where: { ...where, status: "DONE" },
      _count: { _all: true },
      _sum: { priceCents: true },
      _min: { startAt: true },
      _max: { startAt: true },
    }),
    db.appointment.groupBy({ by: ["clientId"], where: { ...where, status: { in: OPEN }, startAt: { gte: now } }, _min: { startAt: true } }),
    db.appointment.groupBy({ by: ["clientId"], where: { ...where, status: "NO_SHOW" }, _count: { _all: true } }),
  ]);
  const map = new Map<string, Agg>();
  const get = (id: string) => {
    let a = map.get(id);
    if (!a) map.set(id, (a = { visits: 0, spent: 0, first: null, last: null, next: null, noShows: 0 }));
    return a;
  };
  for (const r of done) Object.assign(get(r.clientId), { visits: r._count._all, spent: r._sum.priceCents ?? 0, first: r._min.startAt, last: r._max.startAt });
  for (const r of upcoming) get(r.clientId).next = r._min.startAt;
  for (const r of noShows) get(r.clientId).noShows = r._count._all;
  return map;
}

/** Segmentação RFM simplificada, pensada para salão/barbearia (cliente volta a cada poucas semanas). */
export function segmentOf(a: Agg | undefined, createdAt: Date, now = new Date()): Segment {
  const daysSince = a?.last ? Math.floor((now.getTime() - a.last.getTime()) / DAY) : null;
  const interval = a && a.visits >= 2 && a.first && a.last ? (a.last.getTime() - a.first.getTime()) / DAY / (a.visits - 1) : null;
  const hasNext = Boolean(a?.next);

  if (!a || a.visits === 0) {
    const age = (now.getTime() - createdAt.getTime()) / DAY;
    return hasNext || age <= 60 ? "NEW" : "LOST";
  }
  if (!hasNext && daysSince !== null && daysSince > 90) return "LOST";
  if (!hasNext && daysSince !== null && daysSince > Math.max(30, (interval ?? 30) * 1.5)) return "AT_RISK";
  if (a.visits >= 5 && (hasNext || (daysSince ?? 999) <= 45)) return "VIP";
  if (a.visits <= 1) return "NEW";
  return "ACTIVE";
}

export function metricsOf(a: Agg | undefined, createdAt: Date, tz: string, now = new Date()): ClientMetrics {
  const visits = a?.visits ?? 0;
  const day = (d: Date | null) => (d ? toLocal(d, tz).date : null);
  return {
    visits,
    spentCents: a?.spent ?? 0,
    avgTicketCents: visits ? Math.round((a?.spent ?? 0) / visits) : 0,
    firstVisit: day(a?.first ?? null),
    lastVisit: day(a?.last ?? null),
    nextAppointment: a?.next ? a.next.toISOString() : null,
    noShows: a?.noShows ?? 0,
    // por dia do calendário no fuso da empresa ("ontem" é ontem, mesmo que tenha sido há 20 horas)
    daysSinceLast: a?.last ? Math.round((Date.parse(toLocal(now, tz).date) - Date.parse(toLocal(a.last, tz).date)) / DAY) : null,
    avgIntervalDays: a && a.visits >= 2 && a.first && a.last ? Math.round((a.last.getTime() - a.first.getTime()) / DAY / (a.visits - 1)) : null,
    segment: segmentOf(a, createdAt, now),
  };
}

export function assertCrm(m: { role: string; permissions: string }) {
  if (!hasPermission(m, "clientes")) throw new ApiError(403, "Sem acesso aos clientes");
}

export async function findClient(companyId: string, id: string) {
  const c = await db.client.findFirst({ where: { id, companyId, erasedAt: null } });
  if (!c) throw new ApiError(404, "Cliente não encontrado");
  return c;
}

/** Outro cliente da empresa já usa esse telefone? */
export async function phoneTaken(companyId: string, phone: string | null | undefined, exceptId?: string) {
  if (!phone) return null;
  return db.client.findFirst({
    where: { companyId, phone, erasedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true, name: true },
  });
}
