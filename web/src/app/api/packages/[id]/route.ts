import { apiRoute, ApiError, json, requireApiMembership } from "@/lib/api";
import { assertModule } from "@/lib/covers";
import { db } from "@/lib/db";

/** Cancela o pacote (sessões restantes deixam de valer; estorno do dinheiro é feito no financeiro). */
export const DELETE = apiRoute(async (_req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertModule(membership, company, "pacotes");
  const r = await db.clientPackage.updateMany({ where: { id, companyId: company.id, canceledAt: null }, data: { canceledAt: new Date() } });
  if (!r.count) throw new ApiError(404, "Pacote não encontrado");
  return json({ ok: true });
});
