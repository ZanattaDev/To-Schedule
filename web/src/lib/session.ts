import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import { randomToken, sha256 } from "./crypto";
import { COMPANY_COOKIE, SESSION_COOKIE } from "./session-cookie";

const IDLE_MS = 7 * 24 * 60 * 60 * 1000; // expira após 7 dias sem uso
const ABSOLUTE_MS = 30 * 24 * 60 * 60 * 1000; // e no máximo 30 dias após o login
const TOUCH_MS = 60 * 60 * 1000; // renova no máximo 1x por hora

const cookieOptions = (maxAgeMs: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: Math.floor(maxAgeMs / 1000),
});

export async function requestMeta() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 300) ?? null };
}

export async function createSession(userId: string) {
  const token = randomToken();
  const { ip, userAgent } = await requestMeta();
  await db.session.create({
    data: { userId, tokenHash: sha256(token), ip, userAgent, expiresAt: new Date(Date.now() + IDLE_MS) },
  });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(IDLE_MS));
}

/** Sessão válida do request atual (memorizada por request). */
export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const session = await db.session.findUnique({ where: { tokenHash: sha256(token) } });
  if (!session) return null;

  const now = Date.now();
  if (session.expiresAt.getTime() <= now || session.createdAt.getTime() + ABSOLUTE_MS <= now) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  if (now - session.lastSeenAt.getTime() > TOUCH_MS) {
    const expiresAt = new Date(Math.min(now + IDLE_MS, session.createdAt.getTime() + ABSOLUTE_MS));
    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date(now), expiresAt } });
  }
  return session;
});

export async function getSessionUserId() {
  return (await getSession())?.userId ?? null;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
  jar.delete(COMPANY_COOKIE);
}

export async function setActiveCompany(companyId: string) {
  (await cookies()).set(COMPANY_COOKIE, companyId, cookieOptions(ABSOLUTE_MS));
}

export async function getActiveCompanyId() {
  return (await cookies()).get(COMPANY_COOKIE)?.value ?? null;
}
