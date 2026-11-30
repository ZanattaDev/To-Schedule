import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertCharge, openCashSession } from "@/lib/finance";
import { db } from "@/lib/db";

const schema = z.object({ countedCents: z.number().int().min(0).max(10_000_000), notes: z.string().trim().max(300).optional() });

/** Fecha o caixa comparando o dinheiro contado com o esperado (troco inicial + dinheiro recebido). */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCharge(membership);
  const { countedCents, notes } = await readBody(req, schema);
  const session = await openCashSession(company.id);
  if (!session) throw new ApiError(409, "Não há caixa aberto");
  const cash = await db.payment.aggregate({ where: { cashSessionId: session.id, method: "CASH", voidedAt: null }, _sum: { amountCents: true } });
  const expectedCents = session.openingCents + (cash._sum.amountCents ?? 0);
  await db.cashSession.update({
    where: { id: session.id },
    data: { closedAt: new Date(), closedById: membership.id, expectedCents, countedCents, notes: notes || null },
  });
  return json({ ok: true, expectedCents, countedCents, differenceCents: countedCents - expectedCents });
});
