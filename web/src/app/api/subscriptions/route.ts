import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertModule, monthRange, parseIds } from "@/lib/covers";
import { planSchema } from "@/lib/covers-schema";
import { db } from "@/lib/db";
import { todayIn } from "@/lib/time";

/** Planos, assinantes e números do mês. */
export const GET = apiRoute(async () => {
  const { membership, company } = await requireApiMembership();
  assertModule(membership, company, "assinaturas");
  const today = todayIn(company.timezone);
  const { start, end } = monthRange(today, company.timezone);
  const [plans, subs, services, uses, received] = await Promise.all([
    db.subscriptionPlan.findMany({ where: { companyId: company.id }, orderBy: [{ active: "desc" }, { priceCents: "asc" }] }),
    db.clientSubscription.findMany({
      where: { companyId: company.id },
      include: { client: { select: { id: true, name: true, phone: true } }, plan: { select: { id: true, name: true, priceCents: true, usesPerMonth: true } } },
      orderBy: [{ status: "asc" }, { paidUntil: "asc" }],
      take: 500,
    }),
    db.service.findMany({ where: { companyId: company.id, active: true }, select: { id: true, name: true, color: true, priceCents: true }, orderBy: { name: "asc" } }),
    db.appointment.groupBy({ by: ["coverId"], where: { companyId: company.id, coverKind: "SUBSCRIPTION", status: "DONE", startAt: { gte: start, lt: end } }, _count: { _all: true } }),
    db.payment.aggregate({ where: { companyId: company.id, kind: "SUBSCRIPTION", voidedAt: null, paidAt: { gte: start, lt: end } }, _sum: { amountCents: true } }),
  ]);
  const useMap = new Map(uses.map((u) => [u.coverId, u._count._all]));
  const active = subs.filter((s) => s.status === "ACTIVE");
  return json({
    today,
    services,
    plans: plans.map((p) => ({ ...p, serviceIds: parseIds(p.serviceIds), subscribers: active.filter((s) => s.planId === p.id).length })),
    subscriptions: subs.map((s) => ({
      id: s.id,
      status: s.status,
      paidUntil: s.paidUntil,
      overdue: s.status === "ACTIVE" && s.paidUntil < today,
      startedAt: s.startedAt,
      client: s.client,
      plan: s.plan,
      usesThisMonth: useMap.get(s.id) ?? 0,
    })),
    stats: {
      active: active.length,
      overdue: active.filter((s) => s.paidUntil < today).length,
      mrrCents: active.reduce((t, s) => t + s.plan.priceCents, 0),
      receivedMonthCents: received._sum.amountCents ?? 0,
    },
  });
});

/** Cria um plano. */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertModule(membership, company, "assinaturas");
  const body = await readBody(req, planSchema);
  const valid = await db.service.count({ where: { companyId: company.id, id: { in: body.serviceIds } } });
  if (valid !== body.serviceIds.length) throw new ApiError(422, "Serviço inválido");
  const plan = await db.subscriptionPlan.create({ data: { ...body, serviceIds: JSON.stringify(body.serviceIds), companyId: company.id } });
  return json({ id: plan.id }, 201);
});
