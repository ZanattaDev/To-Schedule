import { z } from "zod";
import { apiRoute, ApiError, json, limit, limitByIp, readBody } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { assertNotLocked, clearFailures, readChallenge, registerFailure } from "@/lib/auth-flow";
import { decrypt, sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { createSession } from "@/lib/session";
import { normalizeRecoveryCode, verifyTotp } from "@/lib/totp";

const schema = z.object({
  challenge: z.string().max(2000),
  code: z.string().trim().max(20),
});

export const POST = apiRoute(async (req) => {
  await limitByIp("2fa", 20, 15 * 60_000);
  const { challenge, code } = await readBody(req, schema);
  const userId = await readChallenge(challenge);
  await limit("2fa-user", userId, 10, 15 * 60_000);

  const user = await db.user.findUnique({
    where: { id: userId },
    omit: { totpSecret: false, recoveryCodes: false },
  });
  if (!user?.totpEnabled || !user.totpSecret || user.disabledAt) throw new ApiError(401, "Entre de novo.", { restart: true });
  assertNotLocked(user);

  const digits = code.replace(/\D/g, "");
  let detail = "app";
  if (digits.length === 6 && code.replace(/[\s-]/g, "").length === 6) {
    const step = verifyTotp(decrypt(user.totpSecret), digits, user.totpLastStep);
    if (step == null) {
      await registerFailure(user, "2fa_fail");
      throw new ApiError(401, "Código incorreto");
    }
    await db.user.update({ where: { id: user.id }, data: { totpLastStep: step } });
  } else {
    const hashes: string[] = JSON.parse(user.recoveryCodes ?? "[]");
    const hash = sha256(normalizeRecoveryCode(code));
    if (!hashes.includes(hash)) {
      await registerFailure(user, "2fa_fail");
      throw new ApiError(401, "Código de recuperação inválido");
    }
    await db.user.update({
      where: { id: user.id },
      data: { recoveryCodes: JSON.stringify(hashes.filter((h) => h !== hash)) },
    });
    detail = `recuperação (${hashes.length - 1} restantes)`;
  }

  await clearFailures(user.id);
  await createSession(user.id);
  await logAuthEvent("2fa_ok", user.id, detail);
  return json({ ok: true, redirect: "/painel" });
});
