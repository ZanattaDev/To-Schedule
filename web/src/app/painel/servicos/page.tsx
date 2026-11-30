import { requireMembership } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { getSegment } from "@/lib/segments";
import { ServicesClient } from "./services-client";

export default async function ServicesPage() {
  const { membership, company } = await requireMembership("agenda");
  const [services, providers] = await Promise.all([
    db.service.findMany({
      where: { companyId: company.id },
      include: { providers: { select: { membershipId: true } }, _count: { select: { appointments: true } } },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
    db.membership.findMany({
      where: { companyId: company.id, status: "ACTIVE", isProvider: true },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return (
    <ServicesClient
      canManage={hasPermission(membership, "empresa")}
      segmentLabel={getSegment(company.segment).label.toLowerCase()}
      providers={providers.map((p) => ({ id: p.id, name: p.user.name, color: p.color }))}
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        durationMin: s.durationMin,
        priceCents: s.priceCents,
        color: s.color,
        active: s.active,
        providerIds: s.providers.map((p) => p.membershipId),
        uses: s._count.appointments,
      }))}
    />
  );
}
