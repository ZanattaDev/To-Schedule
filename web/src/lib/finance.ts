import "server-only";
import { ApiError } from "./api";
import { db } from "./db";
import { hasPermission } from "./permissions";
import { addDays, isDateStr, toLocal, zonedToUtc, type DateStr } from "./time";
import type { Summary } from "./finance-shared";

type Member = { id: string; role: string; permissions: string };
type CompanyFees = { feeDebitBp: number; feeCreditBp: number; feePixBp: number; commissionOnNet: boolean; timezone: string };

export function assertFinance(m: Member) {
  if (!hasPermission(m, "financeiro")) throw new ApiError(403, "Sem acesso ao financeiro");
}

/** Receber pagamento: dono, recepção ou quem tem acesso ao financeiro. */
export function canCharge(m: Member) {
  return m.role !== "PROFESSIONAL" || hasPermission(m, "financeiro");
}
export function assertCharge(m: Member) {
  if (!canCharge(m)) throw new ApiError(403, "Peça para a recepção registrar o pagamento");
}

export function feeFor(method: string, amountCents: number, c: CompanyFees) {
  const bp = method === "DEBIT" ? c.feeDebitBp : method === "CREDIT" ? c.feeCreditBp : method === "PIX" ? c.feePixBp : 0;
  return Math.round((amountCents * bp) / 10_000);
}

export function readPeriod(params: URLSearchParams, tz: string) {
  const today = toLocal(new Date(), tz).date;
  let from = params.get("from") ?? "";
  let to = params.get("to") ?? "";
  if (!isDateStr(from)) from = `${today.slice(0, 7)}-01`;
  if (!isDateStr(to)) to = today;
  if (to < from) [from, to] = [to, from];
  // no máximo 1 ano por consulta
  if (Date.parse(to) - Date.parse(from) > 366 * 86_400_000) from = addDays(to, -366);
  return { from, to, today, start: zonedToUtc(from, 0, tz), end: zonedToUtc(addDays(to, 1), 0, tz) };
}

const days = (from: DateStr, to: DateStr) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

/** Atendimentos concluídos que ainda não foram pagos (total ou parcialmente). */
export async function receivables(companyId: string, upTo?: Date) {
  const appts = await db.appointment.findMany({
    where: { companyId, status: "DONE", ...(upTo ? { startAt: { lt: upTo } } : {}) },
    select: {
      id: true, startAt: true, priceCents: true, discountCents: true, providerId: true,
      client: { select: { name: true } }, service: { select: { name: true } },
      payments: { where: { voidedAt: null }, select: { amountCents: true } },
    },
    orderBy: { startAt: "desc" },
    take: 2000,
  });
  return appts
    .map((a) => ({ ...a, dueCents: a.priceCents - a.discountCents - a.payments.reduce((t, p) => t + p.amountCents, 0) }))
    .filter((a) => a.dueCents > 0);
}

/** Comissão de cada profissional sobre os atendimentos concluídos no período. */
export async function commissions(companyId: string, company: CompanyFees, start: Date, end: Date, onlyProvider?: string) {
  const appts = await db.appointment.findMany({
    where: { companyId, status: "DONE", startAt: { gte: start, lt: end }, ...(onlyProvider ? { providerId: onlyProvider } : {}) },
    select: { providerId: true, priceCents: true, discountCents: true, serviceId: true, payments: { where: { voidedAt: null }, select: { feeCents: true } } },
  });
  const providers = await db.membership.findMany({
    where: { companyId, ...(onlyProvider ? { id: onlyProvider } : { OR: [{ isProvider: true }, { id: { in: [...new Set(appts.map((a) => a.providerId))] } }] }) },
    select: { id: true, color: true, commissionPct: true, user: { select: { name: true } } },
  });
  return providers
    .map((p) => {
      const mine = appts.filter((a) => a.providerId === p.id);
      const revenue = mine.reduce((t, a) => t + a.priceCents - a.discountCents, 0);
      const fees = mine.reduce((t, a) => t + a.payments.reduce((s, x) => s + x.feeCents, 0), 0);
      const base = company.commissionOnNet ? revenue - fees : revenue;
      return { id: p.id, name: p.user.name, color: p.color, pct: p.commissionPct, count: mine.length, revenueCents: revenue, baseCents: base, commissionCents: Math.round((base * p.commissionPct) / 100) };
    })
    .sort((a, b) => b.revenueCents - a.revenueCents);
}

