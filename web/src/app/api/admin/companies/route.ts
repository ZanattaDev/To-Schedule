import { apiRoute, json } from "@/lib/api";
import { requireApiAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { isPro, planLabel } from "@/lib/plan";

const PAGE = 25;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Todas as empresas, com dono, tamanho e plano. Sem dados dos clientes (LGPD: só contagens). */
export const GET = apiRoute(async (req) => {
  await requireApiAdmin();
  const p = req.nextUrl.searchParams;
  const q = norm((p.get("q") ?? "").trim().slice(0, 60));
  const segment = p.get("segment");
  const doc = p.get("doc");
  const plan = p.get("plan");
  const page = Math.max(0, Number(p.get("page") ?? 0) || 0);
  const d30 = new Date(Date.now() - 30 * 86_400_000);

  const [companies, members, clients, appts] = await Promise.all([
    db.company.findMany({
      include: { memberships: { where: { role: "OWNER", status: "ACTIVE" }, include: { user: { select: { name: true, email: true, phone: true } } }, take: 1 } },
      orderBy: { createdAt: "desc" },
    }),
    db.membership.groupBy({ by: ["companyId"], where: { status: "ACTIVE" }, _count: { _all: true } }),
    db.client.groupBy({ by: ["companyId"], where: { erasedAt: null }, _count: { _all: true } }),
    db.appointment.groupBy({ by: ["companyId"], where: { startAt: { gte: d30 } }, _count: { _all: true } }),
  ]);
  const n = (list: { companyId: string; _count: { _all: number } }[], id: string) => list.find((x) => x.companyId === id)?._count._all ?? 0;

  let rows = companies.map((c) => {
    const owner = c.memberships[0]?.user;
    return {
      id: c.id,
      name: c.displayName,
      legalName: c.legalName,
      segment: c.segment,
      documentType: c.documentType,
      document: c.document,
      city: c.city,
      state: c.state,
      color: c.primaryColor,
      logo: Boolean(c.logo),
      createdAt: c.createdAt.toISOString(),
      plan: c.plan,
      planUntil: c.planUntil?.toISOString() ?? null,
      vip: c.vip,
      pro: isPro(c),
      planLabel: planLabel(c),
      suspendedAt: c.suspendedAt?.toISOString() ?? null,
      suspendReason: c.suspendReason,
      owner: owner ? { name: owner.name, email: owner.email, phone: owner.phone } : null,
      members: n(members, c.id),
      clients: n(clients, c.id),
      appointments30d: n(appts, c.id),
    };
  });
  if (q) rows = rows.filter((r) => norm(`${r.name} ${r.legalName} ${r.owner?.name ?? ""} ${r.owner?.email ?? ""} ${r.city ?? ""}`).includes(q) || r.document.includes(q.replace(/\D/g, "") || "#"));
  if (segment) rows = rows.filter((r) => r.segment === segment);
  if (doc) rows = rows.filter((r) => r.documentType === doc);
  if (plan === "VIP") rows = rows.filter((r) => r.vip);
  else if (plan === "PRO") rows = rows.filter((r) => r.pro && !r.vip);
  else if (plan === "FREE") rows = rows.filter((r) => !r.pro);
  else if (plan === "SUSPENDED") rows = rows.filter((r) => r.suspendedAt);

  return json({ total: rows.length, page, pageSize: PAGE, companies: rows.slice(page * PAGE, (page + 1) * PAGE) });
});
