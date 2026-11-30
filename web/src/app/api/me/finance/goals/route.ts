import { apiRoute, ApiError, json, readBody, requireApiSession } from "@/lib/api";
import { assertPersonalAccess } from "@/lib/personal";
import { goalSchema } from "@/lib/personal-schema";
import { db } from "@/lib/db";

export const POST = apiRoute(async (req) => {
  const session = await requireApiSession();
  const { spaceId } = await assertPersonalAccess(session.userId);
  const data = await readBody(req, goalSchema);
  if ((await db.personalGoal.count({ where: { spaceId } })) >= 12) throw new ApiError(422, "Máximo de 12 metas");
  await db.personalGoal.create({ data: { ...data, deadline: data.deadline ?? null, userId: session.userId, spaceId } });
  return json({ ok: true }, 201);
});
