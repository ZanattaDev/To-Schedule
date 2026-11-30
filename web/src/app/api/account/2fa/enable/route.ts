import { z } from "zod";
import { apiRoute, ApiError, json, limit, readBody, requireApiSession } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { decrypt, sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { generateRecoveryCodes, normalizeRecoveryCode, verifyTotp } from "@/lib/totp";

const schema = z.object({ code: z.string().trim().max(10) });

export const POST = apiRoute(async (req) => {
  const session = await requireApiSession();
  await limit("2fa-enable", session.userId, 10, 15 * 60_000);
  const { code } = await readBody(req, schema);
  const user = await db.user.findUniqueOrThrow({ where: { id: session.userId }, omit: { totpSecret: false } });
  if (user.totpEnabled) throw new ApiError(409, "A verificação em duas etapas já está ligada");
  if (!user.totpSecret) throw new ApiError(400, "Comece a configuração de novo");

  const step = verifyTotp(decrypt(user.totpSecret), code, null);
  if (step == null) throw new ApiError(401, "Código incorreto. Confira o horário do celular.");

  const codes = generateRecoveryCodes();
  await db.user.update({
    where: { id: user.id },
    data: {
      totpEnabled: true,
      totpLastStep: step,
      recoveryCodes: JSON.stringify(codes.map((c) => sha256(normalizeRecoveryCode(c)))),
    },
  });
  await logAuthEvent("2fa_on", user.id);
  // Mostrados uma única vez; só os hashes ficam salvos.
  return json({ ok: true, recoveryCodes: codes });
});
