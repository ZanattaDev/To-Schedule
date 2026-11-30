import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ApiError } from "./api";
import { freeSlots } from "./agenda";
import { db } from "./db";
import { isPro } from "./plan";
import { addDays, toLocal, type DateStr } from "./time";

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newToken = () => randomBytes(24).toString("base64url");

export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "meu-espaco";
}

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
const RESERVED = new Set(["admin", "api", "login", "painel", "meu", "agendar", "financas", "cadastro"]);

/** Endereço livre para o link (barbearia-do-ze, barbearia-do-ze-2...). */
export async function freeSlug(base: string, ignoreCompanyId?: string) {
  const root = RESERVED.has(base) ? `${base}-1` : base;
  for (let i = 0; i < 50; i++) {
    const s = i === 0 ? root : `${root.slice(0, 36)}-${i + 1}`;
    const taken = await db.company.findFirst({ where: { slug: s, ...(ignoreCompanyId ? { id: { not: ignoreCompanyId } } : {}) }, select: { id: true } });
    if (!taken) return s;
  }
  return `${root.slice(0, 30)}-${randomBytes(3).toString("hex")}`;
}
export const isReservedSlug = (s: string) => RESERVED.has(s);

/** Empresa com agendamento online aberto (ligado, Pro ativo e não suspensa). */
export async function bookableCompany(slug: string) {
  const company = await db.company.findUnique({ where: { slug: slug.toLowerCase().slice(0, 40) } });
  if (!company || !company.bookingEnabled || company.suspendedAt || !isPro(company)) throw new ApiError(404, "Agenda online não encontrada");
  return company;
}

type Company = Awaited<ReturnType<typeof bookableCompany>>;

/** Profissionais que atendem online esse serviço. */
export async function serviceProviders(companyId: string, serviceId: string) {
  return db.membership.findMany({
    where: { companyId, status: "ACTIVE", isProvider: true, services: { some: { serviceId } } },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export function bookingWindow(company: Company) {
  const now = toLocal(new Date(), company.timezone);
  return { today: now.date, nowMin: now.minutes, last: addDays(now.date, company.bookingDaysAhead) };
}

/** Horários livres respeitando antecedência mínima e janela de dias. */
export async function publicSlots(company: Company, serviceId: string, date: DateStr, providerId: string | null) {
  const service = await db.service.findFirst({ where: { id: serviceId, companyId: company.id, active: true } });
  if (!service) throw new ApiError(404, "Serviço não encontrado");
  const w = bookingWindow(company);
  if (date < w.today || date > w.last) return { service, providers: [] as { id: string; name: string; slots: number[] }[] };
  let providers = await serviceProviders(company.id, service.id);
  if (providerId) providers = providers.filter((p) => p.id === providerId);
  // antecedência: hoje só a partir de agora + X minutos (conta também virar o dia)
  const minAbs = w.nowMin + company.bookingLeadMin;
  const minToday = date === w.today ? minAbs : date === addDays(w.today, 1) ? minAbs - 24 * 60 : -1;
  const out = await Promise.all(
    providers.map(async (p) => ({
      id: p.id,
      name: p.user.name,
      slots: (await freeSlots(p.id, date, service.durationMin, company.timezone)).filter((s) => s >= minToday),
    })),
  );
  return { service, providers: out };
}
