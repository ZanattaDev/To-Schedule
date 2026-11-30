"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Lock, LockOpen, Plus, ShoppingBag, Undo2, Wallet } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { METHODS, methodColor, methodLabel, type Method } from "@/lib/finance-shared";
import { addDays, formatDateLong, formatMoney, minutesToHHMM } from "@/lib/time";
import { Btn, Card, Drawer, Label, PInput, centsFromInput, moneyInput } from "@/components/panel/kit";
import { ChargePanel } from "@/components/panel/charge-panel";
import { TsAlert } from "@/components/auth/fields";

type CashData = {
  date: string;
  today: string;
  canVoid: boolean;
  session: { id: string; openedAt: string; openingCents: number; cashInCents: number; expectedCents: number } | null;
  lastClosed: { closedAt: string; expectedCents: number | null; countedCents: number | null } | null;
  totalCents: number;
  feesCents: number;
  byMethod: Record<string, number>;
  payments: { id: string; kind: string; method: string; amountCents: number; feeCents: number; time: number; description: string | null; provider: string | null; receivedBy: string | null; voided: boolean; voidReason: string | null }[];
  receivables: { id: string; date: string; startMin: number; client: string; service: string; priceCents: number; discountCents: number; dueCents: number; paidCents: number }[];
  receivableTotalCents: number;
};

