import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { freeSlug, isReservedSlug, slugify, SLUG_RE } from "@/lib/booking";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { isPro } from "@/lib/plan";

async function ctx() {
  const { membership, company } = await requireApiMembership();
  if (!hasPermission(membership, "empresa")) throw new ApiError(403, "Sem acesso aos dados da empresa");
  return company;
}

/** Configuração do agendamento online. Na primeira vez já sugere um link com o nome da empresa. */
export const GET = apiRoute(async () => {
  const company = await ctx();
  let slug = company.slug;
  if (!slug) {
    slug = await freeSlug(slugify(company.displayName), company.id);
    await db.company.update({ where: { id: company.id }, data: { slug } });
  }
  const [providers, services] = await Promise.all([
    db.membership.count({ where: { companyId: company.id, status: "ACTIVE", isProvider: true, workingHours: { some: {} } } }),
    db.service.count({ where: { companyId: company.id, active: true } }),
  ]);
  return json({
    slug,
    enabled: company.bookingEnabled,
    leadMin: company.bookingLeadMin,
    daysAhead: company.bookingDaysAhead,
    cancelHours: company.bookingCancelHours,
    message: company.bookingMessage ?? "",
    pro: isPro(company),
    ready: { providersWithHours: providers, services },
  });
});

const schema = z.object({
  enabled: z.boolean(),
  slug: z.string().trim().toLowerCase().regex(SLUG_RE, "Use letras, números e hífen (3 a 40)"),
  leadMin: z.number().int().min(0).max(7 * 24 * 60),
  daysAhead: z.number().int().min(1).max(180),
  cancelHours: z.number().int().min(0).max(72),
  message: z.string().trim().max(300),
});

export const PUT = apiRoute(async (req) => {
  const company = await ctx();
  const body = await readBody(req, schema);
  if (isReservedSlug(body.slug)) throw new ApiError(422, "Esse endereço é reservado, escolha outro", { fields: { slug: "Reservado" } });
  const taken = await db.company.findFirst({ where: { slug: body.slug, id: { not: company.id } }, select: { id: true } });
  if (taken) throw new ApiError(409, "Esse link já está em uso por outro estabelecimento", { fields: { slug: "Em uso" } });
  if (body.enabled && !isPro(company)) throw new ApiError(402, "O agendamento online faz parte do plano Pro");
  await db.company.update({
    where: { id: company.id },
    data: { slug: body.slug, bookingEnabled: body.enabled, bookingLeadMin: body.leadMin, bookingDaysAhead: body.daysAhead, bookingCancelHours: body.cancelHours, bookingMessage: body.message || null },
  });
  return json({ ok: true });
});
