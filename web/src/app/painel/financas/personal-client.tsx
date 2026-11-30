"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SpaceCard } from "./space-card";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownCircle, ArrowUpCircle, Check, ChevronLeft, ChevronRight, Clock, Lock, Pencil, PiggyBank, Plus, Repeat, Sparkles, Target, Trash2, Wallet } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { EXPENSE_CATS, INCOME_CATS, catOf, type PersonalData, type PGoal, type PTx } from "@/lib/personal-shared";
import { MONTHS_SHORT } from "@/lib/reports-shared";
import { WEEKDAYS_SHORT, formatMoney, weekdayOf } from "@/lib/time";
import { Btn, Card, ColorPicker, Drawer, Label, PInput, Switch, centsFromInput, moneyInput, PageHeader } from "@/components/panel/kit";
import { Counter, Donut } from "@/components/panel/charts";
import { TsAlert } from "@/components/auth/fields";

const MONTHS_LONG = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const shift = (ym: string, n: number) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
const localMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()).slice(0, 7);

export function PersonalClient({ firstName, sharedWith, hasCompany }: { firstName: string; sharedWith: string[]; hasCompany: boolean }) {
  const [month, setMonth] = useState(localMonth);
  const [data, setData] = useState<PersonalData | null>(null);
  const [tx, setTx] = useState<{ type: "INCOME" | "EXPENSE"; edit?: PTx } | null>(null);
  const [budgetCat, setBudgetCat] = useState<string | null>(null);
  const [goal, setGoal] = useState<PGoal | "new" | null>(null);
  const [toast, setToast] = useState("");
  const [dir, setDir] = useState(0);

  const load = useCallback(() => apiGet<PersonalData>(`/api/me/finance?month=${month}`).then(setData), [month]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const done = (msg: string) => {
    setTx(null);
    setBudgetCat(null);
    setGoal(null);
    setToast(msg);
    load();
  };

  const groups = useMemo(() => {
    const m = new Map<string, PTx[]>();
    for (const t of data?.transactions ?? []) m.set(t.date, [...(m.get(t.date) ?? []), t]);
    return [...m.entries()];
  }, [data]);

  async function togglePaid(t: PTx) {
    await api(`/api/me/finance/transactions/${t.id}`, { ...t, paid: !t.paid }, "PATCH").catch(() => {});
    load();
  }

  const t = data?.totals;
  const spentPct = t && t.incomeCents ? Math.round((t.expenseCents / t.incomeCents) * 100) : null;

  return (
    <div className="max-w-6xl space-y-5">
      {/* Cabeçalho */}
      <PageHeader
        icon={<PiggyBank />}
        eyebrow={<span className="inline-flex items-center gap-1.5"><Lock size={11} /> {sharedWith.length ? `Compartilhada com ${sharedWith.join(", ")}` : "Só você vê"}</span>}
        title="Minhas finanças"
        subtitle={`Seu dinheiro, ${firstName}.${hasCompany ? " Separado do caixa da empresa." : " Tudo que entra e sai, num lugar só."}`}
        action={
          <>
            <Btn variant="secondary" onClick={() => setTx({ type: "INCOME" })} className="!border-emerald-200 !text-emerald-700 hover:!bg-emerald-50"><ArrowUpCircle size={16} /> Entrada</Btn>
            <Btn onClick={() => setTx({ type: "EXPENSE" })} className="!bg-none !bg-rose-500 !text-white !shadow-[0_10px_24px_-12px_#f43f5e]"><ArrowDownCircle size={16} /> Gasto</Btn>
          </>
        }
      />

      {/* Mês */}
      <div className="flex items-center gap-2">
        <button onClick={() => { setDir(-1); setMonth((m) => shift(m, -1)); }} aria-label="Mês anterior" className="grid size-9 place-items-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50"><ChevronLeft size={17} /></button>
        <div className="min-w-44 overflow-hidden text-center">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.p key={month} initial={{ opacity: 0, x: dir * 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -20 }} className="text-lg font-bold text-zinc-900">
              {MONTHS_LONG[+month.slice(5) - 1]} {month.slice(0, 4)}
            </motion.p>
          </AnimatePresence>
        </div>
        <button onClick={() => { setDir(1); setMonth((m) => shift(m, 1)); }} aria-label="Próximo mês" className="grid size-9 place-items-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50"><ChevronRight size={17} /></button>
        {month !== localMonth() && <button onClick={() => { setDir(0); setMonth(localMonth()); }} className="text-sm font-semibold text-[var(--brand)] hover:underline">Este mês</button>}
      </div>

      {!data || !t ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : (
        <>
          {/* Comissão para lançar */}
          <AnimatePresence>
            {data.commissions.filter((c) => !c.added).map((c) => (
              <motion.div key={c.source} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 p-4 ring-1 ring-emerald-200">
                <Sparkles size={20} className="text-emerald-600" />
                <p className="flex-1 text-sm text-emerald-900">Sua comissão na <strong>{c.companyName}</strong> neste mês está em <strong>{formatMoney(c.amountCents)}</strong> ({c.count} atendimentos).</p>
                <Btn size="sm" onClick={async () => { await api("/api/me/finance/commission", { source: c.source }).catch(() => {}); done("Comissão lançada como entrada"); }} className="!bg-none !bg-emerald-600 !text-white">Lançar como entrada</Btn>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Resumo */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.2fr_1fr_1fr]">
            <Card className="relative overflow-hidden p-6">
              <div className={`pointer-events-none absolute -top-20 -right-16 size-56 rounded-full blur-2xl ${t.balanceCents >= 0 ? "bg-emerald-300/30" : "bg-rose-300/30"}`} />
              <p className="relative text-sm font-medium text-zinc-500">Sobrou no mês</p>
              <Counter cents={t.balanceCents} className={`relative mt-1 block text-4xl font-bold tracking-tight ${t.balanceCents >= 0 ? "text-emerald-600" : "text-rose-600"}`} />
              {spentPct !== null && (
                <div className="relative mt-4">
                  <div className="mb-1 flex justify-between text-xs"><span className="text-zinc-500">Gastou {spentPct}% do que ganhou</span>{spentPct > 100 && <span className="font-bold text-rose-600">no vermelho</span>}</div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-zinc-100">
                    <motion.div className={`h-full rounded-full ${spentPct > 100 ? "bg-rose-500" : spentPct > 80 ? "bg-amber-500" : "bg-emerald-500"}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, spentPct)}%` }} transition={{ duration: 0.9 }} />
                  </div>
                </div>
              )}
              <p className="relative mt-4 flex items-center gap-1.5 text-xs text-zinc-500"><Wallet size={13} /> Saldo livre acumulado: <strong className="text-zinc-800">{formatMoney(t.accumulatedCents)}</strong></p>
            </Card>
            <Summary icon={ArrowUpCircle} tone="text-emerald-600 bg-emerald-50" label="Entrou" value={t.incomeCents} pending={t.pendingIncomeCents} pendingLabel="a receber" />
            <Summary icon={ArrowDownCircle} tone="text-rose-600 bg-rose-50" label="Saiu" value={t.expenseCents} pending={t.pendingExpenseCents} pendingLabel="a pagar" />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
            {/* Lançamentos */}
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
                <h2 className="font-semibold text-zinc-900">Lançamentos</h2>
                <span className="text-xs text-zinc-500">{data.transactions.length} no mês</span>
              </div>
              {groups.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <PiggyBank className="mx-auto mb-3 size-12 text-zinc-300" />
                  <p className="font-semibold text-zinc-800">Nada lançado neste mês</p>
                  <p className="mt-1 text-sm text-zinc-500">Comece pelo que você ganha e pelas contas fixas (aluguel, internet…).</p>
                </div>
              ) : (
                <div className="max-h-[560px] overflow-y-auto">
                  {groups.map(([date, list]) => (
                    <div key={date}>
                      <p className="sticky top-0 z-[1] bg-zinc-50/95 px-5 py-1.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase backdrop-blur">
                        {WEEKDAYS_SHORT[weekdayOf(date)]}, {date.slice(8)} {MONTHS_SHORT[+date.slice(5, 7) - 1]}
                        {date === data.today && " · hoje"}
                      </p>
                      <ul>
                        {list.map((x, i) => {
                          const c = catOf(x.category);
                          const income = x.type === "INCOME";
                          return (
                            <motion.li key={x.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.02, 0.2) }} className={`group flex items-center gap-3 px-5 py-2.5 ${x.paid ? "" : "bg-amber-50/50"}`}>
                              <span className="grid size-10 shrink-0 place-items-center rounded-xl text-lg" style={{ backgroundColor: `${c.color}1a` }}>{c.emoji}</span>
                              <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-zinc-900">{x.description}{x.groupId && <Repeat size={11} className="shrink-0 text-zinc-400" aria-label="repete todo mês" />}{x.by && <span className="shrink-0 rounded-full bg-zinc-100 px-1.5 text-[10px] font-medium text-zinc-500">{x.by}</span>}</p>
                                <p className="text-xs text-zinc-500">{c.label}{!x.paid && <span className="font-semibold text-amber-700"> · {income ? "a receber" : "a pagar"}</span>}</p>
                              </div>
                              <button onClick={() => togglePaid(x)} title={x.paid ? "Marcar como pendente" : income ? "Marcar como recebido" : "Marcar como pago"} className={`grid size-7 shrink-0 place-items-center rounded-full transition ${x.paid ? "bg-emerald-100 text-emerald-600" : "border border-dashed border-amber-400 text-amber-500 hover:bg-amber-100"}`}>
                                {x.paid ? <Check size={14} strokeWidth={3} /> : <Clock size={13} />}
                              </button>
                              <span className={`w-24 shrink-0 text-right text-sm font-bold tabular-nums ${income ? "text-emerald-600" : "text-zinc-900"}`}>{income ? "+" : "−"}{formatMoney(x.amountCents)}</span>
                              <button onClick={() => setTx({ type: x.type, edit: x })} aria-label="Editar" className="grid size-7 shrink-0 place-items-center rounded-lg text-zinc-300 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-800 max-md:opacity-100"><Pencil size={13} /></button>
                            </motion.li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <div className="space-y-5">
              {/* Para onde foi */}
              <Card className="p-5">
                <h2 className="mb-4 font-semibold text-zinc-900">Para onde foi seu dinheiro</h2>
                {data.byCategory.length === 0 ? <p className="py-6 text-center text-sm text-zinc-400">Sem gastos lançados.</p> : (
                  <Donut items={data.byCategory.slice(0, 6).map((b) => ({ label: `${catOf(b.category).emoji} ${catOf(b.category).label}`, cents: b.cents, color: catOf(b.category).color, count: data.transactions.filter((x) => x.category === b.category).length }))} />
                )}
              </Card>

              {/* Limites */}
              <Card className="p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold text-zinc-900">Limites do mês</h2>
                  <button onClick={() => setBudgetCat("")} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline"><Plus size={12} /> Limite</button>
                </div>
                {data.budgets.length === 0 ? (
                  <p className="text-sm text-zinc-500">Defina quanto quer gastar no máximo em cada coisa (ex.: R$ 400 em lazer). Avisamos quando estiver perto.</p>
                ) : (
                  <ul className="space-y-3.5">
                    {data.budgets.map((b) => {
                      const c = catOf(b.category);
                      const pct = Math.round((b.spentCents / b.limitCents) * 100);
                      return (
                        <li key={b.category}>
                          <button onClick={() => setBudgetCat(b.category)} className="block w-full text-left">
                            <div className="mb-1 flex items-center justify-between text-sm">
                              <span className="font-medium text-zinc-800">{c.emoji} {c.label}</span>
                              <span className={`text-xs font-semibold tabular-nums ${pct > 100 ? "text-rose-600" : pct >= 80 ? "text-amber-600" : "text-zinc-500"}`}>{formatMoney(b.spentCents)} de {formatMoney(b.limitCents)}</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                              <motion.div className={`h-full rounded-full ${pct > 100 ? "bg-rose-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500"}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, pct)}%` }} transition={{ duration: 0.8 }} />
                            </div>
                            {pct > 100 && <p className="mt-1 text-xs font-semibold text-rose-600">Passou {formatMoney(b.spentCents - b.limitCents)} do limite</p>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </div>
          </div>

          {/* Metas */}
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold text-zinc-900"><Target size={17} className="text-[var(--brand)]" /> Metas e caixinhas</h2>
              <Btn size="sm" variant="secondary" onClick={() => setGoal("new")}><Plus size={13} /> Nova meta</Btn>
            </div>
            {data.goals.length === 0 ? (
              <p className="text-sm text-zinc-500">Guarde para um objetivo: reserva de emergência, curso, máquina nova, viagem… O valor guardado sai do seu saldo livre.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.goals.map((g) => <GoalCard key={g.id} g={g} onOpen={() => setGoal(g)} />)}
              </div>
            )}
          </Card>

          {/* 6 meses */}
          <Card className="p-5">
            <h2 className="mb-4 font-semibold text-zinc-900">Últimos 6 meses</h2>
            <MonthsChart series={data.series} />
          </Card>
        </>
      )}

      <SpaceCard onChanged={() => window.location.reload()} />

      <TxDrawer state={tx} today={data?.today ?? ""} onClose={() => setTx(null)} onDone={done} />
      <BudgetDrawer category={budgetCat} current={data?.budgets ?? []} onClose={() => setBudgetCat(null)} onDone={done} />
      <GoalDrawer goal={goal} onClose={() => setGoal(null)} onDone={done} />

      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-2xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white shadow-2xl" role="status">
            ✓ {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Summary({ icon: Icon, tone, label, value, pending, pendingLabel }: { icon: typeof Wallet; tone: string; label: string; value: number; pending: number; pendingLabel: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-sm font-medium text-zinc-500"><span className={`grid size-8 place-items-center rounded-xl ${tone}`}><Icon size={17} /></span> {label}</div>
      <Counter cents={value} className="mt-3 block text-2xl font-bold tracking-tight text-zinc-900" />
      {pending > 0 && <p className="mt-1 text-xs font-semibold text-amber-600">+ {formatMoney(pending)} {pendingLabel}</p>}
    </Card>
  );
}

function GoalCard({ g, onOpen }: { g: PGoal; onOpen: () => void }) {
  const pct = Math.min(100, Math.round((g.savedCents / g.targetCents) * 100));
  const reached = g.savedCents >= g.targetCents;
  return (
    <button onClick={onOpen} className="relative overflow-hidden rounded-2xl border border-zinc-200 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg">
      <motion.div className="absolute inset-x-0 bottom-0 opacity-15" style={{ backgroundColor: g.color }} initial={{ height: 0 }} animate={{ height: `${pct}%` }} transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }} />
      <div className="relative flex items-start justify-between">
        <span className="text-2xl">{g.emoji}</span>
        {reached ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">Conseguiu! 🎉</span> : <span className="text-xs font-bold tabular-nums" style={{ color: g.color }}>{pct}%</span>}
      </div>
      <p className="relative mt-2 font-semibold text-zinc-900">{g.name}</p>
      <p className="relative text-sm text-zinc-600"><strong className="tabular-nums">{formatMoney(g.savedCents)}</strong> de {formatMoney(g.targetCents)}</p>
      {g.deadline && <p className="relative mt-0.5 text-xs text-zinc-400">até {g.deadline.slice(8)}/{g.deadline.slice(5, 7)}/{g.deadline.slice(0, 4)}</p>}
    </button>
  );
}

function MonthsChart({ series }: { series: PersonalData["series"] }) {
  const max = Math.max(1, ...series.flatMap((s) => [s.incomeCents, s.expenseCents]));
  return (
    <div>
      <div className="flex h-44 items-end gap-3">
        {series.map((s, i) => (
          <div key={s.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`Entrou ${formatMoney(s.incomeCents)} · Saiu ${formatMoney(s.expenseCents)}`}>
            <div className="flex w-full flex-1 items-end justify-center gap-1">
              <motion.div className="w-1/3 max-w-6 rounded-t-md bg-emerald-400" initial={{ height: 0 }} animate={{ height: `${(s.incomeCents / max) * 100}%` }} transition={{ delay: i * 0.06, duration: 0.6 }} />
              <motion.div className="w-1/3 max-w-6 rounded-t-md bg-rose-400" initial={{ height: 0 }} animate={{ height: `${(s.expenseCents / max) * 100}%` }} transition={{ delay: 0.1 + i * 0.06, duration: 0.6 }} />
            </div>
            <span className="text-[11px] text-zinc-500">{MONTHS_SHORT[+s.month.slice(5) - 1]}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-zinc-500">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-emerald-400" /> Entrou</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-rose-400" /> Saiu</span>
      </div>
    </div>
  );
}

function useRun(onDone: (m: string) => void) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function run(fn: () => Promise<string>) {
    setError("");
    setLoading(true);
    try {
      onDone(await fn());
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setLoading(false);
    }
  }
  return { loading, error, run };
}

function MoneyBig({ value, onChange, tone }: { value: string; onChange: (v: string) => void; tone: string }) {
  return (
    <div className={`rounded-2xl p-5 text-center ${tone}`}>
      <div className="flex items-baseline justify-center gap-1">
        <span className="text-xl font-semibold opacity-60">R$</span>
        <input value={value} inputMode="numeric" autoFocus onChange={(e) => onChange(moneyInput(centsFromInput(e.target.value)))} placeholder="0,00" className="w-48 bg-transparent text-center text-4xl font-bold tabular-nums outline-none placeholder:opacity-30" aria-label="Valor" />
      </div>
    </div>
  );
}

function TxDrawer({ state, today, onClose, onDone }: { state: { type: "INCOME" | "EXPENSE"; edit?: PTx } | null; today: string; onClose: () => void; onDone: (m: string) => void }) {
  return (
    <Drawer open={state !== null} onClose={onClose} title={state?.edit ? "Editar lançamento" : state?.type === "INCOME" ? "Nova entrada" : "Novo gasto"}>
      {state && <TxForm key={state.edit?.id ?? state.type} state={state} today={today} onDone={onDone} />}
    </Drawer>
  );
}

function TxForm({ state, today, onDone }: { state: { type: "INCOME" | "EXPENSE"; edit?: PTx }; today: string; onDone: (m: string) => void }) {
  const e = state.edit;
  const income = state.type === "INCOME";
  const cats = income ? INCOME_CATS : EXPENSE_CATS;
  const [amount, setAmount] = useState(e ? moneyInput(e.amountCents) : "");
  const [description, setDescription] = useState(e?.description ?? "");
  const [category, setCategory] = useState<string>(e?.category ?? cats[0].id);
  const [date, setDate] = useState(e?.date ?? today);
  const [paid, setPaid] = useState(e?.paid ?? true);
  const [repeat, setRepeat] = useState(false);
  const [months, setMonths] = useState(12);
  const { loading, error, run } = useRun(onDone);

  const body = { type: state.type, amountCents: centsFromInput(amount), description: description || catOf(category).label, category, date, paid, ...(repeat && !e ? { repeatMonths: months } : {}) };

  return (
    <div className="space-y-5">
      <MoneyBig value={amount} onChange={setAmount} tone={income ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"} />
      <div>
        <Label>Categoria</Label>
        <div className="grid grid-cols-3 gap-2">
          {cats.map((c) => (
            <button key={c.id} type="button" onClick={() => setCategory(c.id)} className={`flex h-16 flex-col items-center justify-center gap-0.5 rounded-xl border text-[11px] font-semibold transition ${category === c.id ? "border-transparent text-white shadow-md" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`} style={category === c.id ? { backgroundColor: c.color } : undefined}>
              <span className="text-lg">{c.emoji}</span>{c.label}
            </button>
          ))}
        </div>
      </div>
      <label className="block"><Label hint="opcional">Descrição</Label><PInput value={description} onChange={(x) => setDescription(x.target.value)} maxLength={80} placeholder={income ? "Ex.: comissão da semana" : "Ex.: aluguel, mercado, gasolina"} /></label>
      <label className="block"><Label>Data</Label><PInput type="date" value={date} onChange={(x) => x.target.value && setDate(x.target.value)} /></label>
      <label className="flex items-center justify-between rounded-xl border border-zinc-200 p-3 text-sm">
        <span className="font-semibold text-zinc-900">{income ? "Já recebi" : "Já paguei"}</span>
        <Switch checked={paid} onChange={setPaid} />
      </label>
      {!e && (
        <div className="rounded-xl border border-zinc-200 p-3">
          <label className="flex items-center justify-between text-sm">
            <span><span className="flex items-center gap-1.5 font-semibold text-zinc-900"><Repeat size={14} /> Repetir todo mês</span><span className="block text-xs text-zinc-500">Para {income ? "salário fixo" : "aluguel, internet, academia…"}</span></span>
            <Switch checked={repeat} onChange={setRepeat} />
          </label>
          {repeat && (
            <div className="mt-3 flex items-center gap-2 text-sm text-zinc-600">
              por
              <select value={months} onChange={(x) => setMonths(Number(x.target.value))} className="h-9 rounded-lg border border-zinc-200 px-2">
                {[3, 6, 12, 24].map((n) => <option key={n} value={n}>{n} meses</option>)}
              </select>
              <span className="text-xs text-zinc-400">(os próximos entram como previstos)</span>
            </div>
          )}
        </div>
      )}
      {error && <TsAlert tone="danger">{error}</TsAlert>}
      <div className="flex gap-2">
        <Btn className={`flex-1 !bg-none ${income ? "!bg-emerald-600" : "!bg-rose-500"} !text-white`} loading={loading} disabled={!centsFromInput(amount)} onClick={() => run(async () => {
          if (e) await api(`/api/me/finance/transactions/${e.id}`, body, "PATCH");
          else await api("/api/me/finance/transactions", body);
          return e ? "Lançamento atualizado" : income ? "Entrada lançada" : "Gasto lançado";
        })}>
          <Check size={16} /> Salvar
        </Btn>
        {e && (
          <Btn variant="danger" onClick={() => run(async () => { await api(`/api/me/finance/transactions/${e.id}`, undefined, "DELETE"); return "Lançamento apagado"; })}><Trash2 size={15} /></Btn>
        )}
      </div>
      {e?.groupId && (
        <button onClick={() => run(async () => { const r = await api<{ deleted: number }>(`/api/me/finance/transactions/${e.id}?serie=1`, undefined, "DELETE"); return `${r.deleted} lançamentos apagados`; })} className="w-full text-center text-xs font-semibold text-rose-600 hover:underline">
          Apagar este e os próximos meses da repetição
        </button>
      )}
    </div>
  );
}

function BudgetDrawer({ category, current, onClose, onDone }: { category: string | null; current: PersonalData["budgets"]; onClose: () => void; onDone: (m: string) => void }) {
  const [cat, setCat] = useState("LAZER");
  const [value, setValue] = useState("");
  const { loading, error, run } = useRun(onDone);
  useEffect(() => {
    if (category === null) return;
    const c = category || "LAZER";
    setCat(c);
    setValue(moneyInput(current.find((b) => b.category === c)?.limitCents ?? 0));
  }, [category, current]);
  return (
    <Drawer open={category !== null} onClose={onClose} title="Limite de gasto" subtitle="Quanto você quer gastar no máximo por mês nessa categoria.">
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-2">
          {EXPENSE_CATS.map((c) => (
            <button key={c.id} type="button" onClick={() => { setCat(c.id); setValue(moneyInput(current.find((b) => b.category === c.id)?.limitCents ?? 0)); }} className={`flex h-14 flex-col items-center justify-center rounded-xl border text-[11px] font-semibold ${cat === c.id ? "border-transparent text-white" : "border-zinc-200 text-zinc-600"}`} style={cat === c.id ? { backgroundColor: c.color } : undefined}>
              <span>{c.emoji}</span>{c.label}
            </button>
          ))}
        </div>
        <MoneyBig value={value} onChange={setValue} tone="bg-zinc-50 text-zinc-900" />
        {error && <TsAlert tone="danger">{error}</TsAlert>}
        <div className="flex gap-2">
          <Btn className="flex-1" loading={loading} onClick={() => run(async () => { await api("/api/me/finance/budgets", { category: cat, limitCents: centsFromInput(value) }, "PUT"); return centsFromInput(value) ? "Limite salvo" : "Limite removido"; })}>Salvar limite</Btn>
          {current.some((b) => b.category === cat) && <Btn variant="danger" onClick={() => run(async () => { await api("/api/me/finance/budgets", { category: cat, limitCents: 0 }, "PUT"); return "Limite removido"; })}><Trash2 size={15} /></Btn>}
        </div>
      </div>
    </Drawer>
  );
}

const GOAL_EMOJIS = ["🎯", "🛟", "✈️", "🏍️", "🏠", "🎓", "💈", "💍", "🚗", "📱"];

function GoalDrawer({ goal, onClose, onDone }: { goal: PGoal | "new" | null; onClose: () => void; onDone: (m: string) => void }) {
  const existing = goal && goal !== "new" ? goal : null;
  return (
    <Drawer open={goal !== null} onClose={onClose} title={existing ? `${existing.emoji} ${existing.name}` : "Nova meta"} subtitle={existing ? `${formatMoney(existing.savedCents)} de ${formatMoney(existing.targetCents)}` : "Junte dinheiro para um objetivo."}>
      {goal === "new" && <NewGoal onDone={onDone} />}
      {existing && <MoveGoal key={existing.id} g={existing} onDone={onDone} />}
    </Drawer>
  );
}

function NewGoal({ onDone }: { onDone: (m: string) => void }) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🛟");
  const [color, setColor] = useState("#18a058");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");
  const { loading, error, run } = useRun(onDone);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {GOAL_EMOJIS.map((e) => <button key={e} type="button" onClick={() => setEmoji(e)} className={`grid size-11 place-items-center rounded-xl text-xl transition ${emoji === e ? "bg-zinc-900 shadow-md" : "bg-zinc-100 hover:bg-zinc-200"}`}>{e}</button>)}
      </div>
      <label className="block"><Label>Nome</Label><PInput value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Ex.: Reserva de emergência" autoFocus /></label>
      <label className="block"><Label>Quanto quer juntar</Label><PInput value={target} inputMode="numeric" onChange={(e) => setTarget(moneyInput(centsFromInput(e.target.value)))} placeholder="0,00" className="font-bold tabular-nums" /></label>
      <label className="block"><Label hint="opcional">Até quando</Label><PInput type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></label>
      <div><Label>Cor</Label><ColorPicker value={color} onChange={setColor} /></div>
      {error && <TsAlert tone="danger">{error}</TsAlert>}
      <Btn className="w-full" loading={loading} disabled={name.trim().length < 2 || centsFromInput(target) < 100} onClick={() => run(async () => { await api("/api/me/finance/goals", { name, emoji, color, targetCents: centsFromInput(target), deadline: deadline || null }); return "Meta criada"; })}><Target size={16} /> Criar meta</Btn>
    </div>
  );
}

function MoveGoal({ g, onDone }: { g: PGoal; onDone: (m: string) => void }) {
  const [value, setValue] = useState("");
  const { loading, error, run } = useRun(onDone);
  const pct = Math.min(100, Math.round((g.savedCents / g.targetCents) * 100));
  const move = (sign: 1 | -1) => run(async () => {
    const r = await api<{ reached: boolean }>(`/api/me/finance/goals/${g.id}`, { depositCents: sign * centsFromInput(value) }, "PATCH");
    return sign > 0 ? (r.reached ? `Meta "${g.name}" alcançada! 🎉` : "Dinheiro guardado") : "Valor resgatado";
  });
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1.5 flex justify-between text-sm"><span className="text-zinc-500">Progresso</span><span className="font-bold" style={{ color: g.color }}>{pct}%</span></div>
        <div className="h-4 overflow-hidden rounded-full bg-zinc-100"><motion.div className="h-full rounded-full" style={{ backgroundColor: g.color }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9 }} /></div>
        {g.savedCents < g.targetCents && <p className="mt-1.5 text-xs text-zinc-500">Faltam {formatMoney(g.targetCents - g.savedCents)}</p>}
      </div>
      <MoneyBig value={value} onChange={setValue} tone="bg-zinc-50 text-zinc-900" />
      {error && <TsAlert tone="danger">{error}</TsAlert>}
      <div className="grid grid-cols-2 gap-2">
        <Btn loading={loading} disabled={!centsFromInput(value)} onClick={() => move(1)} className="!bg-none !bg-emerald-600 !text-white"><PiggyBank size={16} /> Guardar</Btn>
        <Btn variant="secondary" loading={loading} disabled={!centsFromInput(value)} onClick={() => move(-1)}>Resgatar</Btn>
      </div>
      <button onClick={() => run(async () => { await api(`/api/me/finance/goals/${g.id}`, undefined, "DELETE"); return "Meta apagada"; })} className="w-full text-center text-xs font-semibold text-rose-600 hover:underline">Apagar meta</button>
    </div>
  );
}
