import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { canManageServices } from "@/lib/agenda";
import { db } from "@/lib/db";
import { serviceSchema, validProviders } from "@/lib/services";

export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  if (!canManageServices(membership)) throw new ApiError(403, "Sem permissão para mudar serviços");
  const service = await db.service.findFirst({ where: { id, companyId: company.id } });
  if (!service) throw new ApiError(404, "Serviço não encontrado");
  const { providerIds, ...data } = await readBody(req, serviceSchema);
  const ids = await validProviders(company.id, providerIds);
  await db.$transaction([
    db.serviceProvider.deleteMany({ where: { serviceId: id } }),
    db.service.update({
      where: { id },
      data: { ...data, description: data.description || null, providers: { create: ids.map((membershipId) => ({ membershipId })) } },
    }),
  ]);
  return json({ ok: true });
});
