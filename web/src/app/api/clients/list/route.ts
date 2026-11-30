import { apiRoute, json, requireApiMembership } from "@/lib/api";
import { aggregateClients, assertCrm, metricsOf } from "@/lib/crm";
import { birthdayIn, parseTags, type ClientRow, type Segment } from "@/lib/crm-shared";
import { db } from "@/lib/db";
import { onlyDigits } from "@/lib/documents";
import { todayIn } from "@/lib/time";

const PAGE = 30;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Lista do CRM com métricas, filtros e resumo por segmento. */
export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCrm(membership);
  const p = req.nextUrl.searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 60);
  const segment = p.get("segment") as Segment | "BIRTHDAY" | null;
  const sort = p.get("sort") ?? "recent";
  const page = Math.max(0, Number(p.get("page") ?? 0) || 0);
  const tz = company.timezone;
  const today = todayIn(tz);

  const [clients, agg] = await Promise.all([
    db.client.findMany({
      where: { companyId: company.id, erasedAt: null },
      select: { id: true, name: true, phone: true, birthDate: true, tags: true, marketingOptIn: true, createdAt: true },
    }),
    aggregateClients(company.id),
  ]);

  const now = new Date();
  const rows: (ClientRow & { birthdayInDays: number | null })[] = clients.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    birthDate: c.birthDate,
    tags: parseTags(c.tags),
    marketingOptIn: c.marketingOptIn,
    createdAt: c.createdAt.toISOString(),
    birthdayInDays: birthdayIn(c.birthDate, today, 30),
    ...metricsOf(agg.get(c.id), c.createdAt, tz, now),
  }));

  const counts = { VIP: 0, ACTIVE: 0, NEW: 0, AT_RISK: 0, LOST: 0 } as Record<Segment, number>;
  for (const r of rows) counts[r.segment]++;
  const month = today.slice(5, 7);
  const summary = {
    total: rows.length,
    active90: rows.filter((r) => r.daysSinceLast !== null && r.daysSinceLast <= 90).length,
    segments: counts,
    birthdays: rows.filter((r) => r.birthDate?.slice(5, 7) === month).length,
    upcomingBirthdays: rows.filter((r) => r.birthdayInDays !== null).length,
    // receita perdida estimada: ticket médio × visitas que os sumidos/em risco deixaram de fazer por mês
    atRiskTicketCents: rows.filter((r) => r.segment === "AT_RISK" || r.segment === "LOST").reduce((t, r) => t + r.avgTicketCents, 0),
  };

  let list = rows;
  if (segment === "BIRTHDAY") list = list.filter((r) => r.birthdayInDays !== null);
  else if (segment && segment in counts) list = list.filter((r) => r.segment === segment);
  if (q) {
    const nq = norm(q);
    const dq = onlyDigits(q);
    list = list.filter((r) => norm(r.name).includes(nq) || (dq.length >= 3 && r.phone?.includes(dq)) || r.tags.some((t) => norm(t).includes(nq)));
  }
  const by: Record<string, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
    recent: (a, b) => (a.daysSinceLast ?? 1e9) - (b.daysSinceLast ?? 1e9),
    name: (a, b) => a.name.localeCompare(b.name, "pt-BR"),
    spent: (a, b) => b.spentCents - a.spentCents,
    visits: (a, b) => b.visits - a.visits,
    absent: (a, b) => (b.daysSinceLast ?? -1) - (a.daysSinceLast ?? -1),
    birthday: (a, b) => (a.birthdayInDays ?? 999) - (b.birthdayInDays ?? 999),
  };
  list = [...list].sort(segment === "BIRTHDAY" ? by.birthday : (by[sort] ?? by.recent));

  return json({ today, summary, total: list.length, page, pageSize: PAGE, clients: list.slice(page * PAGE, (page + 1) * PAGE) });
});
