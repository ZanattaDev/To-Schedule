import { z } from "zod";
import { apiRoute, ApiError, json, limitByIp, readBody } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { hashPassword, validateNewPassword } from "@/lib/password";

const schema = z.object({ token: z.string().min(20).max(100), password: z.string().max(200) });

export const POST = apiRoute(async (req) => {
  await limitByIp("reset", 10, 15 * 60_000);
  const { token, password } = await readBody(req, schema);

  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new ApiError(400, "Este link expirou ou já foi usado. Peça um novo.", { expired: true });
  }

  const problem = await validateNewPassword(password, [record.user.name, record.user.email]);
  if (problem) throw new ApiError(422, problem, { fields: { password: problem } });

  await db.$transaction([
    db.user.update({
      where: { id: record.userId },
      data: {
        passwordHash: await hashPassword(password),
        passwordChangedAt: new Date(),
        failedLogins: 0,
        lockedUntil: null,
      },
    }),
    db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    // Derruba todas as sessões abertas: quem tinha a senha antiga perde o acesso.
    db.session.deleteMany({ where: { userId: record.userId } }),
  ]);
  await logAuthEvent("reset_ok", record.userId);
  return json({ ok: true });
});
