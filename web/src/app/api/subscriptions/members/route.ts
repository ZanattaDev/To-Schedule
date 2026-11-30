import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { addDays, addMonths, assertModule } from "@/lib/covers";
import { subscribeSchema } from "@/lib/covers-schema";
import { db } from "@/lib/db";
import { feeFor, openCashSession } from "@/lib/finance";
import { todayIn } from "@/lib/time";

/** Novo assinante: já registra a primeira mensalidade. */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertModule(membership, company, "assinaturas");
  const body = await readBody(req, subscribeSchema);
  const [client, plan] = await Promise.all([
    db.client.findFirst({ where: { id: body.clientId, companyId: company.id, erasedAt: null }, select: { id: true, name: true } }),
    db.subscriptionPlan.findFirst({ where: { id: body.planId, companyId: company.id, active: true } }),
  ]);
  if (!client) throw new ApiError(404, "Cliente não encontrado");
  if (!plan) throw new ApiError(404, "Plano não encontrado ou desativado");
  const already = await db.clientSubscription.count({ where: { companyId: company.id, clientId: client.id, planId: plan.id, status: "ACTIVE" } });
  if (already) throw new ApiError(409, `${client.name.split(" ")[0]} já assina esse plano`);

  const today = todayIn(company.timezone);
  const session = await openCashSession(company.id);
  const sub = await db.$transaction(async (tx) => {
    const s = await tx.clientSubscription.create({
      data: { companyId: company.id, clientId: client.id, planId: plan.id, paidUntil: addDays(addMonths(today, 1), -1) },
    });
    await tx.payment.create({
      data: {
        companyId: company.id,
        kind: "SUBSCRIPTION",
        description: `Assinatura ${plan.name} · ${client.name}`,
        method: body.method,
        amountCents: plan.priceCents,
        feeCents: feeFor(body.method, plan.priceCents, company),
        receivedById: membership.id,
        cashSessionId: session?.id ?? null,
      },
    });
    return s;
  });
  return json({ id: sub.id }, 201);
});
