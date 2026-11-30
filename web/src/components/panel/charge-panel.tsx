"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Banknote, Check, CreditCard, Plus, QrCode, Repeat, Smartphone, Ticket, Wallet, X } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { METHODS, type Method } from "@/lib/finance-shared";
import { formatMoney } from "@/lib/time";
import { TsAlert } from "@/components/auth/fields";
import { Btn, centsFromInput, moneyInput } from "./kit";

const ICONS: Record<Method, typeof Wallet> = { PIX: QrCode, CASH: Banknote, DEBIT: CreditCard, CREDIT: CreditCard, OTHER: Smartphone };

type Line = { method: Method; amount: string };
type Cover = { kind: "SUBSCRIPTION" | "PACKAGE"; id: string; title: string; detail: string; available: boolean };

/**
 * Fechar a comanda: desconto, forma(s) de pagamento e troco.
 * `paidCents` > 0 quando já houve um pagamento parcial (aí o desconto fica travado).
 */
export function ChargePanel({ appointmentId, priceCents, discountCents, paidCents, onDone }: {
  appointmentId: string;
  priceCents: number;
  discountCents: number;
  paidCents: number;
  onDone: (msg: string) => void;
}) {
  const locked = paidCents > 0;
  const [discount, setDiscount] = useState(moneyInput(discountCents));
  const [lines, setLines] = useState<Line[]>([{ method: "PIX", amount: "" }]);
  const [cashGiven, setCashGiven] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [covers, setCovers] = useState<Cover[]>([]);
  const [covering, setCovering] = useState("");

  // assinatura ou pacote do cliente que já paga este atendimento
  useEffect(() => {
    if (paidCents > 0) return;
    let alive = true;
    apiGet<{ options: Cover[] }>(`/api/finance/cover?appointmentId=${encodeURIComponent(appointmentId)}`)
      .then((r) => alive && setCovers(r.options))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [appointmentId, paidCents]);

  async function applyCover(c: Cover) {
    setError("");
    setCovering(c.id);
    try {
      await api("/api/finance/cover", { appointmentId, kind: c.kind, id: c.id });
      onDone(`pago com ${c.kind === "SUBSCRIPTION" ? "a assinatura" : "o pacote"} (${c.title})`);
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setCovering("");
    }
  }

  const disc = locked ? discountCents : Math.min(centsFromInput(discount), priceCents);
  const due = priceCents - disc - paidCents;
  const split = lines.length > 1;
  // com uma forma só, ela leva o total; dividindo, a última completa o que falta
  const amounts = useMemo(() => {
    if (!split) return [due];
    const fixed = lines.slice(0, -1).map((l) => centsFromInput(l.amount));
    return [...fixed, Math.max(0, due - fixed.reduce((t, x) => t + x, 0))];
  }, [lines, split, due]);
  const cashLine = lines.findIndex((l) => l.method === "CASH");
  const change = cashLine >= 0 && cashGiven ? centsFromInput(cashGiven) - amounts[cashLine] : null;
  const valid = amounts.every((a) => a > 0) && amounts.reduce((t, a) => t + a, 0) === due;

  async function submit() {
    setError("");
    setSaving(true);
    try {
      await api("/api/finance/charge", {
        appointmentId,
        discountCents: disc,
        payments: lines.map((l, i) => ({ method: l.method, amountCents: amounts[i] })),
      });
      onDone(`Recebido ${formatMoney(due)}${change && change > 0 ? ` · troco ${formatMoney(change)}` : ""}`);
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {covers.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">O cliente já tem</p>
          {covers.map((c) => {
            const Icon = c.kind === "SUBSCRIPTION" ? Repeat : Ticket;
            return (
              <button
                key={c.id}
                type="button"
                disabled={!c.available || covering !== ""}
                onClick={() => applyCover(c)}
                className="flex w-full items-center gap-3 rounded-xl border border-[var(--brand)]/30 bg-[var(--brand)]/[.06] p-3 text-left transition hover:bg-[var(--brand)]/10 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-50 disabled:opacity-70"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[var(--brand)] shadow-sm"><Icon size={18} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-zinc-900">{c.title}</span>
                  <span className={`block text-xs ${c.available ? "text-zinc-500" : "text-amber-700"}`}>{c.detail}</span>
                </span>
                {c.available && <span className="shrink-0 text-xs font-bold text-[var(--brand)]">{covering === c.id ? "Usando…" : "Usar"}</span>}
              </button>
            );
          })}
          <p className="pt-1 text-center text-xs text-zinc-400">ou receba normalmente:</p>
        </div>
      )}
      <div className="rounded-2xl bg-zinc-900 p-5 text-white">
        <p className="text-xs font-medium text-white/60">{paidCents ? "Falta receber" : "Total a receber"}</p>
        <motion.p key={due} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
          {formatMoney(due)}
        </motion.p>
        <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-white/60">
          <span>Serviço {formatMoney(priceCents)}</span>
          {disc > 0 && <span className="text-emerald-300">Desconto −{formatMoney(disc)}</span>}
          {paidCents > 0 && <span>Já pago {formatMoney(paidCents)}</span>}
        </div>
      </div>

      {!locked && (
        <label className="flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-zinc-800">Desconto</span>
          <span className="relative w-36">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-zinc-400">R$</span>
            <input value={discount} inputMode="numeric" onChange={(e) => setDiscount(moneyInput(Math.min(centsFromInput(e.target.value), priceCents)))} className="h-10 w-full rounded-xl border border-zinc-200 pr-3 pl-9 text-right text-sm font-semibold tabular-nums outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10" />
          </span>
        </label>
      )}

      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {lines.map((l, i) => (
            <motion.div key={i} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-2 overflow-hidden">
              {split && (
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
                  <span>Forma {i + 1}</span>
                  <button onClick={() => setLines((x) => x.filter((_, j) => j !== i))} className="inline-flex items-center gap-1 hover:text-red-600"><X size={12} /> remover</button>
                </div>
              )}
              <div className="grid grid-cols-4 gap-2">
                {METHODS.filter((m) => m.id !== "OTHER").map((m) => {
                  const Icon = ICONS[m.id];
                  const on = l.method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLines((x) => x.map((y, j) => (j === i ? { ...y, method: m.id } : y)))}
                      className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition ${on ? "border-transparent text-white shadow-lg" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}
                      style={on ? { backgroundColor: m.color, boxShadow: `0 10px 22px -12px ${m.color}` } : undefined}
                    >
                      <Icon size={18} />
                      {m.label}
                    </button>
                  );
                })}
              </div>
              {split && (
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-zinc-400">R$</span>
                  <input
                    value={i === lines.length - 1 ? moneyInput(amounts[i]) : l.amount}
                    readOnly={i === lines.length - 1}
                    inputMode="numeric"
                    onChange={(e) => setLines((x) => x.map((y, j) => (j === i ? { ...y, amount: moneyInput(centsFromInput(e.target.value)) } : y)))}
                    className={`h-10 w-full rounded-xl border border-zinc-200 pr-3 pl-9 text-right text-sm font-semibold tabular-nums outline-none focus:border-[var(--brand)] ${i === lines.length - 1 ? "bg-zinc-50 text-zinc-500" : ""}`}
                    aria-label={`Valor da forma ${i + 1}`}
                  />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        {lines.length < 3 && due > 1 && (
          <button onClick={() => setLines((x) => [...x.map((y, j) => (j === x.length - 1 && !y.amount ? { ...y, amount: moneyInput(Math.floor(due / 2)) } : y)), { method: "CASH", amount: "" }])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand)] hover:underline">
            <Plus size={14} /> Dividir em outra forma
          </button>
        )}
      </div>

      {cashLine >= 0 && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl bg-emerald-50 p-3">
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="font-semibold text-emerald-900">Cliente entregou</span>
            <span className="relative w-36">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-emerald-700/60">R$</span>
              <input value={cashGiven} inputMode="numeric" onChange={(e) => setCashGiven(moneyInput(centsFromInput(e.target.value)))} placeholder="0,00" className="h-10 w-full rounded-xl border border-emerald-200 bg-white pr-3 pl-9 text-right text-sm font-semibold tabular-nums outline-none focus:border-emerald-400" />
            </span>
          </label>
          <AnimatePresence>
            {change !== null && (
              <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className={`mt-2 text-right text-sm font-bold ${change < 0 ? "text-red-600" : "text-emerald-700"}`}>
                {change < 0 ? `Faltam ${formatMoney(-change)}` : `Troco: ${formatMoney(change)}`}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {error && <TsAlert tone="danger">{error}</TsAlert>}
      <Btn onClick={submit} loading={saving} disabled={!valid || due <= 0} className="h-12 w-full text-base"><Check size={18} /> Receber {formatMoney(due)}</Btn>
    </div>
  );
}
