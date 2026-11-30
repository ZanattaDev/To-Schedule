import { apiRoute, ApiError, json, requireApiMembership } from "@/lib/api";
import { assertCanTouchProvider } from "@/lib/agenda";
import { db } from "@/lib/db";

export const DELETE = apiRoute(async (_req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  const block = await db.timeBlock.findFirst({ where: { id, membership: { companyId: company.id } } });
  if (!block) throw new ApiError(404, "Bloqueio não encontrado");
  assertCanTouchProvider(membership, block.membershipId);
  await db.timeBlock.delete({ where: { id } });
  return json({ ok: true });
});
