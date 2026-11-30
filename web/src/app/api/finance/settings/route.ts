import { z } from "zod";
import { apiRoute, json, readBody, requireApiMembership } from "@/lib/api";
import { assertFinance } from "@/lib/finance";
import { db } from "@/lib/db";

export const GET = apiRoute(async () => {
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  const members = await db.membership.findMany({
    where: { companyId: company.id, status: "ACTIVE", isProvider: true },
    select: { id: true, color: true, commissionPct: true, user: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  return json({
    feeDebitBp: company.feeDebitBp,
    feeCreditBp: company.feeCreditBp,
    feePixBp: company.feePixBp,
    commissionOnNet: company.commissionOnNet,
    members: members.map((m) => ({ id: m.id, name: m.user.name, color: m.color, commissionPct: m.commissionPct })),
  });
});

const bp = z.number().int().min(0).max(2000);
const schema = z.object({
  feeDebitBp: bp,
  feeCreditBp: bp,
  feePixBp: bp,
  commissionOnNet: z.boolean(),
  commissions: z.array(z.object({ membershipId: z.string().max(40), commissionPct: z.number().int().min(0).max(100) })).max(100),
});

export const PUT = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  const { commissions, ...fees } = await readBody(req, schema);
  await db.$transaction([
    db.company.update({ where: { id: company.id }, data: fees }),
    ...commissions.map((c) => db.membership.updateMany({ where: { id: c.membershipId, companyId: company.id }, data: { commissionPct: c.commissionPct } })),
  ]);
  return json({ ok: true });
});
