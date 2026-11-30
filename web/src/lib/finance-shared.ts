// Rótulos e tipos do financeiro (servidor e navegador).

export const METHODS = [
  { id: "PIX", label: "PIX", color: "#0fa39a" },
  { id: "CASH", label: "Dinheiro", color: "#18a058" },
  { id: "DEBIT", label: "Débito", color: "#2f7fd1" },
  { id: "CREDIT", label: "Crédito", color: "#0e9f8e" },
  { id: "OTHER", label: "Outro", color: "#a1a1aa" },
] as const;
export type Method = (typeof METHODS)[number]["id"];
export const methodLabel = (id: string) => METHODS.find((m) => m.id === id)?.label ?? id;
export const methodColor = (id: string) => METHODS.find((m) => m.id === id)?.color ?? "#a1a1aa";

export const CATEGORIES = [
  { id: "ALUGUEL", label: "Aluguel", emoji: "🏠" },
  { id: "PRODUTOS", label: "Produtos e insumos", emoji: "🧴" },
  { id: "CONTAS", label: "Água, luz, internet", emoji: "💡" },
  { id: "SALARIOS", label: "Salários", emoji: "👥" },
  { id: "COMISSOES", label: "Comissões", emoji: "✂️" },
  { id: "MARKETING", label: "Marketing", emoji: "📣" },
  { id: "MANUTENCAO", label: "Manutenção", emoji: "🛠️" },
  { id: "IMPOSTOS", label: "Impostos e taxas", emoji: "🧾" },
  { id: "OUTROS", label: "Outros", emoji: "📦" },
] as const;
export type Category = (typeof CATEGORIES)[number]["id"];
export const categoryOf = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

export type Summary = {
  from: string;
  to: string;
  grossCents: number;
  feesCents: number;
  netCents: number;
  expensesCents: number;
  expensesPaidCents: number;
  profitCents: number;
  prevGrossCents: number;
  appointments: number;
  avgTicketCents: number;
  receivableCents: number;
  receivableCount: number;
  commissionDueCents: number;
  productCents: number;
  daily: { date: string; revenueCents: number; expensesCents: number }[];
  byMethod: { method: string; cents: number; count: number }[];
  byProvider: { id: string; name: string; color: string; count: number; revenueCents: number; commissionCents: number; pct: number }[];
  byService: { id: string; name: string; color: string; count: number; revenueCents: number }[];
  byCategory: { category: string; cents: number }[];
};

export const pctDelta = (now: number, prev: number) => (prev ? Math.round(((now - prev) / prev) * 100) : null);
