import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { addDays, addMonths, assertModule } from "@/lib/covers";
import { methodEnum } from "@/lib/covers-schema";
import { db } from "@/lib/db";
import { feeFor, openCashSession } from "@/lib/finance";
import { todayIn } from "@/lib/time";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pay"), method: methodEnum }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("reactivate"), method: methodEnum }),
]);

/** Registrar mensalidade, cancelar ou reativar (reativar cobra o mês). */
export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertModule(membership, company, "assinaturas");
  const body = await readBody(req, schema);
  const sub = await db.clientSubscription.findFirst({ where: { id, companyId: company.id }, include: { plan: true, client: { select: { name: true } } } });
  if (!sub) throw new ApiError(404, "Assinatura não encontrada");

  if (body.action === "cancel") {
    if (sub.status !== "ACTIVE") throw new ApiError(409, "Já está cancelada");
    await db.clientSubscription.update({ where: { id: sub.id }, data: { status: "CANCELED", canceledAt: new Date() } });
    return json({ ok: true });
  }

  if (body.action === "reactivate" && sub.status === "ACTIVE") throw new ApiError(409, "Já está ativa");
  if (body.action === "pay" && sub.status !== "ACTIVE") throw new ApiError(409, "Reative a assinatura antes");

  const today = todayIn(company.timezone);
  // em dia: soma um mês ao vencimento; atrasada ou reativada: novo mês a partir de hoje
  const base = sub.status === "ACTIVE" && sub.paidUntil >= today ? addDays(sub.paidUntil, 1) : today;
  const paidUntil = addDays(addMonths(base, 1), -1);
  const session = await openCashSession(company.id);
  await db.$transaction([
    db.clientSubscription.update({ where: { id: sub.id }, data: { status: "ACTIVE", canceledAt: null, paidUntil } }),
    db.payment.create({
      data: {
        companyId: company.id,
        kind: "SUBSCRIPTION",
        description: `Assinatura ${sub.plan.name} · ${sub.client.name}`,
        method: body.method,
        amountCents: sub.plan.priceCents,
        feeCents: feeFor(body.method, sub.plan.priceCents, company),
        receivedById: membership.id,
        cashSessionId: session?.id ?? null,
      },
    }),
  ]);
  return json({ ok: true, paidUntil });
});
