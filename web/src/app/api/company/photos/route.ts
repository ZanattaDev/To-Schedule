import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { MAX_PHOTOS } from "@/lib/site-shared";

const MAX = 700 * 1024;
const schema = z.object({ data: z.string().regex(/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/, "Imagem inválida").max(MAX, "Foto grande demais") });

/** Envia uma foto (o navegador já reduz para ~1600px antes). */
export const POST = apiRoute(
  async (req) => {
    const { membership, company } = await requireApiMembership();
    if (!hasPermission(membership, "empresa")) throw new ApiError(403, "Sem acesso aos dados da empresa");
    const { data } = await readBody(req, schema, MAX + 1024);
    const count = await db.companyPhoto.count({ where: { companyId: company.id } });
    if (count >= MAX_PHOTOS) throw new ApiError(422, `No máximo ${MAX_PHOTOS} fotos`);
    const photo = await db.companyPhoto.create({ data: { companyId: company.id, data, position: count } });
    return json({ id: photo.id, src: `/api/public/photo/${photo.id}` }, 201);
  },
  { maxBody: MAX + 1024 },
);
