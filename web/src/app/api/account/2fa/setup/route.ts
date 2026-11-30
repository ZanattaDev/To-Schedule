import QRCode from "qrcode";
import { apiRoute, ApiError, json, limit, requireApiSession } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { generateSecret, otpauthUrl } from "@/lib/totp";

/** Gera um segredo novo (ainda desligado) e devolve o QR code para o app autenticador. */
export const POST = apiRoute(async () => {
  const session = await requireApiSession();
  await limit("2fa-setup", session.userId, 10, 15 * 60_000);
  const user = await db.user.findUniqueOrThrow({ where: { id: session.userId } });
  if (user.totpEnabled) throw new ApiError(409, "A verificação em duas etapas já está ligada");

  const secret = generateSecret();
  await db.user.update({ where: { id: user.id }, data: { totpSecret: encrypt(secret), totpLastStep: null } });
  const url = otpauthUrl(secret, user.email);
  return json({ secret: secret.match(/.{1,4}/g)!.join(" "), qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) });
});
