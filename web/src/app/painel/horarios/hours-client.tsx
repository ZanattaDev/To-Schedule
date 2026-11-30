"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CalendarOff, Check, Copy, Coffee, Plus, Trash2, X, Clock3 } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { WEEKDAYS, formatDateLong, hhmmToMinutes, minutesToHHMM } from "@/lib/time";
import { Btn, Card, ColorPicker, Label, PInput, PageHeader, Switch } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";

type Interval = { weekday: number; startMin: number; endMin: number };
type Block = { id: string; date: string; startMin: number; endDate: string; endMin: number; reason: string | null };
type Member = { id: string; name: string; role: string; isProvider: boolean; color: string; hours: Interval[]; blocks: Block[] };

// Segunda primeiro, como as pessoas pensam a semana
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const DEFAULT_DAY: [number, number][] = [[9 * 60, 12 * 60], [13 * 60, 19 * 60]];

export function HoursClient({ members, meId }: { members: Member[]; meId: string }) {
  const [selected, setSelected] = useState(members.find((m) => m.id === meId)?.id ?? members[0]?.id);
  const member = members.find((m) => m.id === selected);

  return (
    <div className="max-w-4xl">
      <PageHeader icon={<Clock3 />} title="Horários da equipe" subtitle="Expediente de cada profissional. A agenda só oferece horários dentro dele." />
      {members.length > 1 && (
        <div className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
          {members.map((m) => (
            <button
              key={m.id}
              onClick={() => setSelected(m.id)}
              className={`relative inline-flex h-11 shrink-0 items-center gap-2 rounded-full border pr-4 pl-1.5 text-sm font-medium transition ${selected === m.id ? "border-transparent text-[var(--brand-ink)]" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"}`}
            >
              {selected === m.id && <motion.span layoutId="member-pill" className="absolute inset-0 rounded-full bg-[var(--brand)] shadow-[0_8px_18px_-10px_var(--brand)]" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
              <span className="relative grid size-8 place-items-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: m.color }}>{m.name[0]}</span>
              <span className="relative">{m.name.split(" ")[0]}</span>
              {!m.isProvider && <span className="relative text-[10px] opacity-60">não atende</span>}
            </button>
          ))}
        </div>
      )}
      <AnimatePresence mode="wait">
        {member && (
          <motion.div key={member.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="space-y-5">
            <WeekEditor member={member} />
            <Blocks member={member} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WeekEditor({ member }: { member: Member }) {
  const router = useRouter();
  const [isProvider, setIsProvider] = useState(member.isProvider);
  const [color, setColor] = useState(member.color);
  const [days, setDays] = useState<Record<number, [number, number][]>>(() => {
    const out: Record<number, [number, number][]> = {};
    for (let d = 0; d < 7; d++) out[d] = member.hours.filter((h) => h.weekday === d).map((h) => [h.startMin, h.endMin]);
    return out;
  });
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const setDay = (d: number, v: [number, number][]) => setDays((x) => ({ ...x, [d]: v }));
  const copyToWeekdays = (from: number) => setDays((x) => {
    const next = { ...x };
    for (const d of [1, 2, 3, 4, 5]) next[d] = x[from].map((i) => [...i] as [number, number]);
    return next;
  });

  async function save() {
    setMsg(null);
    setLoading(true);
    try {
      const hours = Object.entries(days).flatMap(([d, list]) => list.map(([startMin, endMin]) => ({ weekday: Number(d), startMin, endMin })));
      await api("/api/agenda/hours", { membershipId: member.id, isProvider, color, hours }, "PUT");
      setMsg({ tone: "ok", text: "Horários salvos" });
      router.refresh();
    } catch (err) {
      setMsg({ tone: "danger", text: (err as ApiClientError).message });
    } finally {
      setLoading(false);
    }
  }

  const totalMin = Object.values(days).flat().reduce((t, [s, e]) => t + Math.max(0, e - s), 0);

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-zinc-900">{member.name}</h2>
          <p className="text-sm text-zinc-500">{member.role} · {Math.round(totalMin / 60)}h por semana</p>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-right">
            <span className="block font-semibold text-zinc-900">Atende clientes</span>
            <span className="text-xs text-zinc-500">Aparece como coluna na agenda</span>
          </span>
          <Switch checked={isProvider} onChange={setIsProvider} />
        </label>
      </div>

      <div className="mt-5">
        <Label>Cor na agenda</Label>
        <ColorPicker value={color} onChange={setColor} />
      </div>

      <div className="mt-6 divide-y divide-zinc-100 rounded-2xl border border-zinc-200">
        {ORDER.map((d) => {
          const list = days[d];
          const open = list.length > 0;
          return (
            <div key={d} className={`flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:px-4 ${open ? "" : "bg-zinc-50/70"}`}>
              <div className="flex w-36 items-center gap-3">
                <Switch checked={open} onChange={(v) => setDay(d, v ? DEFAULT_DAY.map((i) => [...i] as [number, number]) : [])} />
                <span className={`text-sm font-semibold ${open ? "text-zinc-900" : "text-zinc-400"}`}>{WEEKDAYS[d]}</span>
              </div>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                {!open && <span className="text-sm text-zinc-400">Folga</span>}
                <AnimatePresence initial={false}>
                  {list.map(([s, e], i) => (
                    <motion.div key={i} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="flex items-center gap-1.5">
                      {i > 0 && <Coffee size={14} className="mx-1 text-zinc-400" aria-label="pausa" />}
                      <TimeInput value={s} onChange={(v) => setDay(d, list.map((x, j) => (j === i ? [v, x[1]] : x)))} />
                      <span className="text-zinc-400">–</span>
                      <TimeInput value={e} onChange={(v) => setDay(d, list.map((x, j) => (j === i ? [x[0], v] : x)))} />
                      {list.length > 1 && (
                        <button onClick={() => setDay(d, list.filter((_, j) => j !== i))} aria-label="Remover intervalo" className="grid size-7 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-red-600">
                          <X size={14} />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
              {open && (
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      const last = list[list.length - 1][1];
                      setDay(d, [...list, [Math.min(last + 60, 23 * 60), Math.min(last + 180, 24 * 60 - 15)]]);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
                  >
                    <Plus size={13} /> Intervalo
                  </button>
                  <button onClick={() => copyToWeekdays(d)} title="Copiar para segunda a sexta" className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100">
                    <Copy size={13} /> Seg–Sex
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Btn onClick={save} loading={loading}><Check size={16} /> Salvar horários</Btn>
        {msg && <div className="flex-1"><TsAlert tone={msg.tone}>{msg.text}</TsAlert></div>}
      </div>
    </Card>
  );
}

function TimeInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <input
      type="time"
      step={900}
      value={minutesToHHMM(value)}
      onChange={(e) => {
        const v = hhmmToMinutes(e.target.value);
        if (v !== null) onChange(v);
      }}
      className="h-9 w-[104px] rounded-lg border border-zinc-200 bg-white px-2 text-sm font-medium text-zinc-900 tabular-nums outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
    />
  );
}

function Blocks({ member }: { member: Member }) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState(12 * 60);
  const [end, setEnd] = useState(13 * 60);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function add() {
    setError("");
    setLoading(true);
    try {
      await api("/api/agenda/blocks", {
        providerId: member.id,
        date,
        endDate: allDay ? endDate : date,
        startMin: allDay ? 0 : start,
        endMin: allDay ? 24 * 60 - 1 : end,
        reason,
      });
      setOpen(false);
      setReason("");
      router.refresh();
    } catch (err) {
      setError((err as ApiClientError).message);
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: string) {
    await api(`/api/agenda/blocks/${id}`, undefined, "DELETE").catch(() => {});
    router.refresh();
  }

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-zinc-900">Folgas e bloqueios</h2>
          <p className="text-sm text-zinc-500">Férias, médico, curso… nesses horários a agenda não deixa marcar.</p>
        </div>
        {!open && <Btn variant="secondary" onClick={() => setOpen(true)}><CalendarOff size={15} /> Bloquear horário</Btn>}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-5 grid gap-4 rounded-2xl bg-zinc-50 p-4 sm:grid-cols-2">
              <label className="flex items-center gap-3 text-sm font-medium text-zinc-800 sm:col-span-2">
                <Switch checked={allDay} onChange={setAllDay} /> Dia inteiro
              </label>
              <label>
                <Label>{allDay ? "De" : "Dia"}</Label>
                <PInput type="date" value={date} min={today} onChange={(e) => { setDate(e.target.value); if (e.target.value > endDate) setEndDate(e.target.value); }} />
              </label>
              {allDay ? (
                <label>
                  <Label>Até</Label>
                  <PInput type="date" value={endDate} min={date} onChange={(e) => setEndDate(e.target.value)} />
                </label>
              ) : (
                <div className="flex items-end gap-2">
                  <label><Label>Das</Label><TimeInput value={start} onChange={setStart} /></label>
                  <label><Label>Até</Label><TimeInput value={end} onChange={setEnd} /></label>
                </div>
              )}
              <label className="sm:col-span-2">
                <Label hint="opcional">Motivo</Label>
                <PInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: Férias, dentista…" maxLength={120} />
              </label>
              {error && <div className="sm:col-span-2"><TsAlert tone="danger">{error}</TsAlert></div>}
              <div className="flex gap-2 sm:col-span-2">
                <Btn onClick={add} loading={loading}>Bloquear</Btn>
                <Btn variant="ghost" onClick={() => setOpen(false)}>Cancelar</Btn>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ul className="mt-4 space-y-2">
        {member.blocks.length === 0 && !open && <li className="text-sm text-zinc-400">Nenhum bloqueio programado.</li>}
        {member.blocks.map((b) => {
          const whole = b.startMin === 0 && b.endMin >= 24 * 60 - 1;
          return (
            <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[repeating-linear-gradient(135deg,#fafafa_0_8px,#f4f4f5_8px_16px)] px-4 py-3">
              <div className="min-w-0 text-sm">
                <p className="font-medium text-zinc-900 first-letter:uppercase">
                  {formatDateLong(b.date)}
                  {b.endDate !== b.date && ` → ${formatDateLong(b.endDate)}`}
                </p>
                <p className="text-xs text-zinc-500">
                  {whole ? "Dia inteiro" : `${minutesToHHMM(b.startMin)} – ${minutesToHHMM(b.endMin)}`}
                  {b.reason && ` · ${b.reason}`}
                </p>
              </div>
              <button onClick={() => remove(b.id)} aria-label="Remover bloqueio" className="grid size-8 place-items-center rounded-lg text-zinc-400 hover:bg-white hover:text-red-600">
                <Trash2 size={15} />
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
