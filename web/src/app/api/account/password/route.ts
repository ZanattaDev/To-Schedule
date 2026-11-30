import { z } from "zod";
import { apiRoute, ApiError, json, limit, readBody, requireApiSession } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { db } from "@/lib/db";
import { hashPassword, validateNewPassword, verifyPassword } from "@/lib/password";

const schema = z.object({ current: z.string().max(200), password: z.string().max(200) });

export const POST = apiRoute(async (req) => {
  const session = await requireApiSession();
  await limit("password-change", session.userId, 5, 15 * 60_000);
  const { current, password } = await readBody(req, schema);

  const user = await db.user.findUniqueOrThrow({ where: { id: session.userId }, omit: { passwordHash: false } });
  if (!(await verifyPassword(current, user.passwordHash))) {
    throw new ApiError(401, "Senha atual incorreta", { fields: { current: "Senha atual incorreta" } });
  }
  const problem = await validateNewPassword(password, [user.name, user.email]);
  if (problem) throw new ApiError(422, problem, { fields: { password: problem } });

  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date() },
    }),
    db.session.deleteMany({ where: { userId: user.id, id: { not: session.id } } }),
  ]);
  await logAuthEvent("password_change", user.id);
  return json({ ok: true, message: "Senha alterada. Os outros aparelhos foram desconectados." });
});
