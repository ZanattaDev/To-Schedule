// Categorias e tipos de "Minhas finanças" (servidor e navegador).

export const EXPENSE_CATS = [
  { id: "MORADIA", label: "Moradia", emoji: "🏠", color: "#6366f1" },
  { id: "ALIMENTACAO", label: "Alimentação", emoji: "🍽️", color: "#f97316" },
  { id: "MERCADO", label: "Mercado", emoji: "🛒", color: "#eab308" },
  { id: "TRANSPORTE", label: "Transporte", emoji: "🚗", color: "#0ea5e9" },
  { id: "CONTAS", label: "Contas", emoji: "💡", color: "#14b8a6" },
  { id: "SAUDE", label: "Saúde", emoji: "💊", color: "#ef4444" },
  { id: "LAZER", label: "Lazer", emoji: "🎉", color: "#d946ef" },
  { id: "EDUCACAO", label: "Educação", emoji: "📚", color: "#38bdf8" },
  { id: "COMPRAS", label: "Compras", emoji: "🛍️", color: "#ec4899" },
  { id: "ASSINATURAS", label: "Assinaturas", emoji: "📺", color: "#64748b" },
  { id: "CARTAO", label: "Cartão / dívidas", emoji: "💳", color: "#be123c" },
  { id: "OUTROS_G", label: "Outros", emoji: "📦", color: "#a1a1aa" },
] as const;

export const INCOME_CATS = [
  { id: "COMISSAO", label: "Comissão", emoji: "✂️", color: "#18a058" },
  { id: "SALARIO", label: "Salário", emoji: "💼", color: "#16a34a" },
  { id: "GORJETA", label: "Gorjetas", emoji: "🤝", color: "#22c55e" },
  { id: "EXTRA", label: "Bico / extra", emoji: "⚡", color: "#10b981" },
  { id: "INVEST", label: "Rendimentos", emoji: "📈", color: "#059669" },
  { id: "OUTROS_R", label: "Outros", emoji: "💰", color: "#4ade80" },
] as const;

export const ALL_CATS = [...EXPENSE_CATS, ...INCOME_CATS];
export const catOf = (id: string) => ALL_CATS.find((c) => c.id === id) ?? EXPENSE_CATS[EXPENSE_CATS.length - 1];

export type PTx = { id: string; type: "INCOME" | "EXPENSE"; amountCents: number; description: string; category: string; date: string; paid: boolean; groupId: string | null; source: string | null; by: string | null; mine: boolean };
export type PGoal = { id: string; name: string; emoji: string; color: string; targetCents: number; savedCents: number; deadline: string | null };

export type PersonalData = {
  month: string;
  today: string;
  transactions: PTx[];
  totals: { incomeCents: number; expenseCents: number; pendingExpenseCents: number; pendingIncomeCents: number; balanceCents: number; accumulatedCents: number };
  byCategory: { category: string; cents: number }[];
  budgets: { category: string; limitCents: number; spentCents: number }[];
  series: { month: string; incomeCents: number; expenseCents: number }[];
  goals: PGoal[];
  commissions: { companyId: string; companyName: string; amountCents: number; count: number; source: string; added: boolean }[];
};
