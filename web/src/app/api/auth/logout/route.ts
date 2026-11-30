import { apiRoute, json } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { destroySession, getSession } from "@/lib/session";

export const POST = apiRoute(async () => {
  const session = await getSession();
  await destroySession();
  if (session) await logAuthEvent("logout", session.userId);
  return json({ ok: true, redirect: "/login" });
});
