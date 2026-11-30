import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertModule } from "@/lib/covers";
import { planSchema } from "@/lib/covers-schema";
import { db } from "@/lib/db";

/** Edita o plano (o valor novo vale nas próximas mensalidades). */
export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertModule(membership, company, "assinaturas");
  const body = await readBody(req, planSchema);
  const valid = await db.service.count({ where: { companyId: company.id, id: { in: body.serviceIds } } });
  if (valid !== body.serviceIds.length) throw new ApiError(422, "Serviço inválido");
  const r = await db.subscriptionPlan.updateMany({ where: { id, companyId: company.id }, data: { ...body, serviceIds: JSON.stringify(body.serviceIds) } });
  if (!r.count) throw new ApiError(404, "Plano não encontrado");
  return json({ ok: true });
});
