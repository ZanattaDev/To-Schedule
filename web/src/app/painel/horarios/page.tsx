import { requireMembership } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { roleLabel } from "@/lib/permissions";
import { isPro } from "@/lib/plan";
import { toLocal } from "@/lib/time";
import { HoursClient } from "./hours-client";

export default async function HoursPage() {
  const { membership, company } = await requireMembership("agenda");
  const seeAll = hasPermission(membership, "equipe");
  const members = await db.membership.findMany({
    where: { companyId: company.id, status: "ACTIVE", ...(seeAll ? {} : { id: membership.id }) },
    include: {
      user: { select: { name: true } },
      workingHours: { orderBy: [{ weekday: "asc" }, { startMin: "asc" }] },
      timeBlocks: { where: { endAt: { gt: new Date() } }, orderBy: { startAt: "asc" }, take: 20 },
    },
    orderBy: { createdAt: "asc" },
  });
  const tz = company.timezone;
  const now = toLocal(new Date(), tz);
  return (
    <HoursClient
      meId={membership.id}
      today={now.date}
      nowMin={now.minutes}
      companyName={company.displayName}
      bookingPath={company.bookingEnabled && company.slug && isPro(company) ? `/agendar/${company.slug}` : null}
      members={members.map((m) => ({
        id: m.id,
        name: m.user.name,
        role: roleLabel(m.role),
        isProvider: m.isProvider,
        color: m.color,
        hours: m.workingHours.map((h) => ({ weekday: h.weekday, startMin: h.startMin, endMin: h.endMin })),
        blocks: m.timeBlocks.map((b) => {
          const s = toLocal(b.startAt, tz);
          const e = toLocal(b.endAt, tz);
          return { id: b.id, date: s.date, startMin: s.minutes, endDate: e.date, endMin: e.minutes, reason: b.reason };
        }),
      }))}
    />
  );
}
