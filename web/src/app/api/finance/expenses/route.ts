import { apiRoute, json, readBody, requireApiMembership } from "@/lib/api";
import { assertFinance, readPeriod } from "@/lib/finance";
import { expenseSchema } from "@/lib/finance-schema";
import { db } from "@/lib/db";
import { addDays } from "@/lib/time";

type Row = { id: string; description: string; category: string; amountCents: number; date: string; paidAt: Date | null; payout?: { id: string } | null };
const map = (e: Row) => ({ id: e.id, description: e.description, category: e.category, amountCents: e.amountCents, date: e.date, paid: Boolean(e.paidAt), fromPayout: Boolean(e.payout) });

export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  const { from, to, today } = readPeriod(req.nextUrl.searchParams, company.timezone);
  const [expenses, dueSoon] = await Promise.all([
    db.expense.findMany({
      where: { companyId: company.id, date: { gte: from, lte: to } },
      include: { payout: { select: { id: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    // contas vencidas ou vencendo nos próximos 7 dias, para não esquecer
    db.expense.findMany({ where: { companyId: company.id, paidAt: null, date: { lte: addDays(today, 7) } }, orderBy: { date: "asc" }, take: 20 }),
  ]);
  return json({ from, to, today, expenses: expenses.map(map), dueSoon: dueSoon.map(map) });
});

export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  const { paid, ...data } = await readBody(req, expenseSchema);
  const e = await db.expense.create({ data: { ...data, companyId: company.id, paidAt: paid ? new Date() : null, createdById: membership.id } });
  return json({ ok: true, id: e.id }, 201);
});
