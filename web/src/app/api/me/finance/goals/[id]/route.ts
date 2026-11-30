import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiSession } from "@/lib/api";
import { assertPersonalAccess } from "@/lib/personal";
import { db } from "@/lib/db";

// Guardar (positivo) ou resgatar (negativo) dinheiro da meta
const schema = z.object({ depositCents: z.number().int().min(-1_000_000_000).max(1_000_000_000).refine((v) => v !== 0, "Informe o valor") });

export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const session = await requireApiSession();
  const { spaceId } = await assertPersonalAccess(session.userId);
  const { depositCents } = await readBody(req, schema);
  const g = await db.personalGoal.findFirst({ where: { id, spaceId } });
  if (!g) throw new ApiError(404, "Meta não encontrada");
  if (g.savedCents + depositCents < 0) throw new ApiError(422, "Não dá para tirar mais do que está guardado");
  const updated = await db.personalGoal.update({ where: { id }, data: { savedCents: g.savedCents + depositCents } });
  return json({ ok: true, savedCents: updated.savedCents, reached: updated.savedCents >= updated.targetCents });
});

export const DELETE = apiRoute(async (_req, { params }) => {
  const { id } = await params;
  const session = await requireApiSession();
  const { spaceId } = await assertPersonalAccess(session.userId);
  await db.personalGoal.deleteMany({ where: { id, spaceId } });
  return json({ ok: true });
});
