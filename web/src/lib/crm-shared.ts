// Tipos e rótulos do CRM usados no servidor e no navegador.

export type Segment = "VIP" | "ACTIVE" | "NEW" | "AT_RISK" | "LOST";

export const SEGMENTS: Record<Segment, { label: string; hint: string; tone: string; color: string }> = {
  VIP: { label: "VIP", hint: "5+ visitas e vindo com frequência", tone: "bg-teal-50 text-teal-700 ring-teal-200", color: "#0e9f8e" },
  ACTIVE: { label: "Ativo", hint: "Voltando no ritmo de sempre", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200", color: "#18a058" },
  NEW: { label: "Novo", hint: "Primeira visita ou recém-cadastrado", tone: "bg-sky-50 text-sky-700 ring-sky-200", color: "#0ea5e9" },
  AT_RISK: { label: "Em risco", hint: "Passou do tempo que costuma voltar", tone: "bg-amber-50 text-amber-700 ring-amber-200", color: "#d48806" },
  LOST: { label: "Sumido", hint: "Mais de 90 dias sem vir", tone: "bg-rose-50 text-rose-700 ring-rose-200", color: "#e5484d" },
};

export const SOURCES = [
  { id: "INDICACAO", label: "Indicação" },
  { id: "INSTAGRAM", label: "Instagram" },
  { id: "GOOGLE", label: "Google" },
  { id: "PASSANDO", label: "Passou na frente" },
  { id: "OUTRO", label: "Outro" },
] as const;

export const sourceLabel = (id: string | null | undefined) => SOURCES.find((s) => s.id === id)?.label ?? null;

export type ClientMetrics = {
  visits: number;
  spentCents: number;
  avgTicketCents: number;
  firstVisit: string | null;
  lastVisit: string | null;
  nextAppointment: string | null;
  noShows: number;
  daysSinceLast: number | null;
  avgIntervalDays: number | null;
  segment: Segment;
};

export type ClientRow = {
  id: string;
  name: string;
  phone: string | null;
  birthDate: string | null;
  tags: string[];
  marketingOptIn: boolean;
  createdAt: string;
} & ClientMetrics;

export function relativeDays(days: number | null) {
  if (days === null) return "nunca";
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  if (days < 30) return `há ${days} dias`;
  const months = Math.round(days / 30);
  if (months < 12) return `há ${months} ${months === 1 ? "mês" : "meses"}`;
  const years = Math.floor(days / 365);
  return `há ${years} ${years === 1 ? "ano" : "anos"}`;
}

/** Faz aniversário nos próximos `days` dias (inclui hoje)? Retorna em quantos dias. */
export function birthdayIn(birthDate: string | null, today: string, days = 31) {
  if (!birthDate) return null;
  const [, m, d] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const base = Date.UTC(ty, tm - 1, td);
  for (const y of [ty, ty + 1]) {
    const diff = Math.round((Date.UTC(y, m - 1, d) - base) / 86_400_000);
    if (diff >= 0) return diff <= days ? diff : null;
  }
  return null;
}

export function parseTags(raw: string) {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === "string").slice(0, 20) : [];
  } catch {
    return [];
  }
}
