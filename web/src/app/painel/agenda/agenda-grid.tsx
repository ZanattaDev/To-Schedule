"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { motion } from "motion/react";
import { Ban, CheckCircle2, CircleAlert, CircleCheck, Lock } from "lucide-react";
import { WEEKDAYS_SHORT, minutesToHHMM, weekdayOf } from "@/lib/time";
import { readableOn } from "@/lib/colors";
import { blockRange, initials, type AgendaData, type Appointment, type Block } from "./types";

// 30 min = 48px: altura suficiente para o serviço e o cliente aparecerem sempre
const HOUR_PX = 96;
const PX = HOUR_PX / 60;

export type Column = {
  key: string;
  date: string;
  providerIds: string[];
  title: string;
  sub?: string;
  color?: string;
  isToday?: boolean;
};

export type SlotPick = { date: string; startMin: number; providerId?: string };

type Placed = Appointment & { lane: number; lanes: number };

/** Distribui atendimentos sobrepostos (de profissionais diferentes na visão semanal) em faixas. */
function placeInLanes(list: Appointment[]): Placed[] {
  const sorted = [...list].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1));
    cluster.forEach((c) => (c.lanes = lanes));
    out.push(...cluster);
    cluster = [];
  };
  for (const a of sorted) {
    if (a.startMin >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.endMin > a.startMin).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ ...a, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, a.endMin);
  }
  if (cluster.length) flush();
  return out;
}

