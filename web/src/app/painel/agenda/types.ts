export type Status = "SCHEDULED" | "CONFIRMED" | "DONE" | "NO_SHOW" | "CANCELED";

export type Provider = { id: string; name: string; color: string; serviceIds: string[]; hours: Record<string, [number, number][]> };
export type Appointment = {
  id: string;
  providerId: string;
  date: string;
  startMin: number;
  endMin: number;
  status: Status;
  priceCents: number;
  discountCents: number;
  coverKind: "SUBSCRIPTION" | "PACKAGE" | null;
  online: boolean;
  paidCents: number;
  paidMethods: string[];
  notes: string | null;
  client: { id: string; name: string; phone: string | null };
  service: { id: string; name: string; color: string };
};
export type Block = { id: string; providerId: string; date: string; startMin: number; endDate: string; endMin: number; reason: string | null };
export type ServiceOpt = { id: string; name: string; durationMin: number; priceCents: number; color: string; providerIds: string[] };

export type AgendaData = {
  timezone: string;
  companyName: string;
  bookingPath: string | null;
  today: string;
  nowMin: number;
  dates: string[];
  me: { id: string; canSeeAll: boolean; canCharge: boolean };
  providers: Provider[];
  appointments: Appointment[];
  blocks: Block[];
  services: ServiceOpt[];
};

export const STATUS_META: Record<Status, { label: string; tone: string; dot: string }> = {
  SCHEDULED: { label: "Agendado", tone: "bg-zinc-100 text-zinc-700", dot: "#a1a1aa" },
  CONFIRMED: { label: "Confirmado", tone: "bg-sky-50 text-sky-700", dot: "#0ea5e9" },
  DONE: { label: "Concluído", tone: "bg-emerald-50 text-emerald-700", dot: "#10b981" },
  NO_SHOW: { label: "Faltou", tone: "bg-amber-50 text-amber-700", dot: "#f59e0b" },
  CANCELED: { label: "Cancelado", tone: "bg-red-50 text-red-600", dot: "#ef4444" },
};

/** Bloqueio cobre que faixa de minutos naquela data? */
export function blockRange(b: Block, date: string): [number, number] | null {
  if (date < b.date || date > b.endDate) return null;
  const s = date === b.date ? b.startMin : 0;
  const e = date === b.endDate ? b.endMin : 24 * 60;
  return e > s ? [s, e >= 24 * 60 - 1 ? 24 * 60 : e] : null;
}

export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
