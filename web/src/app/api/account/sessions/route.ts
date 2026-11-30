import { z } from "zod";
import { apiRoute, json, readBody, requireApiSession } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { db } from "@/lib/db";

const schema = z.union([z.object({ id: z.string().max(40) }), z.object({ allOthers: z.literal(true) })]);

/** Encerra uma sessão específica ou todas menos a atual. */
export const POST = apiRoute(async (req) => {
  const session = await requireApiSession();
  const body = await readBody(req, schema);
  if ("allOthers" in body) {
    const { count } = await db.session.deleteMany({ where: { userId: session.userId, id: { not: session.id } } });
    await logAuthEvent("sessions_revoked", session.userId, `${count} sessões`);
    return json({ ok: true, message: `${count} aparelho(s) desconectado(s)` });
  }
  await db.session.deleteMany({ where: { id: body.id, userId: session.userId, NOT: { id: session.id } } });
  await logAuthEvent("sessions_revoked", session.userId, "1 sessão");
  return json({ ok: true });
});