export function CashTab() {
  const [date, setDate] = useState<string | null>(null);
  const [data, setData] = useState<CashData | null>(null);
  const [toast, setToast] = useState("");
  const [drawer, setDrawer] = useState<null | "open" | "close" | "sale" | { charge: CashData["receivables"][number] } | { void: CashData["payments"][number] }>(null);

  const load = useCallback(() => apiGet<CashData>(`/api/finance/cash${date ? `?date=${date}` : ""}`).then(setData), [date]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  function done(msg: string) {
    setDrawer(null);
    setToast(msg);
    load();
  }

  if (!data) return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
  const isToday = data.date === data.today;
  const s = data.session;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1">
          <button onClick={() => setDate(addDays(data.date, -1))} aria-label="Dia anterior" className="grid size-8 place-items-center rounded-lg hover:bg-zinc-100"><ChevronLeft size={17} /></button>
          <button onClick={() => setDate(data.today)} className="h-8 rounded-lg px-3 text-sm font-semibold hover:bg-zinc-100">Hoje</button>
          <button onClick={() => setDate(addDays(data.date, 1))} disabled={isToday} aria-label="Próximo dia" className="grid size-8 place-items-center rounded-lg hover:bg-zinc-100 disabled:opacity-30"><ChevronRight size={17} /></button>
        </div>
        <h2 className="flex-1 text-lg font-bold text-zinc-900 first-letter:uppercase">{formatDateLong(data.date)}</h2>
        <Btn variant="secondary" onClick={() => setDrawer("sale")}><ShoppingBag size={15} /> Venda avulsa</Btn>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.2fr]">
        {/* Gaveta */}
        <Card className={`relative overflow-hidden p-6 ${s ? "" : "bg-zinc-50"}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <motion.span key={s ? "on" : "off"} initial={{ scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} className={`grid size-12 place-items-center rounded-2xl ${s ? "bg-emerald-500 text-white shadow-[0_10px_24px_-10px_#10b981]" : "bg-zinc-200 text-zinc-500"}`}>
                {s ? <LockOpen size={22} /> : <Lock size={22} />}
              </motion.span>
              <div>
                <p className="font-bold text-zinc-900">{s ? "Caixa aberto" : "Caixa fechado"}</p>
                <p className="text-xs text-zinc-500">
                  {s ? `desde ${new Date(s.openedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : data.lastClosed ? `último fechamento ${new Date(data.lastClosed.closedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "abra para conferir o dinheiro no fim do dia"}
                </p>
              </div>
            </div>
            {s ? <Btn variant="secondary" onClick={() => setDrawer("close")}>Fechar caixa</Btn> : <Btn onClick={() => setDrawer("open")}>Abrir caixa</Btn>}
          </div>
          {s ? (
            <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
              <Stat label="Troco inicial" value={formatMoney(s.openingCents)} />
              <Stat label="Dinheiro recebido" value={formatMoney(s.cashInCents)} />
              <Stat label="Deve ter na gaveta" value={formatMoney(s.expectedCents)} strong />
            </dl>
          ) : (
            data.lastClosed && data.lastClosed.countedCents !== null && data.lastClosed.expectedCents !== null && (
              <p className="mt-4 text-sm text-zinc-600">
                No último fechamento {data.lastClosed.countedCents === data.lastClosed.expectedCents ? "bateu certinho ✓" : data.lastClosed.countedCents > data.lastClosed.expectedCents ? `sobrou ${formatMoney(data.lastClosed.countedCents - data.lastClosed.expectedCents)}` : `faltou ${formatMoney(data.lastClosed.expectedCents - data.lastClosed.countedCents)}`}.
              </p>
            )
          )}
        </Card>

        {/* Total do dia */}
        <Card className="p-6">
          <p className="text-sm font-medium text-zinc-500">Recebido {isToday ? "hoje" : "no dia"}</p>
          <motion.p key={data.totalCents} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-1 text-3xl font-bold tracking-tight text-zinc-900 tabular-nums">{formatMoney(data.totalCents)}</motion.p>
          <p className="text-xs text-zinc-500">taxas {formatMoney(data.feesCents)} · líquido {formatMoney(data.totalCents - data.feesCents)}</p>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-zinc-100">
            {METHODS.filter((m) => data.byMethod[m.id]).map((m) => (
              <motion.div key={m.id} initial={{ width: 0 }} animate={{ width: `${(data.byMethod[m.id] / (data.totalCents || 1)) * 100}%` }} transition={{ duration: 0.7 }} style={{ backgroundColor: m.color }} title={m.label} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            {METHODS.filter((m) => data.byMethod[m.id]).map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ backgroundColor: m.color }} /> {m.label} <strong className="tabular-nums">{formatMoney(data.byMethod[m.id])}</strong></span>
            ))}
            {data.totalCents === 0 && <span className="text-zinc-400">Nada recebido ainda.</span>}
          </div>
        </Card>
      </div>

      {/* A receber */}
      {data.receivables.length > 0 && (
        <Card className="border-amber-200 p-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-semibold text-zinc-900">Concluídos sem pagamento</h3>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700 ring-1 ring-amber-200">{formatMoney(data.receivableTotalCents)}</span>
          </div>
          <ul className="divide-y divide-zinc-100">
            {data.receivables.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0 text-sm">
                  <p className="truncate font-semibold text-zinc-900">{r.client} <span className="font-normal text-zinc-500">· {r.service}</span></p>
                  <p className="text-xs text-zinc-500">{r.date === data.today ? "hoje" : `${r.date.slice(8)}/${r.date.slice(5, 7)}`} {minutesToHHMM(r.startMin)}{r.paidCents > 0 && ` · já pagou ${formatMoney(r.paidCents)}`}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-zinc-900 tabular-nums">{formatMoney(r.dueCents)}</span>
                  <Btn size="sm" onClick={() => setDrawer({ charge: r })}>Receber</Btn>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Movimentos */}
      <Card className="overflow-hidden">
        <div className="border-b border-zinc-100 px-6 py-4"><h3 className="font-semibold text-zinc-900">Movimentos do dia</h3></div>
        {data.payments.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-400"><Wallet className="mx-auto mb-2 text-zinc-300" /> Nenhum recebimento neste dia.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {data.payments.map((p, i) => (
              <motion.li key={p.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.3) }} className={`group flex items-center gap-3 px-6 py-3 ${p.voided ? "opacity-50" : ""}`}>
                <span className="w-12 text-xs font-semibold text-zinc-400 tabular-nums">{minutesToHHMM(p.time)}</span>
                <span className="rounded-lg px-2 py-0.5 text-[11px] font-bold text-white" style={{ backgroundColor: methodColor(p.method) }}>{methodLabel(p.method)}</span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className={`truncate font-medium text-zinc-900 ${p.voided ? "line-through" : ""}`}>{p.kind === "PRODUCT" ? "🛍️ " : p.kind === "SUBSCRIPTION" ? "🔁 " : p.kind === "PACKAGE" ? "🎟️ " : ""}{p.description}</p>
                  <p className="truncate text-xs text-zinc-500">
                    {p.voided ? `Estornado: ${p.voidReason}` : [p.provider && `com ${p.provider.split(" ")[0]}`, p.receivedBy && `recebido por ${p.receivedBy.split(" ")[0]}`, p.feeCents > 0 && `taxa ${formatMoney(p.feeCents)}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className={`font-bold tabular-nums ${p.voided ? "text-zinc-400 line-through" : "text-zinc-900"}`}>{formatMoney(p.amountCents)}</span>
                {data.canVoid && !p.voided && (
                  <button onClick={() => setDrawer({ void: p })} aria-label="Estornar" title="Estornar" className="grid size-8 place-items-center rounded-lg text-zinc-300 opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 max-md:opacity-100"><Undo2 size={15} /></button>
                )}
              </motion.li>
            ))}
          </ul>
        )}
      </Card>

      <OpenDrawer open={drawer === "open"} onClose={() => setDrawer(null)} onDone={done} />
      <CloseDrawer open={drawer === "close"} session={s} onClose={() => setDrawer(null)} onDone={done} />
      <SaleDrawer open={drawer === "sale"} onClose={() => setDrawer(null)} onDone={done} />
      <Drawer open={typeof drawer === "object" && drawer !== null && "charge" in drawer} onClose={() => setDrawer(null)} title="Receber pagamento" subtitle={typeof drawer === "object" && drawer && "charge" in drawer ? `${drawer.charge.client} · ${drawer.charge.service}` : ""}>
        {typeof drawer === "object" && drawer && "charge" in drawer && (
          <ChargePanel appointmentId={drawer.charge.id} priceCents={drawer.charge.priceCents} discountCents={drawer.charge.discountCents} paidCents={drawer.charge.paidCents} onDone={(m) => done(`${drawer.charge.client.split(" ")[0]}: ${m}`)} />
        )}
      </Drawer>
      <VoidDrawer payment={typeof drawer === "object" && drawer && "void" in drawer ? drawer.void : null} onClose={() => setDrawer(null)} onDone={done} />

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

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${strong ? "bg-emerald-50" : "bg-zinc-50"}`}>
      <dt className="text-[11px] text-zinc-500">{label}</dt>
      <dd className={`mt-0.5 font-bold tabular-nums ${strong ? "text-emerald-700" : "text-zinc-900"}`}>{value}</dd>
    </div>
  );
}

function MoneyField({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-zinc-400">R$</span>
      <PInput value={value} inputMode="numeric" autoFocus={autoFocus} onChange={(e) => onChange(moneyInput(centsFromInput(e.target.value)))} className="pl-10 text-lg font-bold tabular-nums" />
    </div>
  );
}

function useSubmit(onDone: (m: string) => void) {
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

function OpenDrawer({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (m: string) => void }) {
  const [v, setV] = useState("100,00");
  const { loading, error, run } = useSubmit(onDone);
  return (
    <Drawer open={open} onClose={onClose} title="Abrir caixa" subtitle="Quanto tem de troco na gaveta agora?">
      <div className="space-y-4">
        <label className="block"><Label>Troco inicial</Label><MoneyField value={v} onChange={setV} autoFocus /></label>
        {error && <TsAlert tone="danger">{error}</TsAlert>}
        <Btn className="w-full" loading={loading} onClick={() => run(async () => { await api("/api/finance/cash/open", { openingCents: centsFromInput(v) }); return "Caixa aberto"; })}><LockOpen size={16} /> Abrir caixa</Btn>
      </div>
    </Drawer>
  );
}

function CloseDrawer({ open, session, onClose, onDone }: { open: boolean; session: CashData["session"]; onClose: () => void; onDone: (m: string) => void }) {
  const [v, setV] = useState("");
  const [notes, setNotes] = useState("");
  const { loading, error, run } = useSubmit(onDone);
  const counted = centsFromInput(v);
  const diff = session && v ? counted - session.expectedCents : null;
  return (
    <Drawer open={open} onClose={onClose} title="Fechar caixa" subtitle="Conte o dinheiro da gaveta e digite o total.">
      {session && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-zinc-900 p-5 text-white">
            <p className="text-xs text-white/60">Deveria ter na gaveta</p>
            <p className="text-3xl font-bold tabular-nums">{formatMoney(session.expectedCents)}</p>
            <p className="mt-1 text-xs text-white/60">troco {formatMoney(session.openingCents)} + dinheiro recebido {formatMoney(session.cashInCents)}</p>
          </div>
          <label className="block"><Label>Contei na gaveta</Label><MoneyField value={v} onChange={setV} autoFocus /></label>
          <AnimatePresence>
            {diff !== null && (
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className={`rounded-xl p-3 text-center text-sm font-bold ${diff === 0 ? "bg-emerald-50 text-emerald-700" : diff > 0 ? "bg-sky-50 text-sky-700" : "bg-red-50 text-red-600"}`}>
                {diff === 0 ? "Bateu certinho ✓" : diff > 0 ? `Sobrando ${formatMoney(diff)}` : `Faltando ${formatMoney(-diff)}`}
              </motion.div>
            )}
          </AnimatePresence>
          {diff !== null && diff !== 0 && (
            <label className="block"><Label hint="opcional">O que aconteceu?</Label><PInput value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} placeholder="Ex.: troco dado errado" /></label>
          )}
          {error && <TsAlert tone="danger">{error}</TsAlert>}
          <Btn className="w-full" loading={loading} disabled={!v} onClick={() => run(async () => { await api("/api/finance/cash/close", { countedCents: counted, notes }); return "Caixa fechado"; })}><Lock size={16} /> Fechar caixa</Btn>
        </div>
      )}
    </Drawer>
  );
}

function SaleDrawer({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (m: string) => void }) {
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<"PRODUCT" | "OTHER">("PRODUCT");
  const [v, setV] = useState("");
  const [method, setMethod] = useState<Method>("PIX");
  const { loading, error, run } = useSubmit(onDone);
  return (
    <Drawer open={open} onClose={onClose} title="Venda avulsa" subtitle="Produto, bebida, vale-presente…">
      <div className="space-y-4">
        <div className="flex gap-2">
          {(["PRODUCT", "OTHER"] as const).map((k) => (
            <button key={k} onClick={() => setKind(k)} className={`h-9 flex-1 rounded-xl border text-sm font-semibold ${kind === k ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 text-zinc-600"}`}>{k === "PRODUCT" ? "Produto" : "Outro"}</button>
          ))}
        </div>
        <label className="block"><Label>O que foi vendido</Label><PInput value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} placeholder="Ex.: Pomada modeladora" autoFocus /></label>
        <label className="block"><Label>Valor</Label><MoneyField value={v} onChange={setV} /></label>
        <div>
          <Label>Forma de pagamento</Label>
          <div className="grid grid-cols-4 gap-2">
            {METHODS.filter((m) => m.id !== "OTHER").map((m) => (
              <button key={m.id} onClick={() => setMethod(m.id)} className={`h-11 rounded-xl border text-xs font-semibold transition ${method === m.id ? "border-transparent text-white" : "border-zinc-200 text-zinc-600"}`} style={method === m.id ? { backgroundColor: m.color } : undefined}>{m.label}</button>
            ))}
          </div>
        </div>
        {error && <TsAlert tone="danger">{error}</TsAlert>}
        <Btn className="w-full" loading={loading} disabled={!description.trim() || !centsFromInput(v)} onClick={() => run(async () => {
          await api("/api/finance/sales", { kind, description, payments: [{ method, amountCents: centsFromInput(v) }] });
          setDescription("");
          setV("");
          return `Venda de ${formatMoney(centsFromInput(v))} registrada`;
        })}><Plus size={16} /> Registrar venda</Btn>
      </div>
    </Drawer>
  );
}

function VoidDrawer({ payment, onClose, onDone }: { payment: CashData["payments"][number] | null; onClose: () => void; onDone: (m: string) => void }) {
  const [reason, setReason] = useState("");
  const { loading, error, run } = useSubmit(onDone);
  return (
    <Drawer open={payment !== null} onClose={onClose} title="Estornar pagamento" subtitle={payment ? `${methodLabel(payment.method)} · ${formatMoney(payment.amountCents)}` : ""}>
      {payment && (
        <div className="space-y-4">
          <TsAlert tone="info">O pagamento deixa de contar no caixa, mas fica registrado com o motivo. Se for de um atendimento, ele volta para “a receber”.</TsAlert>
          <label className="block"><Label>Motivo</Label><PInput value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Ex.: lançado em duplicidade" autoFocus /></label>
          {error && <TsAlert tone="danger">{error}</TsAlert>}
          <Btn variant="danger" className="w-full" loading={loading} disabled={reason.trim().length < 3} onClick={() => run(async () => { await api(`/api/finance/payments/${payment.id}/void`, { reason }); setReason(""); return "Pagamento estornado"; })}><Undo2 size={15} /> Estornar</Btn>
        </div>
      )}
    </Drawer>
  );
}
