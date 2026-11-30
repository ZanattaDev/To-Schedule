import { z } from "zod";
import { apiRoute, ApiError, json, limit, limitByIp, readBody } from "@/lib/api";
import { assertNotBlocked, blocksOver, FREEING } from "@/lib/agenda";
import { bookableCompany, bookingWindow, hashToken, newToken, publicSlots } from "@/lib/booking";
import { db } from "@/lib/db";
import { onlyDigits } from "@/lib/documents";
import { requestMeta } from "@/lib/session";
import { isDateStr, zonedToUtc } from "@/lib/time";
import { verifyTurnstile } from "@/lib/turnstile";
import { hasModule } from "@/lib/modules";
import { parseIds } from "@/lib/covers";
import { parseList, parseTheme } from "@/lib/site-shared";

const shortName = (n: string) => {
  const p = n.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0];
};

/** Junta intervalos sobrepostos (expediente de todos os profissionais → horário do espaço). */
function merge(list: [number, number][]) {
  const sorted = [...list].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [s, e] of sorted) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}

/** Dados públicos da página do espaço: empresa, serviços, equipe, horário, fotos, avaliações e clube. */
export const GET = apiRoute(async (_req, { params }) => {
  const { slug } = await params;
  await limitByIp("public-site", 300, 15 * 60_000);
  const company = await bookableCompany(slug);
  const [services, providers, photos, reviews, agg, plans] = await Promise.all([
    db.service.findMany({
      where: { companyId: company.id, active: true, providers: { some: { membership: { status: "ACTIVE", isProvider: true } } } },
      select: { id: true, name: true, description: true, durationMin: true, priceCents: true, color: true, category: true, providers: { select: { membershipId: true } } },
      orderBy: { name: "asc" },
    }),
    db.membership.findMany({
      where: { companyId: company.id, status: "ACTIVE", isProvider: true },
      select: { id: true, color: true, user: { select: { name: true } }, workingHours: { select: { weekday: true, startMin: true, endMin: true } }, _count: { select: { services: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.companyPhoto.findMany({ where: { companyId: company.id }, select: { id: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    db.review.findMany({ where: { companyId: company.id, hidden: false }, select: { id: true, rating: true, comment: true, author: true, createdAt: true, appointment: { select: { service: { select: { name: true } } } } }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.review.aggregate({ where: { companyId: company.id, hidden: false }, _avg: { rating: true }, _count: { _all: true } }),
    hasModule(company, "assinaturas")
      ? db.subscriptionPlan.findMany({ where: { companyId: company.id, active: true }, select: { id: true, name: true, priceCents: true, usesPerMonth: true, serviceIds: true }, orderBy: { priceCents: "asc" } })
      : Promise.resolve([]),
  ]);
  const w = bookingWindow(company);
  const hours = Array.from({ length: 7 }, (_, wd) => merge(providers.flatMap((p) => p.workingHours.filter((h) => h.weekday === wd).map((h) => [h.startMin, h.endMin] as [number, number]))));
  const svcName = new Map(services.map((s) => [s.id, s.name]));
  return json({
    company: {
      name: company.displayName,
      logo: company.logo,
      color: company.primaryColor,
      segment: company.segment,
      phone: company.phone,
      address: [company.address, company.addressNumber, company.district, company.city && `${company.city}${company.state ? `/${company.state}` : ""}`].filter(Boolean).join(", ") || null,
      message: company.bookingMessage,
      about: company.about,
      amenities: parseList(company.amenities),
      payments: parseList(company.paymentMethods),
      instagram: company.instagram,
      facebook: company.facebook,
      tiktok: company.tiktok,
    },
    theme: parseTheme(company.siteTheme),
    window: { today: w.today, last: w.last, nowMin: w.nowMin },
    hours,
    photos: photos.map((p) => `/api/public/photo/${p.id}`),
    rating: { avg: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : null, count: agg._count._all },
    reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, author: r.author, date: r.createdAt.toISOString().slice(0, 10), service: r.appointment.service.name })),
    plans: plans.map((p) => ({ id: p.id, name: p.name, priceCents: p.priceCents, usesPerMonth: p.usesPerMonth, services: parseIds(p.serviceIds).map((id) => svcName.get(id)).filter(Boolean) })),
    services: services.map(({ providers: ps, ...s }) => ({ ...s, providerIds: ps.map((p) => p.membershipId) })),
    providers: providers.map((p) => ({ id: p.id, name: shortName(p.user.name), color: p.color, services: p._count.services })),
  });
});

const schema = z.object({
  serviceId: z.string().max(40),
  providerId: z.string().max(40).nullable(),
  date: z.string().refine(isDateStr, "Data inválida"),
  startMin: z.number().int().min(0).max(24 * 60 - 5),
  name: z.string().trim().min(3, "Seu nome completo").max(80),
  phone: z.string().max(30).transform(onlyDigits).refine((v) => v.length === 10 || v.length === 11, "WhatsApp com DDD"),
  notes: z.string().trim().max(200).optional(),
  turnstile: z.string().max(2048).optional(),
});

/** Cliente marca o horário. Confere tudo de novo no servidor (horário livre, janela, antecedência). */
export const POST = apiRoute(async (req, { params }) => {
  const { slug } = await params;
  await limitByIp("public-booking", 8, 60 * 60_000);
  const company = await bookableCompany(slug);
  const body = await readBody(req, schema);
  const { ip } = await requestMeta();
  if (!(await verifyTurnstile(body.turnstile, ip))) throw new ApiError(400, "Confirme que você não é um robô");
  await limit("public-booking-phone", `${company.id}:${body.phone}`, 4, 24 * 60 * 60_000);

  const tz = company.timezone;
  const now = new Date();
  // no máximo 3 horários futuros marcados online pelo mesmo WhatsApp
  const pending = await db.appointment.count({
    where: { companyId: company.id, source: "ONLINE", status: { in: ["SCHEDULED", "CONFIRMED"] }, startAt: { gt: now }, client: { phone: body.phone } },
  });
  if (pending >= 3) throw new ApiError(429, "Você já tem 3 horários marcados. Fale com o estabelecimento para marcar mais.");

  const win = bookingWindow(company);
  if (body.date < win.today || body.date > win.last) throw new ApiError(422, "Essa data está fora do período de agendamento online");
  const { service, providers } = await publicSlots(company, body.serviceId, body.date, body.providerId);
  const free = providers.filter((p) => p.slots.includes(body.startMin));
  if (!free.length) throw new ApiError(409, "Esse horário acabou de ser ocupado. Escolha outro.", { conflict: true });
  // "qualquer profissional": quem tem menos atendimentos no dia fica com o horário
  let chosen = free[0];
  if (!body.providerId && free.length > 1) {
    const counts = await Promise.all(free.map((p) => db.appointment.count({ where: { providerId: p.id, status: { notIn: FREEING }, startAt: { gte: zonedToUtc(body.date, 0, tz), lt: zonedToUtc(body.date, 24 * 60, tz) } } })));
    chosen = free[counts.indexOf(Math.min(...counts))];
  }

  const startAt = zonedToUtc(body.date, body.startMin, tz);
  const endAt = new Date(startAt.getTime() + service.durationMin * 60_000);
  const token = newToken();
  await db.$transaction(async (tx) => {
    const existing = await tx.client.findFirst({ where: { companyId: company.id, phone: body.phone, erasedAt: null }, select: { id: true } });
    const clientId = existing?.id ?? (await tx.client.create({ data: { companyId: company.id, name: body.name, phone: body.phone, source: "OUTRO" } })).id;
    const created = await tx.appointment.create({
      data: {
        companyId: company.id,
        providerId: chosen.id,
        serviceId: service.id,
        clientId,
        startAt,
        endAt,
        priceCents: service.priceCents,
        notes: body.notes ? `Pelo cliente: ${body.notes}` : null,
        source: "ONLINE",
        publicTokenHash: hashToken(token),
      },
    });
    const clash = await tx.appointment.count({
      where: { providerId: chosen.id, id: { not: created.id }, status: { notIn: FREEING }, startAt: { lt: endAt }, endAt: { gt: startAt } },
    });
    if (clash > 0) throw new ApiError(409, "Esse horário acabou de ser ocupado. Escolha outro.", { conflict: true });
    assertNotBlocked(await tx.timeBlock.count({ where: blocksOver(chosen.id, startAt, endAt) }));
  });
  return json({ ok: true, token }, 201);
});
