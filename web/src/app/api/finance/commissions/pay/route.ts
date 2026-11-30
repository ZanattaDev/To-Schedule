import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertFinance, commissions } from "@/lib/finance";
import { db } from "@/lib/db";
import { addDays, formatMoney, isDateStr, toLocal, zonedToUtc } from "@/lib/time";

const schema = z.object({ membershipId: z.string().max(40), from: z.string().refine(isDateStr), to: z.string().refine(isDateStr) });

/** Paga o que falta da comissão do período e lança como despesa "Comissões". */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  const { membershipId, from, to } = await readBody(req, schema);
  const tz = company.timezone;
  const [c] = await commissions(company.id, company, zonedToUtc(from, 0, tz), zonedToUtc(addDays(to, 1), 0, tz), membershipId);
  if (!c || c.id !== membershipId) throw new ApiError(404, "Profissional não encontrado");

  const message = await db.$transaction(async (tx) => {
    const paid = await tx.commissionPayout.aggregate({ where: { companyId: company.id, membershipId, fromDate: { gte: from }, toDate: { lte: to } }, _sum: { amountCents: true } });
    const amount = c.commissionCents - (paid._sum.amountCents ?? 0);
    if (amount <= 0) throw new ApiError(409, "Não há comissão pendente nesse período");
    const first = c.name.split(" ")[0];
    const expense = await tx.expense.create({
      data: {
        companyId: company.id,
        description: `Comissão ${first} (${from.slice(8)}/${from.slice(5, 7)} a ${to.slice(8)}/${to.slice(5, 7)})`,
        category: "COMISSOES",
        amountCents: amount,
        date: toLocal(new Date(), tz).date,
        paidAt: new Date(),
        createdById: membership.id,
      },
    });
    await tx.commissionPayout.create({ data: { companyId: company.id, membershipId, fromDate: from, toDate: to, amountCents: amount, expenseId: expense.id } });
    return `Comissão de ${formatMoney(amount)} paga para ${first}`;
  });
  return json({ ok: true, message });
});
