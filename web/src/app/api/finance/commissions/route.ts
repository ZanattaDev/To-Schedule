import { apiRoute, ApiError, json, requireApiMembership } from "@/lib/api";
import { commissions, readPeriod } from "@/lib/finance";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";

/** Comissões do período. Quem não tem acesso ao financeiro vê só a própria. */
export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  const all = hasPermission(membership, "financeiro");
  if (!all && !membership.isProvider) throw new ApiError(403, "Sem acesso às comissões");
  const { from, to, start, end } = readPeriod(req.nextUrl.searchParams, company.timezone);
  const [list, payouts] = await Promise.all([
    commissions(company.id, company, start, end, all ? undefined : membership.id),
    db.commissionPayout.findMany({
      where: { companyId: company.id, fromDate: { gte: from }, toDate: { lte: to }, ...(all ? {} : { membershipId: membership.id }) },
      orderBy: { paidAt: "desc" },
    }),
  ]);
  return json({
    from,
    to,
    canPay: all,
    commissionOnNet: company.commissionOnNet,
    providers: list.map((p) => {
      const paid = payouts.filter((x) => x.membershipId === p.id).reduce((t, x) => t + x.amountCents, 0);
      return { ...p, paidCents: paid, pendingCents: Math.max(0, p.commissionCents - paid) };
    }),
    payouts: payouts.map((x) => ({ id: x.id, membershipId: x.membershipId, fromDate: x.fromDate, toDate: x.toDate, amountCents: x.amountCents, paidAt: x.paidAt.toISOString() })),
  });
});
