import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { db } from "./db";
import { ApiError } from "./api";
import { logAuthEvent } from "./audit";

export const MAX_FAILED = 5;
export const LOCK_MINUTES = 15;

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET ausente ou curto demais");
  return new TextEncoder().encode(secret);
}

export function assertNotLocked(user: { lockedUntil: Date | null }) {
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000);
    throw new ApiError(429, `Muitas tentativas. Tente de novo em ${minutes} min.`);
  }
}

/** Conta erro de senha/2FA; na 5ª, bloqueia a conta por 15 minutos. */
export async function registerFailure(user: { id: string; failedLogins: number }, type: string) {
  const failed = user.failedLogins + 1;
  if (failed >= MAX_FAILED) {
    await db.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) },
    });
    await logAuthEvent("locked", user.id);
    throw new ApiError(429, `Conta bloqueada por ${LOCK_MINUTES} min após ${MAX_FAILED} tentativas erradas.`);
  }
  await db.user.update({ where: { id: user.id }, data: { failedLogins: failed } });
  await logAuthEvent(type, user.id);
  return MAX_FAILED - failed;
}

export async function clearFailures(userId: string) {
  await db.user.update({ where: { id: userId }, data: { failedLogins: 0, lockedUntil: null } });
}

/** Ticket curto entre a senha certa e o código do 2FA. */
export async function createChallenge(userId: string) {
  return new SignJWT({ purpose: "2fa" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key());
}

export async function readChallenge(token: string) {
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (payload.purpose !== "2fa" || typeof payload.sub !== "string") throw new Error();
    return payload.sub;
  } catch {
    throw new ApiError(401, "O tempo para o código acabou. Entre de novo.", { restart: true });
  }
}
