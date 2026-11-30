import { z } from "zod";
import { apiRoute, ApiError, json, limit, readBody, requireApiSession } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { decrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { verifyTotp } from "@/lib/totp";

const schema = z.object({ password: z.string().max(200), code: z.string().trim().max(10) });

export const POST = apiRoute(async (req) => {
  const session = await requireApiSession();
  await limit("2fa-disable", session.userId, 5, 15 * 60_000);
  const { password, code } = await readBody(req, schema);
  const user = await db.user.findUniqueOrThrow({
    where: { id: session.userId },
    omit: { passwordHash: false, totpSecret: false },
  });
  if (!user.totpEnabled || !user.totpSecret) throw new ApiError(409, "A verificação já está desligada");
  if (!(await verifyPassword(password, user.passwordHash))) throw new ApiError(401, "Senha incorreta");
  if (verifyTotp(decrypt(user.totpSecret), code, user.totpLastStep) == null) {
    throw new ApiError(401, "Código incorreto");
  }
  await db.user.update({
    where: { id: user.id },
    data: { totpEnabled: false, totpSecret: null, totpLastStep: null, recoveryCodes: null },
  });
  await logAuthEvent("2fa_off", user.id);
  return json({ ok: true });
});