export function AgendaGrid({
  data,
  columns,
  week,
  onPick,
  onOpen,
  onDayClick,
  onBlockClick,
  focusService,
}: {
  data: AgendaData;
  focusService?: string | null;
  columns: Column[];
  week: boolean;
  onPick: (p: SlotPick) => void;
  onOpen: (a: Appointment) => void;
  onDayClick?: (date: string) => void;
  onBlockClick: (b: Block) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const providers = useMemo(() => new Map(data.providers.map((p) => [p.id, p])), [data.providers]);

  // Faixa de horas visível: do primeiro expediente ao último (mínimo 8h–20h)
  const [from, to] = useMemo(() => {
    let lo = 8 * 60;
    let hi = 20 * 60;
    for (const c of columns)
      for (const id of c.providerIds)
        for (const [s, e] of providers.get(id)?.hours[c.date] ?? []) {
          lo = Math.min(lo, s);
          hi = Math.max(hi, e);
        }
    for (const a of data.appointments) {
      lo = Math.min(lo, a.startMin);
      hi = Math.max(hi, a.endMin);
    }
    return [Math.floor(lo / 60) * 60, Math.min(24 * 60, Math.ceil(hi / 60) * 60)];
  }, [columns, providers, data.appointments]);

  const height = (to - from) * PX;
  const [nowMin, setNowMin] = useState(data.nowMin);
  useEffect(() => {
    setNowMin(data.nowMin);
    const t = setInterval(() => setNowMin((m) => m + 1), 60_000);
    return () => clearInterval(t);
  }, [data.nowMin]);

  // Rola até "agora" (ou o começo do expediente) ao abrir
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const target = data.dates.includes(data.today) ? nowMin - 60 : from;
    el.scrollTo({ top: Math.max(0, (target - from) * PX), behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.dates.join(), from]);

  const [ghost, setGhost] = useState<{ col: string; min: number } | null>(null);
  const minuteAt = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const m = from + (e.clientY - r.top) / PX;
    return Math.max(from, Math.min(to - 15, Math.floor(m / 15) * 15));
  };

  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  const colMin = week ? 118 : 170;

  return (
    <div ref={scroller} className="ag-scroll rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_#0000000a]">
      <div className="ag-grid" style={{ gridTemplateColumns: `58px repeat(${columns.length}, minmax(${colMin}px, 1fr))`, ["--hour" as string]: `${HOUR_PX}px` }}>
        {/* Cabeçalho */}
        <div className="ag-corner" />
        {columns.map((c) => {
          const count = data.appointments.filter((a) => a.date === c.date && c.providerIds.includes(a.providerId) && a.status !== "CANCELED").length;
          const Tag = week ? "button" : "div";
          return (
            <Tag
              key={c.key}
              className={`ag-head flex items-center gap-2.5 px-3 py-3 text-left ${week ? "hover:bg-zinc-50" : ""}`}
              onClick={week ? () => onDayClick?.(c.date) : undefined}
            >
              {c.color ? (
                <span className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white shadow-sm" style={{ backgroundColor: c.color }}>
                  {initials(c.title)}
                </span>
              ) : (
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold ${c.isToday ? "bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2)] text-[var(--brand-ink)]" : "bg-zinc-100 text-zinc-700"}`}>
                  {c.date.slice(8)}
                </span>
              )}
              <div className="min-w-0">
                <p className={`truncate text-sm font-semibold ${c.isToday ? "text-[var(--brand)]" : "text-zinc-900"}`}>{c.title}</p>
                <p className="truncate text-[11px] text-zinc-500">{count} {count === 1 ? "atendimento" : "atendimentos"}</p>
              </div>
            </Tag>
          );
        })}

        {/* Coluna de horas */}
        <div className="ag-timecol relative" style={{ height }}>
          {hours.map((h, i) => (i === 0 ? null : <span key={h} className="ag-hour-label" style={{ top: (h - from) * PX }}>{minutesToHHMM(h)}</span>))}
        </div>

        {/* Colunas */}
        {columns.map((c, ci) => {
          const intervals = c.providerIds.flatMap((id) => providers.get(id)?.hours[c.date] ?? []).sort((a, b) => a[0] - b[0]);
          // faixas fora do expediente (complemento dos intervalos)
          const off: [number, number][] = [];
          let cursor = from;
          for (const [s, e] of intervals) {
            if (s > cursor) off.push([cursor, Math.min(s, to)]);
            cursor = Math.max(cursor, e);
          }
          if (cursor < to) off.push([cursor, to]);
          const dayAppts = data.appointments.filter((a) => a.date === c.date && c.providerIds.includes(a.providerId));
          // Na semana, cada profissional tem sempre a mesma faixa da coluna (fica fácil seguir alguém com o olho)
          const appts: Placed[] = week
            ? dayAppts.map((a) => ({ ...a, lane: c.providerIds.indexOf(a.providerId), lanes: c.providerIds.length }))
            : placeInLanes(dayAppts);
          const blocks = data.blocks.filter((b) => c.providerIds.includes(b.providerId)).map((b) => ({ b, r: blockRange(b, c.date) })).filter((x) => x.r && x.r[1] > from && x.r[0] < to);
          const showNow = c.date === data.today && nowMin >= from && nowMin <= to;

          return (
            <div
              key={c.key}
              className="ag-col"
              style={{ height }}
              onMouseMove={(e) => {
                if ((e.target as HTMLElement).closest(".ag-card, .ag-block")) return setGhost(null);
                setGhost({ col: c.key, min: minuteAt(e) });
              }}
              onMouseLeave={() => setGhost(null)}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest(".ag-card, .ag-block")) return;
                onPick({ date: c.date, startMin: minuteAt(e), providerId: c.providerIds.length === 1 ? c.providerIds[0] : undefined });
              }}
            >
              {off.map(([s, e]) => (
                <div key={s} className="ag-off" style={{ top: (s - from) * PX, height: (e - s) * PX }} />
              ))}
              <div className="lines" />
              {blocks.map(({ b, r }) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onBlockClick(b)}
                  className="ag-block"
                  title="Bloqueado: toque para liberar"
                  style={{ top: (Math.max(r![0], from) - from) * PX + 1, height: Math.max(18, (Math.min(r![1], to) - Math.max(r![0], from)) * PX - 2) }}
                >
                  <Lock size={11} className="mt-px shrink-0" /> {b.reason || "Bloqueado"}
                  {week && ` · ${providers.get(b.providerId)?.name.split(" ")[0] ?? ""}`}
                </button>
              ))}
              {ghost?.col === c.key && (
                <div className="ag-ghost" style={{ top: (ghost.min - from) * PX, height: 30 * PX }}>
                  + {minutesToHHMM(ghost.min)}
                </div>
              )}
              {appts.map((a, i) => {
                const p = providers.get(a.providerId);
                const color = week ? (p?.color ?? a.service.color) : a.service.color;
                const h = Math.max(22, (a.endMin - a.startMin) * PX - 3);
                const narrow = a.lanes > 1;
                const tiny = h < 34;
                const tall = h >= 62 && !narrow;
                const dim = focusService && focusService !== a.service.id;
                const Icon = a.status === "DONE" ? CheckCircle2 : a.status === "CONFIRMED" ? CircleCheck : a.status === "NO_SHOW" ? CircleAlert : a.status === "CANCELED" ? Ban : null;
                const marks = (
                  <>
                    {Icon && <Icon size={11} className={`shrink-0 ${a.status === "NO_SHOW" ? "text-amber-600" : a.status === "CANCELED" ? "text-red-500" : "text-emerald-600"}`} />}
                    {a.status === "DONE" && a.paidCents < a.priceCents - a.discountCents && <span title="A receber" className="shrink-0 rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-700">$</span>}
                    {a.online && <span title="Marcado pelo cliente (online)" className="shrink-0 rounded bg-sky-100 px-1 text-[9px] font-bold text-sky-700">ONLINE</span>}
                  </>
                );
                // faixa estreita (semana): só a 1ª palavra ("Corte", "Barba", "Pigmentação"…)
                const pill = (
                  <span className={`svc-pill ${narrow ? "sm" : ""}`} style={{ "--s": a.service.color, color: readableOn(a.service.color) } as CSSProperties}>
                    {narrow ? a.service.name.split(" ")[0] : a.service.name}
                  </span>
                );
                return (
                  <motion.button
                    key={a.id}
                    type="button"
                    layout
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: dim ? 0.22 : a.status === "CANCELED" ? 0.65 : 1, scale: 1 }}
                    transition={{ delay: Math.min(ci * 0.03 + i * 0.025, 0.4), type: "spring", stiffness: 380, damping: 28 }}
                    onClick={() => onOpen(a)}
                    title={`${minutesToHHMM(a.startMin)}–${minutesToHHMM(a.endMin)} · ${a.service.name} · ${a.client.name}${p ? ` · ${p.name}` : ""}`}
                    className={`ag-card ${a.status === "CANCELED" ? "canceled" : ""} ${a.status === "DONE" ? "done" : ""}`}
                    style={{
                      "--c": color,
                      top: (a.startMin - from) * PX + 1.5,
                      height: h,
                      left: `calc(${(a.lane / a.lanes) * 100}% + 4px)`,
                      width: `calc(${100 / a.lanes}% - 8px)`,
                      right: "auto",
                    } as CSSProperties}
                  >
                    {tiny ? (
                      // 15 min: tudo numa linha
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="time shrink-0">{minutesToHHMM(a.startMin)}</span>
                        {pill}
                        {!narrow && <span className="name min-w-0 truncate">{a.client.name}</span>}
                        {marks}
                      </div>
                    ) : narrow ? (
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="time flex items-center gap-1">{minutesToHHMM(a.startMin)}{marks}</span>
                        {pill}
                        {h >= 58 && <span className="name truncate">{a.client.name.split(" ")[0]}</span>}
                      </div>
                    ) : tall ? (
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="time flex items-center gap-1">{minutesToHHMM(a.startMin)} – {minutesToHHMM(a.endMin)}{marks}</span>
                        <span className="flex">{pill}</span>
                        <span className="name truncate">{a.client.name}</span>
                        {week && p && <span className="svc truncate">com {p.name.split(" ")[0]}</span>}
                      </div>
                    ) : (
                      // 30–45 min: horário + serviço em cima, cliente embaixo
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="time shrink-0">{minutesToHHMM(a.startMin)}</span>
                          {pill}
                          {marks}
                        </span>
                        <span className="name truncate">{a.client.name}{week && p ? <span className="svc"> · {p.name.split(" ")[0]}</span> : null}</span>
                      </div>
                    )}
                  </motion.button>
                );
              })}
              {showNow && (
                <div className="ag-now" style={{ top: (nowMin - from) * PX }}>
                  {ci === 0 && <span className="absolute -top-[9px] -left-[52px] rounded-md bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums">{minutesToHHMM(nowMin)}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function weekColumns(data: AgendaData, providerIds: string[]): Column[] {
  return data.dates.map((d) => ({
    key: d,
    date: d,
    providerIds,
    title: `${WEEKDAYS_SHORT[weekdayOf(d)]} ${d.slice(8)}/${d.slice(5, 7)}`,
    isToday: d === data.today,
  }));
}