export async function summary(company: CompanyFees & { id: string }, from: DateStr, to: DateStr): Promise<Summary> {
  const tz = company.timezone;
  const start = zonedToUtc(from, 0, tz);
  const end = zonedToUtc(addDays(to, 1), 0, tz);
  const len = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  const prevStart = zonedToUtc(addDays(from, -len), 0, tz);

  const [payments, prev, appts, expenses, recv, comm] = await Promise.all([
    db.payment.findMany({ where: { companyId: company.id, voidedAt: null, paidAt: { gte: start, lt: end } }, select: { method: true, amountCents: true, feeCents: true, paidAt: true, kind: true } }),
    db.payment.aggregate({ where: { companyId: company.id, voidedAt: null, paidAt: { gte: prevStart, lt: start } }, _sum: { amountCents: true } }),
    db.appointment.findMany({
      where: { companyId: company.id, status: "DONE", startAt: { gte: start, lt: end } },
      select: { priceCents: true, discountCents: true, service: { select: { id: true, name: true, color: true } } },
    }),
    db.expense.findMany({ where: { companyId: company.id, date: { gte: from, lte: to } }, select: { amountCents: true, category: true, date: true, paidAt: true } }),
    receivables(company.id),
    commissions(company.id, company, start, end),
  ]);

  const gross = payments.reduce((t, p) => t + p.amountCents, 0);
  const fees = payments.reduce((t, p) => t + p.feeCents, 0);
  // Comissão entra pelo que foi gerado no período (competência); o lançamento da comissão paga
  // é só a saída do dinheiro, então fica fora das despesas para não contar duas vezes.
  const opExpenses = expenses.filter((e) => e.category !== "COMISSOES");
  const expTotal = opExpenses.reduce((t, e) => t + e.amountCents, 0);
  const commissionTotal = comm.reduce((t, c) => t + c.commissionCents, 0);
  const svcRevenue = appts.reduce((t, a) => t + a.priceCents - a.discountCents, 0);

  const dailyMap = new Map(days(from, to).map((d) => [d, { date: d, revenueCents: 0, expensesCents: 0 }]));
  for (const p of payments) {
    const d = dailyMap.get(toLocal(p.paidAt, tz).date);
    if (d) d.revenueCents += p.amountCents;
  }
  for (const e of opExpenses) {
    const d = dailyMap.get(e.date);
    if (d) d.expensesCents += e.amountCents;
  }

  const group = <T, K extends string>(list: T[], key: (x: T) => K, val: (x: T) => number) => {
    const m = new Map<K, { cents: number; count: number }>();
    for (const x of list) {
      const g = m.get(key(x)) ?? { cents: 0, count: 0 };
      g.cents += val(x);
      g.count++;
      m.set(key(x), g);
    }
    return m;
  };
  const byMethod = [...group(payments, (p) => p.method, (p) => p.amountCents)].map(([method, g]) => ({ method, ...g })).sort((a, b) => b.cents - a.cents);
  const svc = new Map<string, { id: string; name: string; color: string; count: number; revenueCents: number }>();
  for (const a of appts) {
    const s = svc.get(a.service.id) ?? { ...a.service, count: 0, revenueCents: 0 };
    s.count++;
    s.revenueCents += a.priceCents - a.discountCents;
    svc.set(a.service.id, s);
  }
  const byCategory = [...group(opExpenses, (e) => e.category, (e) => e.amountCents)].map(([category, g]) => ({ category, cents: g.cents })).sort((a, b) => b.cents - a.cents);

  return {
    from,
    to,
    grossCents: gross,
    feesCents: fees,
    netCents: gross - fees,
    expensesCents: expTotal,
    expensesPaidCents: opExpenses.filter((e) => e.paidAt).reduce((t, e) => t + e.amountCents, 0),
    profitCents: gross - fees - expTotal - commissionTotal,
    prevGrossCents: prev._sum.amountCents ?? 0,
    appointments: appts.length,
    avgTicketCents: appts.length ? Math.round(svcRevenue / appts.length) : 0,
    receivableCents: recv.reduce((t, r) => t + r.dueCents, 0),
    receivableCount: recv.length,
    commissionDueCents: commissionTotal,
    productCents: payments.filter((p) => p.kind !== "SERVICE").reduce((t, p) => t + p.amountCents, 0),
    daily: [...dailyMap.values()],
    byMethod,
    byProvider: comm.filter((c) => c.count > 0).map((c) => ({ id: c.id, name: c.name, color: c.color, count: c.count, revenueCents: c.revenueCents, commissionCents: c.commissionCents, pct: c.pct })),
    byService: [...svc.values()].sort((a, b) => b.revenueCents - a.revenueCents),
    byCategory,
  };
}

export async function openCashSession(companyId: string) {
  return db.cashSession.findFirst({ where: { companyId, closedAt: null }, orderBy: { openedAt: "desc" } });
}
