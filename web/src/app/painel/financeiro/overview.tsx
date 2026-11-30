"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowDownRight, ArrowUpRight, Clock, Coins, Receipt, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { apiGet } from "@/lib/client-api";
import { categoryOf, methodColor, methodLabel, pctDelta, type Summary } from "@/lib/finance-shared";
import { WEEKDAYS_SHORT, formatMoney, weekdayOf } from "@/lib/time";
import { Card } from "@/components/panel/kit";
import { Counter, Donut } from "@/components/panel/charts";
import { PeriodPicker, localToday, presetPeriod, type Period } from "@/components/panel/period";

const money0 = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function Overview({ stationLabel, onGo }: { stationLabel: string; onGo: (tab: string) => void }) {
  const [period, setPeriod] = useState<Period>(() => presetPeriod("mes", localToday()));
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiGet<Summary>(`/api/finance/summary?from=${period.from}&to=${period.to}`)
      .then((r) => alive && setData(r))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [period]);

  const delta = data ? pctDelta(data.grossCents, data.prevGrossCents) : null;
  const margin = data && data.grossCents ? Math.round((data.profitCents / data.grossCents) * 100) : 0;

  return (
    <div className={`space-y-5 transition-opacity ${loading && data ? "opacity-60" : ""}`}>
      <PeriodPicker value={period} onChange={setPeriod} />

      {!data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : (
        <>
          {/* Destaque: faturamento → lucro */}
          <Card className="relative overflow-hidden p-6">
            <div className="pointer-events-none absolute -top-32 -right-24 size-80 rounded-full bg-gradient-to-br from-[var(--brand)]/20 to-[var(--brand-2)]/10 blur-2xl" />
            <div className="relative grid gap-6 md:grid-cols-[1.3fr_1fr]">
              <div>
                <p className="text-sm font-medium text-zinc-500">Faturamento</p>
                <div className="mt-1 flex flex-wrap items-baseline gap-3">
                  <Counter cents={data.grossCents} className="text-4xl font-bold tracking-tight text-zinc-900" />
                  {delta !== null && (
                    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${delta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                      {delta >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />} {Math.abs(delta)}% vs período anterior
                    </span>
                  )}
                </div>
                <div className="mt-5 space-y-2.5">
                  <Flow label="Taxas da maquininha" cents={-data.feesCents} total={data.grossCents} color="#f59e0b" />
                  <Flow label="Comissões dos profissionais" cents={-data.commissionDueCents} total={data.grossCents} color="#38bdf8" onClick={() => onGo("comissoes")} />
                  <Flow label="Despesas" cents={-data.expensesCents} total={data.grossCents} color="#ef4444" onClick={() => onGo("despesas")} />
                  <Flow label={data.profitCents < 0 ? "Prejuízo" : "Lucro"} cents={data.profitCents} total={data.grossCents} color={data.profitCents < 0 ? "#ef4444" : "#18a058"} strong />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Mini icon={TrendingUp} label="Margem" value={`${margin}%`} />
                <Mini icon={Coins} label="Ticket médio" value={formatMoney(data.avgTicketCents)} />
                <Mini icon={Receipt} label="Atendimentos" value={String(data.appointments)} />
                <Mini icon={ShoppingBag} label="Produtos, pacotes e planos" value={money0(data.productCents)} />
                <button onClick={() => onGo("caixa")} className="col-span-2 text-left">
                  <Mini icon={Clock} label="A receber (concluídos sem pagamento)" value={`${formatMoney(data.receivableCents)} · ${data.receivableCount}`} warn={data.receivableCents > 0} />
                </button>
              </div>
            </div>
          </Card>

          {/* Gráfico diário */}
          <Card className="p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-zinc-900">Entradas e saídas por dia</h2>
              <div className="flex gap-4 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gradient-to-t from-[var(--brand)] to-[var(--brand-2)]" /> Entradas</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 rounded bg-red-400" /> Despesas</span>
              </div>
            </div>
            <DailyChart daily={data.daily} />
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="mb-4 font-semibold text-zinc-900">Faturamento por {stationLabel.toLowerCase()}</h2>
              {data.byProvider.length === 0 ? <EmptyLine /> : (
                <ul className="space-y-4">
                  {data.byProvider.map((p, i) => {
                    const max = data.byProvider[0].revenueCents || 1;
                    return (
                      <li key={p.id}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                          <span className="flex items-center gap-2 font-semibold text-zinc-900">
                            <span className="grid size-7 place-items-center rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: p.color }}>{p.name[0]}</span>
                            {p.name.split(" ")[0]} <span className="font-normal text-zinc-400">· {p.count} atend.</span>
                          </span>
                          <span className="font-bold text-zinc-900 tabular-nums">{formatMoney(p.revenueCents)}</span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-zinc-100">
                          <motion.div className="h-full rounded-full" style={{ backgroundColor: p.color }} initial={{ width: 0 }} animate={{ width: `${(p.revenueCents / max) * 100}%` }} transition={{ delay: 0.1 + i * 0.08, duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
                        </div>
                        <p className="mt-1 text-xs text-zinc-500">Comissão {p.pct}%: <strong className="text-zinc-700">{formatMoney(p.commissionCents)}</strong></p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 font-semibold text-zinc-900">Formas de pagamento</h2>
              {data.byMethod.length === 0 ? <EmptyLine /> : <Donut items={data.byMethod.map((m) => ({ label: methodLabel(m.method), cents: m.cents, color: methodColor(m.method), count: m.count }))} />}
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 font-semibold text-zinc-900">Serviços que mais faturam</h2>
              {data.byService.length === 0 ? <EmptyLine /> : (
                <ol className="space-y-2.5">
                  {data.byService.slice(0, 6).map((s, i) => (
                    <motion.li key={s.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="flex items-center gap-3 text-sm">
                      <span className="w-5 text-right text-xs font-bold text-zinc-400">{i + 1}</span>
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                      <span className="min-w-0 flex-1 truncate font-medium text-zinc-900">{s.name}</span>
                      <span className="text-xs text-zinc-500">{s.count}×</span>
                      <span className="w-24 text-right font-semibold text-zinc-900 tabular-nums">{formatMoney(s.revenueCents)}</span>
                    </motion.li>
                  ))}
                </ol>
              )}
            </Card>

            <Card className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold text-zinc-900">Para onde foi o dinheiro</h2>
                <button onClick={() => onGo("despesas")} className="text-xs font-semibold text-[var(--brand)] hover:underline">Ver despesas</button>
              </div>
              {data.byCategory.length === 0 ? <EmptyLine text="Nenhuma despesa lançada no período." /> : (
                <ul className="space-y-2.5">
                  {data.byCategory.map((c) => {
                    const cat = categoryOf(c.category);
                    return (
                      <li key={c.category} className="flex items-center gap-3 text-sm">
                        <span className="text-base">{cat.emoji}</span>
                        <span className="min-w-0 flex-1 truncate text-zinc-800">{cat.label}</span>
                        <span className="text-xs text-zinc-400">{Math.round((c.cents / (data.expensesCents || 1)) * 100)}%</span>
                        <span className="w-24 text-right font-semibold text-zinc-900 tabular-nums">{formatMoney(c.cents)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function EmptyLine({ text = "Sem movimento no período." }: { text?: string }) {
  return <p className="py-6 text-center text-sm text-zinc-400">{text}</p>;
}

function Flow({ label, cents, total, color, strong, onClick }: { label: string; cents: number; total: number; color: string; strong?: boolean; onClick?: () => void }) {
  const pct = total ? Math.min(100, (Math.abs(cents) / total) * 100) : 0;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className="block w-full text-left">
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className={strong ? "font-semibold text-zinc-900" : "text-zinc-600"}>{label}</span>
        <span className={`tabular-nums ${strong ? "text-base font-bold" : "font-semibold"} ${strong && cents < 0 ? "text-red-600" : ""}`} style={{ color: cents < 0 ? undefined : color }}>{cents < 0 ? `−${formatMoney(-cents)}` : formatMoney(cents)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
        <motion.div className="h-full rounded-full" style={{ backgroundColor: color }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
      </div>
    </Tag>
  );
}

function Mini({ icon: Icon, label, value, warn }: { icon: typeof Wallet; label: string; value: string; warn?: boolean }) {
  return (
    <div className={`h-full rounded-2xl p-3.5 ${warn ? "bg-amber-50 ring-1 ring-amber-200" : "bg-zinc-50"}`}>
      <p className={`flex items-center gap-1.5 text-[11px] font-medium ${warn ? "text-amber-700" : "text-zinc-500"}`}><Icon size={12} /> {label}</p>
      <p className={`mt-1 truncate text-lg font-bold tracking-tight tabular-nums ${warn ? "text-amber-800" : "text-zinc-900"}`}>{value}</p>
    </div>
  );
}

function DailyChart({ daily }: { daily: Summary["daily"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...daily.map((d) => Math.max(d.revenueCents, d.expensesCents)));
  const W = 1000;
  const H = 220;
  const bw = W / daily.length;
  const y = (c: number) => H - (c / max) * (H - 16);
  const line = useMemo(() => daily.map((d, i) => `${i ? "L" : "M"}${i * bw + bw / 2},${y(d.expensesCents)}`).join(" "), [daily, bw]); // eslint-disable-line react-hooks/exhaustive-deps
  const h = hover !== null ? daily[hover] : null;
  const showLabels = daily.length <= 16;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H + 24}`} className="h-60 w-full overflow-visible" preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="bar" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--brand)" }} />
            <stop offset="1" style={{ stopColor: "var(--brand-2)" }} />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((k) => <line key={k} x1="0" x2={W} y1={H - k * (H - 16)} y2={H - k * (H - 16)} stroke="#f0f0f2" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
        {daily.map((d, i) => {
          const bh = H - y(d.revenueCents);
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              <rect x={i * bw} y="0" width={bw} height={H} style={{ fill: hover === i ? "color-mix(in srgb, var(--brand) 6%, transparent)" : "transparent" }} />
              <motion.rect
                x={i * bw + bw * 0.18}
                width={bw * 0.64}
                rx={Math.min(6, bw * 0.2)}
                fill="url(#bar)"
                initial={{ y: H, height: 0 }}
                animate={{ y: H - bh, height: bh }}
                transition={{ delay: Math.min(i * 0.015, 0.4), duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
                opacity={hover === null || hover === i ? 1 : 0.55}
              />
              {showLabels && <text x={i * bw + bw / 2} y={H + 18} textAnchor="middle" fontSize="12" fill="#a1a1aa">{d.date.slice(8)}</text>}
            </g>
          );
        })}
        <motion.path d={line} fill="none" stroke="#f87171" strokeWidth="2" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: "easeInOut" }} />
      </svg>
      {h && (
        <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-zinc-900 px-3 py-2 text-xs text-white shadow-xl" style={{ left: `${((hover! + 0.5) / daily.length) * 100}%` }}>
          <p className="font-semibold">{WEEKDAYS_SHORT[weekdayOf(h.date)]} {h.date.slice(8)}/{h.date.slice(5, 7)}</p>
          <p className="text-[color-mix(in_srgb,var(--brand)_45%,white)]">Entradas {formatMoney(h.revenueCents)}</p>
          {h.expensesCents > 0 && <p className="text-red-300">Despesas {formatMoney(h.expensesCents)}</p>}
        </div>
      )}
    </div>
  );
}

