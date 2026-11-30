"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, HandCoins } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { formatMoney } from "@/lib/time";
import { Btn, Card, Empty } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";
import { PeriodPicker, localToday, presetPeriod, type Period } from "@/components/panel/period";

type Data = {
  from: string;
  to: string;
  canPay: boolean;
  commissionOnNet: boolean;
  providers: { id: string; name: string; color: string; pct: number; count: number; revenueCents: number; baseCents: number; commissionCents: number; paidCents: number; pendingCents: number }[];
  payouts: { id: string; membershipId: string; fromDate: string; toDate: string; amountCents: number; paidAt: string }[];
};

export function CommissionsTab() {
  const [period, setPeriod] = useState<Period>(() => presetPeriod("mes", localToday()));
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);

  const load = useCallback(() => apiGet<Data>(`/api/finance/commissions?from=${period.from}&to=${period.to}`).then(setData), [period]);
  useEffect(() => {
    load();
  }, [load]);

  async function pay(id: string) {
    setBusy(id);
    setMsg(null);
    try {
      const r = await api<{ message: string }>("/api/finance/commissions/pay", { membershipId: id, from: period.from, to: period.to });
      setMsg({ tone: "ok", text: r.message });
      load();
    } catch (e) {
      setMsg({ tone: "danger", text: (e as ApiClientError).message });
    } finally {
      setBusy(null);
    }
  }

  const totalDue = data?.providers.reduce((t, p) => t + p.pendingCents, 0) ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker value={period} onChange={setPeriod} />
        {data?.canPay && totalDue > 0 && <span className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-700 ring-1 ring-amber-200">A pagar no período: {formatMoney(totalDue)}</span>}
      </div>
      {msg && <TsAlert tone={msg.tone}>{msg.text}</TsAlert>}
      {data && <p className="text-xs text-zinc-500">Comissão calculada sobre o valor {data.commissionOnNet ? "líquido (já sem a taxa da maquininha)" : "cobrado do cliente (com desconto, sem tirar a taxa)"} dos atendimentos concluídos.</p>}

      {!data ? <div className="h-48 animate-pulse rounded-2xl bg-white" /> : data.providers.length === 0 ? (
        <Empty icon={<HandCoins size={24} />} title="Sem atendimentos no período" text="As comissões aparecem conforme os atendimentos são concluídos." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.providers.map((p, i) => {
            const pctPaid = p.commissionCents ? Math.min(100, (p.paidCents / p.commissionCents) * 100) : 0;
            return (
              <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                <Card className="relative overflow-hidden p-6">
                  <div className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full opacity-15 blur-2xl" style={{ backgroundColor: p.color }} />
                  <div className="relative flex items-center gap-3">
                    <span className="grid size-12 place-items-center rounded-2xl text-base font-bold text-white shadow" style={{ backgroundColor: p.color }}>{p.name[0]}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-zinc-900">{p.name}</p>
                      <p className="text-xs text-zinc-500">{p.count} atendimentos · {p.pct}% de comissão</p>
                    </div>
                  </div>
                  <dl className="relative mt-5 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-zinc-50 p-3"><dt className="text-[11px] text-zinc-500">Faturou</dt><dd className="font-bold tabular-nums">{formatMoney(p.revenueCents)}</dd></div>
                    <div className="rounded-xl bg-zinc-50 p-3"><dt className="text-[11px] text-zinc-500">Comissão</dt><dd className="font-bold tabular-nums">{formatMoney(p.commissionCents)}</dd></div>
                  </dl>
                  <div className="relative mt-4">
                    <div className="mb-1 flex justify-between text-xs"><span className="text-zinc-500">Pago {formatMoney(p.paidCents)}</span><span className={p.pendingCents ? "font-bold text-amber-700" : "font-bold text-emerald-700"}>{p.pendingCents ? `Falta ${formatMoney(p.pendingCents)}` : "Tudo pago ✓"}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-100"><motion.div className="h-full rounded-full bg-emerald-500" initial={{ width: 0 }} animate={{ width: `${pctPaid}%` }} transition={{ duration: 0.8 }} /></div>
                  </div>
                  {data.canPay && p.pendingCents > 0 && (
                    <Btn className="relative mt-4 w-full" loading={busy === p.id} onClick={() => pay(p.id)}><HandCoins size={16} /> Pagar {formatMoney(p.pendingCents)}</Btn>
                  )}
                  {data.payouts.filter((x) => x.membershipId === p.id).length > 0 && (
                    <ul className="relative mt-4 space-y-1 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
                      {data.payouts.filter((x) => x.membershipId === p.id).map((x) => (
                        <li key={x.id} className="flex items-center gap-1.5"><CheckCircle2 size={12} className="text-emerald-500" /> {formatMoney(x.amountCents)} pago em {new Date(x.paidAt).toLocaleDateString("pt-BR")}</li>
                      ))}
                    </ul>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
