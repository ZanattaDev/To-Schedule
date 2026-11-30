import "server-only";
import { db } from "./db";
import { requestMeta } from "./session";

export async function logAuthEvent(type: string, userId: string | null, detail?: string) {
  const { ip, userAgent } = await requestMeta();
  await db.authEvent.create({ data: { type, userId, ip, userAgent, detail } });
}
