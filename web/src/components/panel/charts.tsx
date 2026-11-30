"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { formatMoney } from "@/lib/time";

/** Número que "conta" até o valor ao mudar. */
export function Counter({ cents, className }: { cents: number; className?: string }) {
  const [shown, setShown] = useState(cents);
  useEffect(() => {
    const from = shown;
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 700);
      setShown(Math.round(from + (cents - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cents]);
  return <span className={`tabular-nums ${className}`}>{formatMoney(shown)}</span>;
}

export function Donut({ items, format = formatMoney }: { items: { label: string; cents: number; color: string; count: number }[]; format?: (v: number) => string }) {
  const total = items.reduce((t, i) => t + i.cents, 0) || 1;
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 140 140" className="size-40 -rotate-90">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#f4f4f5" strokeWidth="18" />
        {items.map((it, i) => {
          const len = (it.cents / total) * C;
          const el = (
            <motion.circle
              key={it.label}
              cx="70"
              cy="70"
              r={R}
              fill="none"
              stroke={it.color}
              strokeWidth="18"
              strokeDasharray={`${len} ${C - len}`}
              initial={{ strokeDashoffset: -offset + len, opacity: 0 }}
              animate={{ strokeDashoffset: -offset, opacity: 1 }}
              transition={{ delay: 0.15 + i * 0.12, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <ul className="min-w-40 flex-1 space-y-2.5">
        {items.map((it) => (
          <li key={it.label} className="flex items-center gap-2.5 text-sm">
            <span className="size-3 rounded" style={{ backgroundColor: it.color }} />
            <span className="flex-1 text-zinc-800">{it.label} <span className="text-xs text-zinc-400">· {it.count}</span></span>
            <span className="text-xs font-semibold text-zinc-400">{Math.round((it.cents / total) * 100)}%</span>
            <span className="w-24 text-right font-semibold text-zinc-900 tabular-nums">{format(it.cents)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Mapa de calor dia da semana × hora (ocupação %; -1 = fora do expediente). */
export function Heatmap({ cells, hours }: { cells: { weekday: number; hour: number; occupancy: number; count: number }[]; hours: [number, number] }) {
  const [hover, setHover] = useState<{ weekday: number; hour: number; occupancy: number; count: number } | null>(null);
  const hs = Array.from({ length: hours[1] - hours[0] + 1 }, (_, i) => hours[0] + i);
  const get = (wd: number, h: number) => cells.find((c) => c.weekday === wd && c.hour === h);
  const color = (o: number) => (o < 0 ? "transparent" : `color-mix(in srgb, var(--brand) ${Math.max(6, o)}%, #f4f4f5)`);
  return (
    <div className="relative">
      <div className="overflow-x-auto pb-1">
        <div className="inline-grid min-w-full gap-1" style={{ gridTemplateColumns: `40px repeat(${hs.length}, minmax(26px, 1fr))` }}>
          <span />
          {hs.map((h) => <span key={h} className="text-center text-[10px] text-zinc-400 tabular-nums">{h}h</span>)}
          {ORDER.map((wd, r) => (
            <div key={wd} className="contents">
              <span className="flex items-center text-xs font-medium text-zinc-500">{WD[wd]}</span>
              {hs.map((h, c) => {
                const cell = get(wd, h);
                const o = cell?.occupancy ?? -1;
                return (
                  <motion.button
                    key={h}
                    type="button"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: (r * hs.length + c) * 0.004 }}
                    onMouseEnter={() => cell && setHover(cell)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => cell && setHover(cell)}
                    className={`h-8 rounded-md transition hover:ring-2 hover:ring-[var(--brand)]/40 ${o < 0 ? "border border-dashed border-zinc-200" : ""}`}
                    style={{ backgroundColor: color(o) }}
                    aria-label={`${WD[wd]} ${h}h: ${o < 0 ? "fechado" : `${o}% ocupado`}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <span className="flex items-center gap-1.5">
          Vazio
          {[10, 35, 60, 85, 100].map((o) => <span key={o} className="size-3.5 rounded" style={{ backgroundColor: color(o) }} />)}
          Lotado
          <span className="ml-2 size-3.5 rounded border border-dashed border-zinc-300" /> Fechado
        </span>
        <span className="min-h-4 font-medium text-zinc-700">
          {hover && (hover.occupancy < 0 ? `${WD[hover.weekday]} ${hover.hour}h · fora do expediente${hover.count ? ` (${hover.count} encaixe)` : ""}` : `${WD[hover.weekday]} ${hover.hour}h · ${hover.occupancy}% ocupado · ${hover.count} atendimentos começaram`)}
        </span>
      </div>
    </div>
  );
}

/** Barras mensais de faturamento com a parte do lucro destacada. */
export function MonthBars({ months, label }: { months: { month: string; revenueCents: number; profitCents: number; expensesCents: number; commissionCents: number }[]; label: (m: string) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...months.map((m) => m.revenueCents));
  return (
    <div className="relative">
      <div className="flex h-56 items-end gap-2">
        {months.map((m, i) => {
          const h = (m.revenueCents / max) * 100;
          const ph = m.revenueCents ? Math.max(0, (m.profitCents / m.revenueCents) * h) : 0;
          return (
            <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <div className="relative flex w-full flex-1 items-end">
                <motion.div className="relative w-full overflow-hidden rounded-t-lg bg-[var(--brand)]/20" initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ delay: i * 0.05, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} style={{ opacity: hover === null || hover === i ? 1 : 0.5 }}>
                  <motion.div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[var(--brand)] to-[var(--brand-2)]" initial={{ height: 0 }} animate={{ height: `${h ? (ph / h) * 100 : 0}%` }} transition={{ delay: 0.3 + i * 0.05, duration: 0.6 }} />
                </motion.div>
              </div>
              <span className={`text-[10px] ${hover === i ? "font-bold text-zinc-900" : "text-zinc-400"}`}>{label(m.month)}</span>
            </div>
          );
        })}
      </div>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-zinc-900 px-3 py-2 text-xs text-white shadow-xl" style={{ left: `${((hover + 0.5) / months.length) * 100}%` }}>
          <p className="font-semibold">{label(months[hover].month)}</p>
          <p>Faturou {formatMoney(months[hover].revenueCents)}</p>
          <p className="text-white/60">Comissões {formatMoney(months[hover].commissionCents)}</p>
          <p className="text-white/60">Despesas e taxas {formatMoney(months[hover].expensesCents)}</p>
          <p className={months[hover].profitCents >= 0 ? "text-emerald-300" : "text-red-300"}>Lucro {formatMoney(months[hover].profitCents)}</p>
        </div>
      )}
    </div>
  );
}

/** Lista com barra horizontal proporcional. */
export function BarList({ items, format = formatMoney }: { items: { key: string; label: React.ReactNode; value: number; color?: string; sub?: React.ReactNode }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((it, i) => (
        <li key={it.key}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-zinc-800">{it.label}</span>
            <span className="shrink-0 font-semibold text-zinc-900 tabular-nums">{format(it.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
            <motion.div className="h-full rounded-full" style={{ backgroundColor: it.color ?? "var(--brand)" }} initial={{ width: 0 }} animate={{ width: `${(it.value / max) * 100}%` }} transition={{ delay: 0.05 * i, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} />
          </div>
          {it.sub && <p className="mt-1 text-xs text-zinc-500">{it.sub}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Mini gráfico de linha (tendência). */
export function Sparkline({ values, color = "var(--brand)", height = 40 }: { values: number[]; color?: string; height?: number }) {
  const max = Math.max(1, ...values);
  const W = 100;
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * W},${height - (v / max) * (height - 4) - 2}`);
  const d = `M${pts.join(" L")}`;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }}>
      <motion.path d={`${d} L${W},${height} L0,${height} Z`} style={{ fill: color }} opacity={0.12} initial={{ opacity: 0 }} animate={{ opacity: 0.12 }} transition={{ delay: 0.5 }} />
      <motion.path d={d} fill="none" style={{ stroke: color }} strokeWidth={2} vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} />
    </svg>
  );
}
