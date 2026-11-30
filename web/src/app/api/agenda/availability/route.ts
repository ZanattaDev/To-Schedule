import { apiRoute, ApiError, json, requireApiMembership } from "@/lib/api";
import { agendaScope, freeSlots } from "@/lib/agenda";
import { db } from "@/lib/db";
import { isDateStr } from "@/lib/time";

/** Horários livres de um serviço numa data, por profissional. */
export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  const { all } = agendaScope(membership);
  const q = req.nextUrl.searchParams;
  const date = q.get("date") ?? "";
  if (!isDateStr(date)) throw new ApiError(400, "Data inválida");
  const service = await db.service.findFirst({
    where: { id: q.get("serviceId") ?? "", companyId: company.id, active: true },
    include: { providers: true },
  });
  if (!service) throw new ApiError(404, "Serviço não encontrado");

  let providerIds = service.providers.map((p) => p.membershipId);
  const wanted = q.get("providerId");
  if (wanted) providerIds = providerIds.filter((id) => id === wanted);
  if (!all) providerIds = providerIds.filter((id) => id === membership.id);

  const providers = await db.membership.findMany({
    where: { id: { in: providerIds }, companyId: company.id, status: "ACTIVE", isProvider: true },
    include: { user: { select: { name: true } } },
  });
  const ignore = q.get("ignore") ?? undefined;
  const result = await Promise.all(
    providers.map(async (p) => ({
      providerId: p.id,
      name: p.user.name,
      color: p.color,
      slots: await freeSlots(p.id, date, service.durationMin, company.timezone, ignore),
    })),
  );
  return json({ date, durationMin: service.durationMin, providers: result });
});
