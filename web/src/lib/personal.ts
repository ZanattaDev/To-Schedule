import "server-only";
import { db } from "./db";
import { commissions } from "./finance";
import { toLocal, zonedToUtc } from "./time";
import { ensureSpace } from "./personal-space";
import type { PersonalData } from "./personal-shared";

/** Empresas em que a pessoa atende (para lançar a comissão do mês com 1 clique). */
export async function providerMemberships(userId: string) {
  return db.membership.findMany({
    where: { userId, status: "ACTIVE", isProvider: true, company: { suspendedAt: null } },
    include: { company: true },
  });
}

export type PersonalCtx = { userId: string; spaceId: string; providers: Awaited<ReturnType<typeof providerMemberships>> };

/** "Minhas finanças" é livre para qualquer conta (com ou sem empresa). Devolve a carteira da pessoa. */
export async function assertPersonalAccess(userId: string): Promise<PersonalCtx> {
  const [spaceId, providers] = await Promise.all([ensureSpace(userId), providerMemberships(userId)]);
  return { userId, spaceId, providers };
}

export const monthRange = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { first: `${ym}-01`, nextFirst: `${next}-01` };
};

export const shiftMonth = (ym: string, n: number) => {
  const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

export async function personalMonth(ctx: PersonalCtx, ym: string): Promise<PersonalData> {
  const { userId, spaceId, providers: pro } = ctx;
  const tz = pro[0]?.company.timezone ?? "America/Sao_Paulo";
  const today = toLocal(new Date(), tz).date;
  const { first, nextFirst } = monthRange(ym);
  const sixAgo = monthRange(shiftMonth(ym, -5)).first;

  const [txs, history, before, budgets, goals] = await Promise.all([
    db.personalTransaction.findMany({ where: { spaceId, date: { gte: first, lt: nextFirst } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], include: { user: { select: { name: true } } } }),
    db.personalTransaction.findMany({ where: { spaceId, paid: true, date: { gte: sixAgo, lt: nextFirst } }, select: { type: true, amountCents: true, date: true } }),
    db.personalTransaction.groupBy({ by: ["type"], where: { spaceId, paid: true, date: { lt: first } }, _sum: { amountCents: true } }),
    db.personalBudget.findMany({ where: { spaceId } }),
    db.personalGoal.findMany({ where: { spaceId }, orderBy: { createdAt: "asc" } }),
  ]);
  const shared = new Set(txs.map((t) => t.userId)).size > 1 || (await db.personalSpaceMember.count({ where: { spaceId } })) > 1;

  const sum = (list: typeof txs, type: string, paid?: boolean) => list.filter((t) => t.type === type && (paid === undefined || t.paid === paid)).reduce((s, t) => s + t.amountCents, 0);
  const income = sum(txs, "INCOME", true);
  const expense = sum(txs, "EXPENSE", true);
  const prevIn = before.find((b) => b.type === "INCOME")?._sum.amountCents ?? 0;
  const prevOut = before.find((b) => b.type === "EXPENSE")?._sum.amountCents ?? 0;
  const goalSaved = goals.reduce((s, g) => s + g.savedCents, 0);

  const catMap = new Map<string, number>();
  for (const t of txs.filter((t) => t.type === "EXPENSE")) catMap.set(t.category, (catMap.get(t.category) ?? 0) + t.amountCents);

  // comissão do mês em cada empresa (só a da própria pessoa), para lançar como entrada com 1 clique
  const start = zonedToUtc(first, 0, tz);
  const end = zonedToUtc(nextFirst, 0, tz);
  const commissionList = [];
  for (const m of pro.filter((x) => x.isProvider)) {
    const [c] = await commissions(m.companyId, m.company, start, end, m.id);
    if (!c || c.commissionCents <= 0) continue;
    const source = `COMMISSION:${m.companyId}:${ym}`;
    commissionList.push({ companyId: m.companyId, companyName: m.company.displayName, amountCents: c.commissionCents, count: c.count, source, added: txs.some((t) => t.source === source && t.userId === userId) });
  }

  return {
    month: ym,
    today,
    transactions: txs.map((t) => ({ id: t.id, type: t.type as "INCOME" | "EXPENSE", amountCents: t.amountCents, description: t.description, category: t.category, date: t.date, paid: t.paid, groupId: t.groupId, source: t.source, by: shared ? t.user.name.split(" ")[0] : null, mine: t.userId === userId })),
    totals: {
      incomeCents: income,
      expenseCents: expense,
      pendingExpenseCents: sum(txs, "EXPENSE", false),
      pendingIncomeCents: sum(txs, "INCOME", false),
      balanceCents: income - expense,
      // tudo que entrou − saiu até o fim deste mês, menos o que está guardado nas metas
      accumulatedCents: prevIn - prevOut + income - expense - goalSaved,
    },
    byCategory: [...catMap.entries()].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents),
    budgets: budgets.map((b) => ({ category: b.category, limitCents: b.limitCents, spentCents: catMap.get(b.category) ?? 0 })),
    series: Array.from({ length: 6 }, (_, i) => {
      const m = shiftMonth(ym, i - 5);
      const inM = history.filter((h) => h.date.startsWith(m));
      return { month: m, incomeCents: inM.filter((h) => h.type === "INCOME").reduce((s, h) => s + h.amountCents, 0), expenseCents: inM.filter((h) => h.type === "EXPENSE").reduce((s, h) => s + h.amountCents, 0) };
    }),
    goals: goals.map((g) => ({ id: g.id, name: g.name, emoji: g.emoji, color: g.color, targetCents: g.targetCents, savedCents: g.savedCents, deadline: g.deadline })),
    commissions: commissionList,
  };
}
