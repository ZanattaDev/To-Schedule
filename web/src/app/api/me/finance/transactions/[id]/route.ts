import { apiRoute, ApiError, json, readBody, requireApiSession } from "@/lib/api";
import { assertPersonalAccess } from "@/lib/personal";
import { txSchema } from "@/lib/personal-schema";
import { db } from "@/lib/db";

async function mine(spaceId: string, id: string) {
  const t = await db.personalTransaction.findFirst({ where: { id, spaceId } });
  if (!t) throw new ApiError(404, "Lançamento não encontrado");
  return t;
}

export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const session = await requireApiSession();
  const { spaceId } = await assertPersonalAccess(session.userId);
  await mine(spaceId, id);
  const { repeatMonths: _r, ...data } = await readBody(req, txSchema);
  void _r;
  await db.personalTransaction.update({ where: { id }, data });
  return json({ ok: true });
});

/** ?serie=1 apaga este e os próximos da mesma repetição. */
export const DELETE = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const session = await requireApiSession();
  const { spaceId } = await assertPersonalAccess(session.userId);
  const t = await mine(spaceId, id);
  const series = req.nextUrl.searchParams.get("serie") === "1" && t.groupId;
  const { count } = await db.personalTransaction.deleteMany({
    where: series ? { spaceId, groupId: t.groupId, date: { gte: t.date } } : { id, spaceId },
  });
  return json({ ok: true, deleted: count });
});
