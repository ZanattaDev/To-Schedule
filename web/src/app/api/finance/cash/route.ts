import { apiRoute, json, requireApiMembership } from "@/lib/api";
import { assertCharge, openCashSession, receivables } from "@/lib/finance";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { addDays, isDateStr, toLocal, zonedToUtc } from "@/lib/time";

/** Caixa do dia: recebimentos, sessão aberta, comandas a receber. */
export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCharge(membership);
  const tz = company.timezone;
  const today = toLocal(new Date(), tz).date;
  const q = req.nextUrl.searchParams.get("date") ?? "";
  const date = isDateStr(q) ? q : today;
  const start = zonedToUtc(date, 0, tz);
  const end = zonedToUtc(addDays(date, 1), 0, tz);

  const [payments, session, lastClosed, recv] = await Promise.all([
    db.payment.findMany({
      where: { companyId: company.id, paidAt: { gte: start, lt: end } },
      include: {
        appointment: { select: { client: { select: { name: true } }, service: { select: { name: true } }, provider: { select: { user: { select: { name: true } } } } } },
        receivedBy: { select: { user: { select: { name: true } } } },
      },
      orderBy: { paidAt: "desc" },
    }),
    openCashSession(company.id),
    db.cashSession.findFirst({ where: { companyId: company.id, closedAt: { not: null } }, orderBy: { closedAt: "desc" } }),
    receivables(company.id, end),
  ]);

  const valid = payments.filter((p) => !p.voidedAt);
  const byMethod: Record<string, number> = {};
  for (const p of valid) byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amountCents;

  let sessionInfo = null;
  if (session) {
    const cash = await db.payment.aggregate({ where: { cashSessionId: session.id, method: "CASH", voidedAt: null }, _sum: { amountCents: true } });
    sessionInfo = {
      id: session.id,
      openedAt: session.openedAt.toISOString(),
      openingCents: session.openingCents,
      cashInCents: cash._sum.amountCents ?? 0,
      expectedCents: session.openingCents + (cash._sum.amountCents ?? 0),
    };
  }

  return json({
    date,
    today,
    canVoid: hasPermission(membership, "financeiro"),
    session: sessionInfo,
    lastClosed: lastClosed && { closedAt: lastClosed.closedAt!.toISOString(), expectedCents: lastClosed.expectedCents, countedCents: lastClosed.countedCents },
    totalCents: valid.reduce((t, p) => t + p.amountCents, 0),
    feesCents: valid.reduce((t, p) => t + p.feeCents, 0),
    byMethod,
    payments: payments.map((p) => ({
      id: p.id,
      kind: p.kind,
      method: p.method,
      amountCents: p.amountCents,
      feeCents: p.feeCents,
      time: toLocal(p.paidAt, tz).minutes,
      description: p.appointment ? `${p.appointment.service.name} · ${p.appointment.client.name}` : p.description,
      provider: p.appointment?.provider.user.name ?? null,
      receivedBy: p.receivedBy?.user.name ?? null,
      voided: Boolean(p.voidedAt),
      voidReason: p.voidReason,
    })),
    receivables: recv.slice(0, 30).map((r) => {
      const l = toLocal(r.startAt, tz);
      return { id: r.id, date: l.date, startMin: l.minutes, client: r.client.name, service: r.service.name, priceCents: r.priceCents, discountCents: r.discountCents, dueCents: r.dueCents, paidCents: r.priceCents - r.discountCents - r.dueCents };
    }),
    receivableTotalCents: recv.reduce((t, r) => t + r.dueCents, 0),
  });
});
