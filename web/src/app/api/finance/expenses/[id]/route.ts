import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertFinance } from "@/lib/finance";
import { expenseSchema } from "@/lib/finance-schema";
import { db } from "@/lib/db";

async function load(companyId: string, id: string) {
  const e = await db.expense.findFirst({ where: { id, companyId }, include: { payout: true } });
  if (!e) throw new ApiError(404, "Despesa não encontrada");
  return e;
}

export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  const e = await load(company.id, id);
  const { paid, ...data } = await readBody(req, expenseSchema);
  if (e.payout && data.amountCents !== e.amountCents) throw new ApiError(422, "O valor de uma comissão paga não pode ser alterado aqui");
  await db.expense.update({ where: { id }, data: { ...data, paidAt: paid ? (e.paidAt ?? new Date()) : null } });
  return json({ ok: true });
});

export const DELETE = apiRoute(async (_req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  await load(company.id, id);
  // apagar a despesa de uma comissão também desfaz o pagamento da comissão (cascade)
  await db.expense.delete({ where: { id } });
  return json({ ok: true });
});
