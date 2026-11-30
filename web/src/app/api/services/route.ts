import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { canManageServices } from "@/lib/agenda";
import { db } from "@/lib/db";
import { serviceSchema, validProviders } from "@/lib/services";

export const GET = apiRoute(async () => {
  const { company } = await requireApiMembership();
  const services = await db.service.findMany({
    where: { companyId: company.id },
    include: { providers: { select: { membershipId: true } }, _count: { select: { appointments: true } } },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
  return json({
    services: services.map(({ providers, _count, ...s }) => ({ ...s, providerIds: providers.map((p) => p.membershipId), uses: _count.appointments })),
  });
});

export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  if (!canManageServices(membership)) throw new ApiError(403, "Sem permissão para mudar serviços");
  const { providerIds, ...data } = await readBody(req, serviceSchema);
  const ids = await validProviders(company.id, providerIds);
  const service = await db.service.create({
    data: { ...data, description: data.description || null, companyId: company.id, providers: { create: ids.map((membershipId) => ({ membershipId })) } },
  });
  return json({ ok: true, id: service.id }, 201);
});
