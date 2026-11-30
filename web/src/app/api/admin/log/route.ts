import { apiRoute, json } from "@/lib/api";
import { requireApiAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

/** Últimas ações feitas no painel admin. */
export const GET = apiRoute(async () => {
  await requireApiAdmin();
  const events = await db.authEvent.findMany({
    where: { type: { startsWith: "admin:" } },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  return json({ events: events.map((e) => ({ id: e.id, action: e.type.slice(6), detail: e.detail, by: e.user?.name ?? "—", at: e.createdAt.toISOString() })) });
});
