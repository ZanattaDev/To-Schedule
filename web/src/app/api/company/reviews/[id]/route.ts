import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";

/** Esconder/mostrar uma avaliação na página pública. */
export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  if (!hasPermission(membership, "empresa")) throw new ApiError(403, "Sem acesso aos dados da empresa");
  const { hidden } = await readBody(req, z.object({ hidden: z.boolean() }));
  const r = await db.review.updateMany({ where: { id, companyId: company.id }, data: { hidden } });
  if (!r.count) throw new ApiError(404, "Avaliação não encontrada");
  return json({ ok: true });
});
