"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Check, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { CATEGORIES, categoryOf } from "@/lib/finance-shared";
import { formatMoney } from "@/lib/time";
import { Btn, Card, Drawer, Empty, Label, PInput, Switch, centsFromInput, moneyInput } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";
import { PeriodPicker, localToday, presetPeriod, type Period } from "@/components/panel/period";

type Expense = { id: string; description: string; category: string; amountCents: number; date: string; paid: boolean; fromPayout: boolean };
type Data = { from: string; to: string; today: string; expenses: Expense[]; dueSoon: Expense[] };

export function ExpensesTab() {
  const [period, setPeriod] = useState<Period>(() => presetPeriod("mes", localToday()));
  const [data, setData] = useState<Data | null>(null);
  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const [filter, setFilter] = useState<string | null>(null);

  const load = useCallback(() => apiGet<Data>(`/api/finance/expenses?from=${period.from}&to=${period.to}`).then(setData), [period]);
  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(() => {
    const list = data?.expenses ?? [];
    return {
      all: list.reduce((t, e) => t + e.amountCents, 0),
      paid: list.filter((e) => e.paid).reduce((t, e) => t + e.amountCents, 0),
      byCat: CATEGORIES.map((c) => ({ ...c, cents: list.filter((e) => e.category === c.id).reduce((t, e) => t + e.amountCents, 0) })).filter((c) => c.cents > 0),
    };
  }, [data]);

  async function togglePaid(e: Expense) {
    await api(`/api/finance/expenses/${e.id}`, { ...e, paid: !e.paid }, "PATCH").catch(() => {});
    load();
  }

  const list = (data?.expenses ?? []).filter((e) => !filter || e.category === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker value={period} onChange={setPeriod} />
        <Btn onClick={() => setEditing("new")}><Plus size={16} /> Nova despesa</Btn>
      </div>

      {data && data.dueSoon.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 p-5">
          <p className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-900"><AlertTriangle size={16} /> Contas a pagar (vencidas ou nos próximos 7 dias)</p>
          <ul className="space-y-2">
            {data.dueSoon.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate"><span className="mr-1.5">{categoryOf(e.category).emoji}</span>{e.description} <span className={`text-xs ${e.date < data.today ? "font-bold text-red-600" : "text-amber-700"}`}>· {e.date < data.today ? "venceu" : "vence"} {e.date.slice(8)}/{e.date.slice(5, 7)}</span></span>
                <span className="flex items-center gap-2">
                  <strong className="tabular-nums">{formatMoney(e.amountCents)}</strong>
                  <Btn size="sm" variant="secondary" onClick={() => togglePaid(e)}><Check size={13} /> Paguei</Btn>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs text-zinc-500">Despesas no período</p><p className="mt-1 text-2xl font-bold tabular-nums">{formatMoney(totals.all)}</p></Card>
        <Card className="p-4"><p className="text-xs text-zinc-500">Pagas</p><p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">{formatMoney(totals.paid)}</p></Card>
        <Card className="p-4"><p className="text-xs text-zinc-500">A pagar</p><p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{formatMoney(totals.all - totals.paid)}</p></Card>
      </div>

      {totals.byCat.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setFilter(null)} className={`h-9 rounded-full px-3 text-sm font-medium ${!filter ? "bg-[var(--brand)] text-[var(--brand-ink)]" : "bg-white text-zinc-600 ring-1 ring-zinc-200"}`}>Todas</button>
          {totals.byCat.map((c) => (
            <button key={c.id} onClick={() => setFilter(filter === c.id ? null : c.id)} className={`h-9 rounded-full px-3 text-sm font-medium transition ${filter === c.id ? "bg-[var(--brand)] text-[var(--brand-ink)]" : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:ring-zinc-300"}`}>
              {c.emoji} {c.label} <span className="opacity-60">{formatMoney(c.cents)}</span>
            </button>
          ))}
        </div>
      )}

      {!data ? <div className="h-48 animate-pulse rounded-2xl bg-white" /> : list.length === 0 ? (
        <Empty icon={<Receipt size={24} />} title="Nenhuma despesa no período" text="Lance aluguel, produtos, contas e salários para ver o lucro de verdade." action={<Btn onClick={() => setEditing("new")}><Plus size={16} /> Nova despesa</Btn>} />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            <AnimatePresence initial={false}>
              {list.map((e) => {
                const cat = categoryOf(e.category);
                return (
                  <motion.li key={e.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 20 }} className="group flex items-center gap-3 px-5 py-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-zinc-100 text-lg">{cat.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-zinc-900">{e.description}</p>
                      <p className="text-xs text-zinc-500">{cat.label} · {e.date.slice(8)}/{e.date.slice(5, 7)}{e.fromPayout && " · gerada pelo pagamento de comissão"}</p>
                    </div>
                    <button onClick={() => togglePaid(e)} className={`h-7 rounded-full px-2.5 text-[11px] font-bold transition ${e.paid ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100"}`} title={e.paid ? "Marcar como não paga" : "Marcar como paga"}>
                      {e.paid ? "Paga" : "A pagar"}
                    </button>
                    <span className="w-24 text-right text-sm font-bold text-zinc-900 tabular-nums">{formatMoney(e.amountCents)}</span>
                    <button onClick={() => setEditing(e)} aria-label="Editar" className="grid size-8 place-items-center rounded-lg text-zinc-300 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-900 max-md:opacity-100"><Pencil size={14} /></button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </Card>
      )}

      <ExpenseDrawer key={editing === "new" ? "new" : (editing?.id ?? "x")} expense={editing} today={data?.today ?? localToday()} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
    </div>
  );
}

function ExpenseDrawer({ expense, today, onClose, onSaved }: { expense: Expense | "new" | null; today: string; onClose: () => void; onSaved: () => void }) {
  const init = expense && expense !== "new" ? expense : null;
  const [description, setDescription] = useState(init?.description ?? "");
  const [category, setCategory] = useState(init?.category ?? "PRODUTOS");
  const [amount, setAmount] = useState(moneyInput(init?.amountCents ?? 0));
  const [date, setDate] = useState(init?.date ?? today);
  const [paid, setPaid] = useState(init?.paid ?? true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function save() {
    setError("");
    setLoading(true);
    const body = { description, category, amountCents: centsFromInput(amount), date, paid };
    try {
      if (init) await api(`/api/finance/expenses/${init.id}`, body, "PATCH");
      else await api("/api/finance/expenses", body);
      onSaved();
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setLoading(false);
    }
  }
  async function remove() {
    if (!init) return;
    await api(`/api/finance/expenses/${init.id}`, undefined, "DELETE").catch(() => {});
    onSaved();
  }

  return (
    <Drawer open={expense !== null} onClose={onClose} title={init ? "Editar despesa" : "Nova despesa"}>
      <div className="space-y-5">
        {error && <TsAlert tone="danger">{error}</TsAlert>}
        <div>
          <Label>Categoria</Label>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map((c) => (
              <button key={c.id} onClick={() => setCategory(c.id)} className={`flex h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-center text-[11px] leading-tight font-semibold transition ${category === c.id ? "border-[var(--brand)] bg-[var(--brand)]/5 text-[var(--brand)] ring-4 ring-[var(--brand)]/10" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}>
                <span className="text-lg">{c.emoji}</span>{c.label}
              </button>
            ))}
          </div>
        </div>
        <label className="block"><Label>Descrição</Label><PInput value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} placeholder="Ex.: Lâminas e pomadas (fornecedor X)" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <Label>Valor</Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-zinc-400">R$</span>
              <PInput value={amount} inputMode="numeric" disabled={init?.fromPayout} onChange={(e) => setAmount(moneyInput(centsFromInput(e.target.value)))} className="pl-10 font-bold tabular-nums" />
            </div>
          </label>
          <label className="block"><Label>{paid ? "Data" : "Vencimento"}</Label><PInput type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        </div>
        <label className="flex items-center justify-between rounded-xl border border-zinc-200 p-3 text-sm">
          <span className="font-semibold text-zinc-900">Já está paga</span>
          <Switch checked={paid} onChange={setPaid} />
        </label>
        <div className="flex gap-2">
          <Btn className="flex-1" loading={loading} onClick={save} disabled={!description.trim() || !centsFromInput(amount)}>Salvar</Btn>
          {init && <Btn variant="danger" onClick={remove}><Trash2 size={15} /></Btn>}
        </div>
        {init?.fromPayout && <p className="text-xs text-zinc-500">Apagar esta despesa desfaz o pagamento da comissão.</p>}
      </div>
    </Drawer>
  );
}
