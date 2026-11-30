import "server-only";
import { ApiError } from "./api";
import { db } from "./db";
import { canCharge } from "./finance";
import { hasModule, moduleEnabled, type ModuleId } from "./modules";
import { addDays, toLocal, zonedToUtc, type DateStr } from "./time";

type Member = { id: string; role: string; permissions: string };

/** Vender/gerenciar assinaturas e pacotes: quem recebe pagamento, com o módulo ligado. */
type PlanCompany = { modules: string; plan: string; planUntil: Date | null; vip: boolean };

export function assertModule(m: Member, company: PlanCompany, mod: ModuleId) {
  if (!moduleEnabled(company, mod)) throw new ApiError(404, "Recurso desligado nos dados da empresa");
  if (!hasModule(company, mod)) throw new ApiError(402, "Assinaturas e pacotes fazem parte do plano Pro");
  if (!canCharge(m)) throw new ApiError(403, "Peça para a recepção ou o dono");
}

/** Mesmo dia do mês seguinte (31/jan → 28/fev). */
export function addMonths(date: DateStr, n: number): DateStr {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export function monthRange(date: DateStr, tz: string) {
  const first = `${date.slice(0, 7)}-01`;
  return { start: zonedToUtc(first, 0, tz), end: zonedToUtc(addMonths(first, 1), 0, tz) };
}

export const parseIds = (v: string): string[] => {
  try {
    const x = JSON.parse(v);
    return Array.isArray(x) ? x.filter((i): i is string => typeof i === "string") : [];
  } catch {
    return [];
  }
};

/** Usos da assinatura no mês da data informada. */
export async function subscriptionUses(subId: string, date: DateStr, tz: string, ignoreAppointmentId?: string) {
  const { start, end } = monthRange(date, tz);
  return db.appointment.count({
    where: { coverKind: "SUBSCRIPTION", coverId: subId, status: "DONE", startAt: { gte: start, lt: end }, ...(ignoreAppointmentId ? { id: { not: ignoreAppointmentId } } : {}) },
  });
}

export async function packageUses(pkgIds: string[]) {
  if (!pkgIds.length) return new Map<string, number>();
  const rows = await db.appointment.groupBy({ by: ["coverId"], where: { coverKind: "PACKAGE", coverId: { in: pkgIds }, status: "DONE" }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.coverId as string, r._count._all]));
}

export type CoverOption = { kind: "SUBSCRIPTION" | "PACKAGE"; id: string; title: string; detail: string; available: boolean };

/** O que pode pagar este atendimento: assinatura do cliente que cobre o serviço ou pacote com sessões. */
export async function coverOptions(
  company: PlanCompany & { id: string; timezone: string },
  appt: { id: string; clientId: string; serviceId: string; startAt: Date },
): Promise<CoverOption[]> {
  const tz = company.timezone;
  const date = toLocal(appt.startAt, tz).date;
  const out: CoverOption[] = [];

  if (hasModule(company, "assinaturas")) {
    const subs = await db.clientSubscription.findMany({
      where: { companyId: company.id, clientId: appt.clientId, status: "ACTIVE" },
      include: { plan: true },
    });
    for (const s of subs) {
      const ids = parseIds(s.plan.serviceIds);
      if (ids.length && !ids.includes(appt.serviceId)) continue;
      const used = await subscriptionUses(s.id, date, tz, appt.id);
      const limit = s.plan.usesPerMonth;
      const paid = s.paidUntil >= date;
      const left = limit === null ? null : limit - used;
      out.push({
        kind: "SUBSCRIPTION",
        id: s.id,
        title: s.plan.name,
        detail: !paid ? `Mensalidade vencida em ${s.paidUntil.split("-").reverse().join("/")}` : left === null ? `Ilimitado · ${used} uso(s) no mês` : `${used} de ${limit} usos no mês`,
        available: paid && (left === null || left > 0),
      });
    }
  }

  if (hasModule(company, "pacotes")) {
    const pkgs = await db.clientPackage.findMany({
      where: { companyId: company.id, clientId: appt.clientId, serviceId: appt.serviceId, canceledAt: null },
      include: { service: { select: { name: true } } },
      orderBy: { soldAt: "asc" },
    });
    const uses = await packageUses(pkgs.map((p) => p.id));
    for (const p of pkgs) {
      const used = uses.get(p.id) ?? 0;
      if (used >= p.sessions) continue;
      const expired = p.expiresOn !== null && p.expiresOn < date;
      out.push({
        kind: "PACKAGE",
        id: p.id,
        title: `Pacote ${p.service.name}`,
        detail: expired ? `Venceu em ${p.expiresOn!.split("-").reverse().join("/")}` : `Sessão ${used + 1} de ${p.sessions}`,
        available: !expired,
      });
    }
  }
  return out;
}

export { addDays };
