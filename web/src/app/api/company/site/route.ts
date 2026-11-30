import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { AMENITIES, FONTS, LAYOUTS, PAY_METHODS, RADII, SITE_SECTIONS, THEMES, parseList, parseTheme } from "@/lib/site-shared";

async function ctx() {
  const { membership, company } = await requireApiMembership();
  if (!hasPermission(membership, "empresa")) throw new ApiError(403, "Sem acesso aos dados da empresa");
  return company;
}

/** Conteúdo da página pública: sobre, fotos, comodidades, pagamento, redes, categorias e avaliações. */
export const GET = apiRoute(async () => {
  const company = await ctx();
  const [photos, services, reviews] = await Promise.all([
    db.companyPhoto.findMany({ where: { companyId: company.id }, select: { id: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    db.service.findMany({ where: { companyId: company.id, active: true }, select: { id: true, name: true, category: true, color: true }, orderBy: { name: "asc" } }),
    db.review.findMany({ where: { companyId: company.id }, select: { id: true, rating: true, comment: true, author: true, hidden: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return json({
    about: company.about ?? "",
    amenities: parseList(company.amenities),
    payments: parseList(company.paymentMethods),
    instagram: company.instagram ?? "",
    facebook: company.facebook ?? "",
    tiktok: company.tiktok ?? "",
    theme: parseTheme(company.siteTheme),
    color: company.primaryColor,
    photos: photos.map((p) => ({ id: p.id, src: `/api/public/photo/${p.id}` })),
    services,
    reviews: reviews.map((r) => ({ ...r, createdAt: r.createdAt.toISOString().slice(0, 10) })),
  });
});

const handle = z.string().trim().max(60).transform((v) => v.replace(/^@/, "").replace(/^https?:\/\/(www\.)?[^/]+\//, "").replace(/\/$/, ""));
const schema = z.object({
  about: z.string().trim().max(1500),
  amenities: z.array(z.enum(AMENITIES.map((a) => a.id) as [string, ...string[]])).max(20),
  payments: z.array(z.enum(PAY_METHODS.map((a) => a.id) as [string, ...string[]])).max(10),
  instagram: handle,
  facebook: handle,
  tiktok: handle,
  categories: z.array(z.object({ id: z.string().max(40), category: z.string().trim().max(30) })).max(200),
  theme: z.object({
    theme: z.enum(THEMES.map((t) => t.id) as [string, ...string[]]),
    font: z.enum(FONTS.map((t) => t.id) as [string, ...string[]]),
    layout: z.enum(LAYOUTS.map((t) => t.id) as [string, ...string[]]),
    radius: z.enum(RADII.map((t) => t.id) as [string, ...string[]]),
    headline: z.string().trim().max(80),
    tagline: z.string().trim().max(160),
    cta: z.string().trim().max(24),
    sections: z.array(z.object({ id: z.enum(SITE_SECTIONS.map((s) => s.id) as [string, ...string[]]), visible: z.boolean() })).max(10),
  }).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export const PUT = apiRoute(async (req) => {
  const company = await ctx();
  const b = await readBody(req, schema);
  await db.$transaction([
    db.company.update({
      where: { id: company.id },
      data: { about: b.about || null, amenities: b.amenities.join(","), paymentMethods: b.payments.join(","), instagram: b.instagram || null, facebook: b.facebook || null, tiktok: b.tiktok || null, ...(b.theme ? { siteTheme: JSON.stringify(parseTheme(JSON.stringify(b.theme))) } : {}), ...(b.color ? { primaryColor: b.color } : {}) },
    }),
    ...b.categories.map((c) => db.service.updateMany({ where: { id: c.id, companyId: company.id }, data: { category: c.category || null } })),
  ]);
  return json({ ok: true });
});
