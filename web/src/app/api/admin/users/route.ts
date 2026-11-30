import { apiRoute, json } from "@/lib/api";
import { requireApiAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { roleLabel } from "@/lib/permissions";

const PAGE = 30;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Todas as pessoas com conta. Nunca mostra senha, 2FA secreto nem as finanças pessoais. */
export const GET = apiRoute(async (req) => {
  await requireApiAdmin();
  const p = req.nextUrl.searchParams;
  const q = norm((p.get("q") ?? "").trim().slice(0, 60));
  const filter = p.get("filter");
  const page = Math.max(0, Number(p.get("page") ?? 0) || 0);

  const [users, lastSeen] = await Promise.all([
    db.user.findMany({
      select: {
        id: true, name: true, email: true, phone: true, createdAt: true, totpEnabled: true, lockedUntil: true, disabledAt: true, vip: true, isSuperAdmin: true, isModerator: true,
        memberships: { select: { role: true, status: true, company: { select: { id: true, displayName: true } } } },
        personalSpace: { select: { space: { select: { extraSeats: true, _count: { select: { members: true } } } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.session.groupBy({ by: ["userId"], _max: { lastSeenAt: true }, _count: { _all: true } }),
  ]);
  const now = new Date();
  let rows = users.map((u) => {
    const s = lastSeen.find((x) => x.userId === u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      createdAt: u.createdAt.toISOString(),
      lastSeen: s?._max.lastSeenAt?.toISOString() ?? null,
      sessions: s?._count._all ?? 0,
      twoFactor: u.totpEnabled,
      locked: Boolean(u.lockedUntil && u.lockedUntil > now),
      disabled: Boolean(u.disabledAt),
      vip: u.vip,
      wallet: u.personalSpace ? { members: u.personalSpace.space._count.members, seats: 2 + u.personalSpace.space.extraSeats, extra: u.personalSpace.space.extraSeats } : null,
      admin: u.isSuperAdmin,
      moderator: u.isModerator,
      companies: u.memberships.map((m) => ({ id: m.company.id, name: m.company.displayName, role: roleLabel(m.role), status: m.status })),
    };
  });
  if (q) rows = rows.filter((r) => norm(`${r.name} ${r.email} ${r.phone ?? ""}`).includes(q));
  if (filter === "vip") rows = rows.filter((r) => r.vip);
  else if (filter === "no_company") rows = rows.filter((r) => r.companies.every((c) => c.status !== "ACTIVE"));
  else if (filter === "locked") rows = rows.filter((r) => r.locked || r.disabled);
  return json({ total: rows.length, page, pageSize: PAGE, users: rows.slice(page * PAGE, (page + 1) * PAGE) });
});
