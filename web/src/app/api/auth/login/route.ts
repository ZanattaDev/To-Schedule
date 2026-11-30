import { z } from "zod";
import { apiRoute, ApiError, json, limit, limitByIp, readBody } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { assertNotLocked, clearFailures, createChallenge, registerFailure } from "@/lib/auth-flow";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSession, requestMeta } from "@/lib/session";
import { verifyTurnstile } from "@/lib/turnstile";

const schema = z.object({
  email: z.string().trim().toLowerCase().max(200),
  password: z.string().min(1).max(200),
  turnstile: z.string().max(4000).optional(),
});

const INVALID = "E-mail ou senha incorretos";

export const POST = apiRoute(async (req) => {
  await limitByIp("login", 20, 15 * 60_000);
  const { email, password, turnstile } = await readBody(req, schema);
  await limit("login-email", email, 10, 15 * 60_000);
  if (!(await verifyTurnstile(turnstile, (await requestMeta()).ip))) {
    throw new ApiError(400, "Confirme que você não é um robô");
  }

  const user = await db.user.findUnique({ where: { email }, omit: { passwordHash: false } });
  if (user) assertNotLocked(user);

  // Sempre roda o bcrypt, para o tempo não revelar se o e-mail existe.
  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !ok) {
    if (!user) {
      await logAuthEvent("login_fail", null, email);
      throw new ApiError(401, INVALID);
    }
    const left = await registerFailure(user, "login_fail");
    throw new ApiError(401, left <= 2 ? `${INVALID}. Restam ${left} tentativa(s).` : INVALID);
  }

  if (user.disabledAt) {
    await logAuthEvent("login_fail", user.id, "conta desativada");
    throw new ApiError(403, "Esta conta foi desativada. Fale com o suporte do To Schedule.");
  }

  if (user.totpEnabled) {
    return json({ needs2fa: true, challenge: await createChallenge(user.id) });
  }

  await clearFailures(user.id);
  await createSession(user.id);
  await logAuthEvent("login_ok", user.id);
  return json({ ok: true, redirect: "/painel" });
});
