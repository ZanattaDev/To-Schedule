import { apiRoute, ApiError, json, requireApiMembership } from "@/lib/api";
import { agendaScope } from "@/lib/agenda";
import { canCharge } from "@/lib/finance";
import { db } from "@/lib/db";
import { isPro } from "@/lib/plan";
import { addDays, isDateStr, toLocal, weekdayOf, zonedToUtc } from "@/lib/time";

/** Tudo que a tela da agenda precisa para um dia ou uma semana. */
export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  const { all } = agendaScope(membership);
  const tz = company.timezone;
  const q = req.nextUrl.searchParams;
  const date = q.get("date") ?? "";
  const days = q.get("days") === "7" ? 7 : 1;
  if (!isDateStr(date)) throw new ApiError(400, "Data inválida");

  const dates = Array.from({ length: days }, (_, i) => addDays(date, i));
  const from = zonedToUtc(date, 0, tz);
  const to = zonedToUtc(addDays(date, days), 0, tz);

  const providers = await db.membership.findMany({
    where: { companyId: company.id, status: "ACTIVE", isProvider: true, ...(all ? {} : { id: membership.id }) },
    include: { user: { select: { name: true } }, workingHours: true, services: { select: { serviceId: true } } },
    orderBy: { createdAt: "asc" },
  });
  const ids = providers.map((p) => p.id);

  const [appointments, blocks, services] = await Promise.all([
    db.appointment.findMany({
      where: { companyId: company.id, providerId: { in: ids }, startAt: { lt: to }, endAt: { gt: from } },
      include: {
        client: { select: { id: true, name: true, phone: true } },
        service: { select: { id: true, name: true, color: true } },
        payments: { where: { voidedAt: null }, select: { amountCents: true, method: true } },
      },
      orderBy: { startAt: "asc" },
    }),
    db.timeBlock.findMany({
      where: { membershipId: { in: ids }, startAt: { lt: to }, endAt: { gt: from } },
      orderBy: { startAt: "asc" },
    }),
    db.service.findMany({
      where: { companyId: company.id, active: true },
      include: { providers: { select: { membershipId: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  const local = (d: Date) => toLocal(d, tz);
  return json({
    timezone: tz,
    companyName: company.displayName,
    bookingPath: company.bookingEnabled && company.slug && isPro(company) ? `/agendar/${company.slug}` : null,
    today: local(new Date()).date,
    nowMin: local(new Date()).minutes,
    dates,
    me: { id: membership.id, canSeeAll: all, canCharge: canCharge(membership) },
    providers: providers.map((p) => ({
      id: p.id,
      name: p.user.name,
      color: p.color,
      serviceIds: p.services.map((s) => s.serviceId),
      hours: Object.fromEntries(
        dates.map((d) => [
          d,
          p.workingHours
            .filter((h) => h.weekday === weekdayOf(d))
            .sort((a, b) => a.startMin - b.startMin)
            .map((h) => [h.startMin, h.endMin]),
        ]),
      ),
    })),
    appointments: appointments.map((a) => {
      const s = local(a.startAt);
      const e = local(a.endAt);
      return {
        id: a.id,
        providerId: a.providerId,
        date: s.date,
        startMin: s.minutes,
        endMin: e.date === s.date ? e.minutes : 24 * 60,
        status: a.status,
        priceCents: a.priceCents,
        discountCents: a.discountCents,
        coverKind: a.coverKind,
        online: a.source === "ONLINE",
        paidCents: a.payments.reduce((t, p) => t + p.amountCents, 0),
        paidMethods: [...new Set(a.payments.map((p) => p.method))],
        notes: a.notes,
        client: a.client,
        service: a.service,
      };
    }),
    blocks: blocks.map((b) => {
      const s = local(b.startAt);
      const e = local(b.endAt);
      return {
        id: b.id,
        providerId: b.membershipId,
        date: s.date,
        startMin: s.minutes,
        endDate: e.date,
        endMin: e.minutes,
        reason: b.reason,
      };
    }),
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      durationMin: s.durationMin,
      priceCents: s.priceCents,
      color: s.color,
      providerIds: s.providers.map((p) => p.membershipId),
    })),
  });
});
