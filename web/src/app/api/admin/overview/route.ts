import { apiRoute, json } from "@/lib/api";
import { requireApiAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { isPro } from "@/lib/plan";

/** Números gerais da plataforma. */
export const GET = apiRoute(async () => {
  await requireApiAdmin();
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * 86_400_000);
  const d7 = new Date(now.getTime() - 7 * 86_400_000);
  const in7 = new Date(now.getTime() + 7 * 86_400_000);

  const [companies, users, newUsers, activeUsers, appts30, payments30] = await Promise.all([
    db.company.findMany({ select: { id: true, displayName: true, segment: true, documentType: true, plan: true, planUntil: true, vip: true, suspendedAt: true, createdAt: true } }),
    db.user.count(),
    db.user.findMany({ where: { createdAt: { gte: d30 } }, select: { createdAt: true } }),
    db.session.groupBy({ by: ["userId"], where: { lastSeenAt: { gte: d7 } } }),
    db.appointment.count({ where: { startAt: { gte: d30, lte: now }, status: "DONE" } }),
    db.payment.aggregate({ where: { paidAt: { gte: d30 }, voidedAt: null }, _sum: { amountCents: true } }),
  ]);

  const day = (d: Date) => d.toISOString().slice(0, 10);
  const series = Array.from({ length: 30 }, (_, i) => {
    const d = day(new Date(now.getTime() - (29 - i) * 86_400_000));
    return { date: d, users: newUsers.filter((u) => day(u.createdAt) === d).length, companies: companies.filter((c) => day(c.createdAt) === d).length };
  });
  const count = <K extends string>(key: (c: (typeof companies)[number]) => K) =>
    companies.reduce((m, c) => ((m[key(c)] = (m[key(c)] ?? 0) + 1), m), {} as Record<K, number>);

  return json({
    companies: companies.length,
    users,
    activeUsers7d: activeUsers.length,
    newUsers30d: newUsers.length,
    newCompanies30d: companies.filter((c) => c.createdAt >= d30).length,
    appointmentsDone30d: appts30,
    // movimento que passou pelo sistema (soma dos caixas das empresas), não é receita da plataforma
    volume30dCents: payments30._sum.amountCents ?? 0,
    bySegment: count((c) => c.segment),
    byDocument: count((c) => c.documentType),
    plans: {
      vip: companies.filter((c) => c.vip).length,
      pro: companies.filter((c) => !c.vip && isPro(c) && !c.planUntil).length,
      trial: companies.filter((c) => !c.vip && isPro(c) && c.planUntil).length,
      expired: companies.filter((c) => !isPro(c) && c.plan === "PRO").length,
      free: companies.filter((c) => !isPro(c) && c.plan !== "PRO").length,
      suspended: companies.filter((c) => c.suspendedAt).length,
    },
    trialsEnding: companies
      .filter((c) => !c.vip && c.planUntil && c.planUntil > now && c.planUntil <= in7)
      .map((c) => ({ id: c.id, name: c.displayName, until: c.planUntil!.toISOString() })),
    series,
  });
});
