import "server-only";
import { ApiError } from "./api";
import { db } from "./db";
import { hasPermission } from "./permissions";
import { addDays, toLocal, weekdayOf, zonedToUtc, type DateStr } from "./time";
import type { Report } from "./reports-shared";

export function assertReports(m: { role: string; permissions: string }) {
  if (!hasPermission(m, "relatorios")) throw new ApiError(403, "Sem acesso aos relatórios");
}

type Company = { id: string; timezone: string; commissionOnNet: boolean };

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const monthOf = (d: string) => d.slice(0, 7);

function monthsBetween(from: DateStr, to: DateStr) {
  const out: string[] = [];
  let y = +from.slice(0, 4);
  let m = +from.slice(5, 7);
  const end = to.slice(0, 7);
  for (;;) {
    const ym = `${y}-${String(m).padStart(2, "0")}`;
    out.push(ym);
    if (ym >= end) break;
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

export async function buildReport(company: Company, from: DateStr, to: DateStr): Promise<Report> {
  const tz = company.timezone;
  const start = zonedToUtc(from, 0, tz);
  const end = zonedToUtc(addDays(to, 1), 0, tz);

  const [appts, providers, hours] = await Promise.all([
    db.appointment.findMany({
      where: { companyId: company.id, startAt: { gte: start, lt: end } },
      select: {
        status: true, startAt: true, endAt: true, priceCents: true, discountCents: true, providerId: true, clientId: true, serviceId: true,
        service: { select: { name: true, color: true } },
      },
    }),
    db.membership.findMany({
      where: { companyId: company.id, OR: [{ isProvider: true }, { appointments: { some: { startAt: { gte: start, lt: end } } } }] },
      select: { id: true, color: true, user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.workingHours.findMany({ where: { membership: { companyId: company.id, isProvider: true } } }),
  ]);

  const local = appts.map((a) => {
    const s = toLocal(a.startAt, tz);
    return { ...a, date: s.date, min: s.minutes, weekday: s.weekday, dur: Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60_000), value: a.priceCents - a.discountCents };
  });
  const live = local.filter((a) => a.status !== "CANCELED");
  const done = local.filter((a) => a.status === "DONE");

  // ---------- Capacidade (expediente) por profissional e por dia/hora ----------
  const dates: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  const capByProvider = new Map<string, number>();
  const capHeat = new Map<string, number>(); // `${wd}-${h}` -> minutos de expediente
  for (const d of dates) {
    const wd = weekdayOf(d);
    for (const h of hours.filter((x) => x.weekday === wd)) {
      capByProvider.set(h.membershipId, (capByProvider.get(h.membershipId) ?? 0) + (h.endMin - h.startMin));
      for (let m = h.startMin; m < h.endMin; m += 60) {
        const hour = Math.floor(m / 60);
        const chunk = Math.min(h.endMin, (hour + 1) * 60) - m;
        capHeat.set(`${wd}-${hour}`, (capHeat.get(`${wd}-${hour}`) ?? 0) + chunk);
      }
    }
  }
  const bookHeat = new Map<string, { min: number; count: number }>();
  for (const a of live) {
    let m = a.min;
    const endMin = Math.min(24 * 60, a.min + a.dur);
    const first = `${a.weekday}-${Math.floor(a.min / 60)}`;
    const cell = bookHeat.get(first) ?? { min: 0, count: 0 };
    cell.count++;
    bookHeat.set(first, cell);
    while (m < endMin) {
      const hour = Math.floor(m / 60);
      const chunk = Math.min(endMin, (hour + 1) * 60) - m;
      const k = `${a.weekday}-${hour}`;
      const c = bookHeat.get(k) ?? { min: 0, count: 0 };
      c.min += chunk;
      bookHeat.set(k, c);
      m += chunk;
    }
  }
  let minHour = 23;
  let maxHour = 0;
  for (const k of [...capHeat.keys(), ...bookHeat.keys()]) {
    const h = +k.split("-")[1];
    minHour = Math.min(minHour, h);
    maxHour = Math.max(maxHour, h);
  }
  if (minHour > maxHour) [minHour, maxHour] = [8, 19];
  const heat: Report["agenda"]["heat"] = [];
  for (let wd = 0; wd < 7; wd++)
    for (let h = minHour; h <= maxHour; h++) {
      const cap = capHeat.get(`${wd}-${h}`) ?? 0;
      const b = bookHeat.get(`${wd}-${h}`);
      // sem expediente nessa hora = fechado (encaixes aparecem só na contagem)
      heat.push({ weekday: wd, hour: h, occupancy: cap ? Math.min(100, Math.round(((b?.min ?? 0) / cap) * 100)) : -1, count: b?.count ?? 0 });
    }

  const booked = live.filter((a) => a.status !== "NO_SHOW").reduce((t, a) => t + a.dur, 0);
  const capacity = [...capByProvider.values()].reduce((t, x) => t + x, 0);
  const byWeekday = Array.from({ length: 7 }, (_, wd) => ({
    weekday: wd,
    count: done.filter((a) => a.weekday === wd).length,
    revenueCents: done.filter((a) => a.weekday === wd).reduce((t, a) => t + a.value, 0),
  }));

  // ---------- Clientes ----------
  const doneIds = [...new Set(done.map((a) => a.clientId))];
  const [firsts, lifetime] = await Promise.all([
    db.appointment.groupBy({ by: ["clientId"], where: { companyId: company.id, status: "DONE", clientId: { in: doneIds } }, _min: { startAt: true } }),
    db.appointment.groupBy({ by: ["clientId"], where: { companyId: company.id, status: "DONE" }, _sum: { priceCents: true, discountCents: true }, _count: { _all: true }, _max: { startAt: true } }),
  ]);
  const firstVisit = new Map(firsts.map((f) => [f.clientId, f._min.startAt!]));
  const newClientIds = doneIds.filter((id) => (firstVisit.get(id) ?? end) >= start);

  // taxa de retorno: quem veio pela 1ª vez entre (início − 90d) e (fim − 30d) e voltou depois
  const baseFrom = zonedToUtc(addDays(from, -90), 0, tz);
  const baseTo = zonedToUtc(addDays(to, -30), 0, tz);
  const firstsAll = await db.appointment.groupBy({ by: ["clientId"], where: { companyId: company.id, status: "DONE" }, _min: { startAt: true }, _count: { _all: true } });
  const base = firstsAll.filter((f) => f._min.startAt! >= baseFrom && f._min.startAt! < baseTo);
  const returned = base.filter((f) => f._count._all >= 2).length;

  const visitsPerClient = new Map<string, number>();
  for (const a of done) visitsPerClient.set(a.clientId, (visitsPerClient.get(a.clientId) ?? 0) + 1);

  const intervals = lifetime.filter((l) => l._count._all >= 2 && firstVisit.has(l.clientId));
  const avgInterval = intervals.length
    ? Math.round(intervals.reduce((t, l) => t + (l._max.startAt!.getTime() - firstVisit.get(l.clientId)!.getTime()) / 86_400_000 / (l._count._all - 1), 0) / intervals.length)
    : null;

  const months = monthsBetween(from, to);
  const monthly = months.map((m) => {
    const inMonth = done.filter((a) => monthOf(a.date) === m);
    const ids = [...new Set(inMonth.map((a) => a.clientId))];
    const isNew = (id: string) => monthOf(toLocal(firstVisit.get(id)!, tz).date) === m;
    return { month: m, newCount: ids.filter(isNew).length, returningCount: ids.filter((id) => !isNew(id)).length };
  });

  const allClients = await db.client.findMany({ where: { companyId: company.id, erasedAt: null }, select: { id: true, name: true, source: true, birthDate: true, gender: true } });
  const lifeMap = new Map(lifetime.map((l) => [l.clientId, l]));
  const revenueBySource = new Map<string, number>();
  for (const c of allClients) {
    const l = lifeMap.get(c.id);
    if (!l) continue;
    const k = c.source ?? "SEM";
    revenueBySource.set(k, (revenueBySource.get(k) ?? 0) + (l._sum.priceCents ?? 0) - (l._sum.discountCents ?? 0));
  }
  const clientCountBySource = new Map<string, number>();
  for (const c of allClients) clientCountBySource.set(c.source ?? "SEM", (clientCountBySource.get(c.source ?? "SEM") ?? 0) + 1);

  const spentInPeriod = new Map<string, number>();
  for (const a of done) spentInPeriod.set(a.clientId, (spentInPeriod.get(a.clientId) ?? 0) + a.value);
  const names = new Map(allClients.map((c) => [c.id, c.name]));
  const top = [...spentInPeriod.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([id, spent]) => ({
      id,
      name: names.get(id) ?? "Cliente removido",
      visits: visitsPerClient.get(id) ?? 0,
      spentCents: spent,
      lastVisit: toLocal(lifeMap.get(id)?._max.startAt ?? new Date(), tz).date,
    }));

  // ---------- Público: quem foi atendido no período, por faixa etária e gênero ----------
  const AGE_BANDS: [string, number, number][] = [["Até 17", 0, 17], ["18–24", 18, 24], ["25–34", 25, 34], ["35–44", 35, 44], ["45–54", 45, 54], ["55+", 55, 200]];
  const ageAt = (birth: string) => {
    const [by, bm, bd] = birth.split("-").map(Number);
    const [ty, tm, td] = to.split("-").map(Number);
    return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
  };
  const byId = new Map(allClients.map((c) => [c.id, c]));
  const ageAgg = new Map<string, { clients: number; revenueCents: number; visits: number }>();
  const genderAgg = new Map<string, { clients: number; revenueCents: number; visits: number }>();
  const bump = (m: Map<string, { clients: number; revenueCents: number; visits: number }>, k: string, id: string) => {
    const x = m.get(k) ?? { clients: 0, revenueCents: 0, visits: 0 };
    x.clients++;
    x.revenueCents += spentInPeriod.get(id) ?? 0;
    x.visits += visitsPerClient.get(id) ?? 0;
    m.set(k, x);
  };
  for (const id of doneIds) {
    const c = byId.get(id);
    if (!c) continue;
    const age = c.birthDate ? ageAt(c.birthDate) : null;
    bump(ageAgg, age === null ? "Sem data" : (AGE_BANDS.find(([, lo, hi]) => age >= lo && age <= hi)?.[0] ?? "Sem data"), id);
    bump(genderAgg, c.gender ?? "NI", id);
  }
  const audience = {
    attended: doneIds.length,
    byAge: [...AGE_BANDS.map(([b]) => b), "Sem data"].filter((b) => ageAgg.has(b)).map((band) => ({ band, ...ageAgg.get(band)! })),
    byGender: ["F", "M", "O", "NI"].filter((g) => genderAgg.has(g)).map((gender) => ({ gender, ...genderAgg.get(gender)! })),
  };

  // ---------- Equipe ----------
  const team = providers
    .map((p) => {
      const mine = local.filter((a) => a.providerId === p.id);
      const mineDone = mine.filter((a) => a.status === "DONE");
      const rev = mineDone.reduce((t, a) => t + a.value, 0);
      const clientsOf = new Map<string, number>();
      for (const a of mineDone) clientsOf.set(a.clientId, (clientsOf.get(a.clientId) ?? 0) + 1);
      const bookedMin = mine.filter((a) => a.status !== "CANCELED" && a.status !== "NO_SHOW").reduce((t, a) => t + a.dur, 0);
      return {
        id: p.id,
        name: p.user.name,
        color: p.color,
        done: mineDone.length,
        noShows: mine.filter((a) => a.status === "NO_SHOW").length,
        revenueCents: rev,
        avgTicketCents: mineDone.length ? Math.round(rev / mineDone.length) : 0,
        uniqueClients: clientsOf.size,
        occupancy: pct(bookedMin, capByProvider.get(p.id) ?? 0),
        // clientes que vieram 2+ vezes com o mesmo profissional no período
        loyalty: pct([...clientsOf.values()].filter((v) => v >= 2).length, clientsOf.size),
      };
    })
    .filter((t) => t.done > 0 || t.occupancy > 0)
    .sort((a, b) => b.revenueCents - a.revenueCents);

  // ---------- Serviços ----------
  const svc = new Map<string, Report["services"][number]>();
  for (const a of done) {
    const s = svc.get(a.serviceId) ?? { id: a.serviceId, name: a.service.name, color: a.service.color, count: 0, revenueCents: 0, share: 0, avgPriceCents: 0 };
    s.count++;
    s.revenueCents += a.value;
    svc.set(a.serviceId, s);
  }
  const svcTotal = done.reduce((t, a) => t + a.value, 0);
  const services = [...svc.values()]
    .map((s) => ({ ...s, share: pct(s.revenueCents, svcTotal), avgPriceCents: Math.round(s.revenueCents / s.count) }))
    .sort((a, b) => b.revenueCents - a.revenueCents);

  return {
    from,
    to,
    agenda: {
      total: local.length,
      done: done.length,
      canceled: local.filter((a) => a.status === "CANCELED").length,
      noShow: local.filter((a) => a.status === "NO_SHOW").length,
      scheduled: local.filter((a) => a.status === "SCHEDULED" || a.status === "CONFIRMED").length,
      noShowRate: pct(local.filter((a) => a.status === "NO_SHOW").length, live.length),
      cancelRate: pct(local.filter((a) => a.status === "CANCELED").length, local.length),
      occupancy: pct(booked, capacity),
      bookedMinutes: booked,
      capacityMinutes: capacity,
      heat,
      hours: [minHour, maxHour],
      byWeekday,
    },
    clients: {
      active: doneIds.length,
      newClients: newClientIds.length,
      returning: doneIds.length - newClientIds.length,
      returnRate: base.length >= 3 ? pct(returned, base.length) : null,
      returnBase: base.length,
      avgVisits: doneIds.length ? Math.round((done.length / doneIds.length) * 10) / 10 : 0,
      avgIntervalDays: avgInterval,
      monthly,
      bySource: [...clientCountBySource.entries()].map(([source, clients]) => ({ source, clients, revenueCents: revenueBySource.get(source) ?? 0 })).sort((a, b) => b.revenueCents - a.revenueCents),
      top,
      audience,
    },
    team,
    services,
    months: await monthlyTrend(company, to),
  };
}

/** Últimos 12 meses: recebido, despesas (sem comissão), comissões geradas e lucro. */
async function monthlyTrend(company: Company, to: DateStr) {
  const tz = company.timezone;
  const lastMonth = to.slice(0, 7);
  const firstDate = new Date(Date.UTC(+lastMonth.slice(0, 4), +lastMonth.slice(5, 7) - 12, 1)).toISOString().slice(0, 10);
  const months = monthsBetween(firstDate, `${lastMonth}-01`);
  const start = zonedToUtc(firstDate, 0, tz);
  const endDay = addDays(new Date(Date.UTC(+lastMonth.slice(0, 4), +lastMonth.slice(5, 7), 1)).toISOString().slice(0, 10), 0);
  const end = zonedToUtc(endDay, 0, tz);

  const [payments, expenses, appts, members] = await Promise.all([
    db.payment.findMany({ where: { companyId: company.id, voidedAt: null, paidAt: { gte: start, lt: end } }, select: { paidAt: true, amountCents: true, feeCents: true } }),
    db.expense.findMany({ where: { companyId: company.id, category: { not: "COMISSOES" }, date: { gte: firstDate, lt: endDay } }, select: { date: true, amountCents: true } }),
    db.appointment.findMany({
      where: { companyId: company.id, status: "DONE", startAt: { gte: start, lt: end } },
      select: { startAt: true, priceCents: true, discountCents: true, providerId: true, payments: { where: { voidedAt: null }, select: { feeCents: true } } },
    }),
    db.membership.findMany({ where: { companyId: company.id }, select: { id: true, commissionPct: true } }),
  ]);
  const rate = new Map(members.map((m) => [m.id, m.commissionPct]));
  return months.slice(-12).map((m) => {
    const pay = payments.filter((p) => monthOf(toLocal(p.paidAt, tz).date) === m);
    const revenue = pay.reduce((t, p) => t + p.amountCents, 0);
    const fees = pay.reduce((t, p) => t + p.feeCents, 0);
    const exp = expenses.filter((e) => monthOf(e.date) === m).reduce((t, e) => t + e.amountCents, 0);
    const comm = appts
      .filter((a) => monthOf(toLocal(a.startAt, tz).date) === m)
      .reduce((t, a) => {
        const base = a.priceCents - a.discountCents - (company.commissionOnNet ? a.payments.reduce((s, p) => s + p.feeCents, 0) : 0);
        return t + Math.round((base * (rate.get(a.providerId) ?? 0)) / 100);
      }, 0);
    return { month: m, revenueCents: revenue, expensesCents: exp + fees, commissionCents: comm, profitCents: revenue - fees - exp - comm };
  });
}
