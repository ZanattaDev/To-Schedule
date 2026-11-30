// Tipos dos relatórios (servidor e navegador).

export type Report = {
  from: string;
  to: string;
  agenda: {
    total: number;
    done: number;
    canceled: number;
    noShow: number;
    scheduled: number;
    noShowRate: number;
    cancelRate: number;
    occupancy: number;
    bookedMinutes: number;
    capacityMinutes: number;
    // [dia da semana 0-6][hora 0-23] → % de ocupação e quantidade
    heat: { weekday: number; hour: number; occupancy: number; count: number }[];
    hours: [number, number];
    byWeekday: { weekday: number; count: number; revenueCents: number }[];
  };
  clients: {
    active: number;
    newClients: number;
    returning: number;
    returnRate: number | null;
    returnBase: number;
    avgVisits: number;
    avgIntervalDays: number | null;
    monthly: { month: string; newCount: number; returningCount: number }[];
    bySource: { source: string; clients: number; revenueCents: number }[];
    top: { id: string; name: string; visits: number; spentCents: number; lastVisit: string }[];
    audience: {
      attended: number;
      byAge: { band: string; clients: number; revenueCents: number; visits: number }[];
      byGender: { gender: string; clients: number; revenueCents: number; visits: number }[];
    };
  };
  team: {
    id: string;
    name: string;
    color: string;
    done: number;
    noShows: number;
    revenueCents: number;
    avgTicketCents: number;
    uniqueClients: number;
    occupancy: number;
    loyalty: number;
  }[];
  services: { id: string; name: string; color: string; count: number; revenueCents: number; share: number; avgPriceCents: number }[];
  months: { month: string; revenueCents: number; expensesCents: number; commissionCents: number; profitCents: number }[];
};

export const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const monthLabel = (ym: string) => `${MONTHS_SHORT[+ym.slice(5, 7) - 1]}/${ym.slice(2, 4)}`;
