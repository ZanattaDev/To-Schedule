import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";

async function ctx() {
  const { membership, company } = await requireApiMembership();
  if (!hasPermission(membership, "empresa")) throw new ApiError(403, "Sem acesso aos dados da empresa");
  return company;
}

export const DELETE = apiRoute(async (_req, { params }) => {
  const { id } = await params;
  const company = await ctx();
  const r = await db.companyPhoto.deleteMany({ where: { id, companyId: company.id } });
  if (!r.count) throw new ApiError(404, "Foto não encontrada");
  return json({ ok: true });
});

/** Vira a foto de capa (primeira). */
export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const company = await ctx();
  await readBody(req, z.object({ action: z.literal("cover") }));
  const photos = await db.companyPhoto.findMany({ where: { companyId: company.id }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } });
  if (!photos.some((p) => p.id === id)) throw new ApiError(404, "Foto não encontrada");
  const order = [id, ...photos.map((p) => p.id).filter((x) => x !== id)];
  await db.$transaction(order.map((pid, i) => db.companyPhoto.update({ where: { id: pid }, data: { position: i } })));
  return json({ ok: true });
});
