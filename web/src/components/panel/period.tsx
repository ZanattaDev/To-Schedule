"use client";

import { motion } from "motion/react";
import { addDays } from "@/lib/time";

export type Period = { from: string; to: string; preset: string };

export function presetPeriod(preset: string, today: string): Period {
  const month = today.slice(0, 7);
  if (preset === "hoje") return { from: today, to: today, preset };
  if (preset === "7d") return { from: addDays(today, -6), to: today, preset };
  if (preset === "30d") return { from: addDays(today, -29), to: today, preset };
  if (preset === "mes-passado") {
    const first = `${month}-01`;
    const last = addDays(first, -1);
    return { from: `${last.slice(0, 7)}-01`, to: last, preset };
  }
  return { from: `${month}-01`, to: today, preset: "mes" };
}

export const localToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

const PRESETS = [
  { id: "hoje", label: "Hoje" },
  { id: "7d", label: "7 dias" },
  { id: "mes", label: "Este mês" },
  { id: "mes-passado", label: "Mês passado" },
  { id: "30d", label: "30 dias" },
];

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const today = localToday();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex max-w-full overflow-x-auto rounded-xl border border-zinc-200 bg-white p-1">
        {PRESETS.map((p) => (
          <button key={p.id} onClick={() => onChange(presetPeriod(p.id, today))} className={`relative h-8 rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition ${value.preset === p.id ? "text-white" : "text-zinc-600 hover:text-zinc-900"}`}>
            {value.preset === p.id && <motion.span layoutId="period-pill" className="absolute inset-0 rounded-lg bg-[var(--brand)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative">{p.label}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5 text-sm text-zinc-500">
        <input type="date" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value, preset: "custom" })} className="h-10 rounded-xl border border-zinc-200 bg-white px-2 text-sm text-zinc-800" aria-label="De" />
        até
        <input type="date" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value, preset: "custom" })} className="h-10 rounded-xl border border-zinc-200 bg-white px-2 text-sm text-zinc-800" aria-label="Até" />
      </div>
    </div>
  );
}
