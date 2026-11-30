"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock4, Lock, Plus, Sparkles, TrendingUp, UserCheck, Users, Wallet } from "lucide-react";
import { apiGet } from "@/lib/client-api";
import { readableOn } from "@/lib/colors";
import { addDays, formatDateLong, formatMoney, startOfWeek } from "@/lib/time";
import { Btn, Card, Drawer, Empty } from "@/components/panel/kit";
import { AgendaGrid, weekColumns, type Column, type SlotPick } from "./agenda-grid";
import { NewAppointment } from "./new-appointment";
import { AppointmentDetails } from "./appointment-details";
import { BlockForm, type BlockStart } from "./block-form";
import { BlockDetails } from "./block-details";
import { initials, type AgendaData, type Appointment } from "./types";

type View = "day" | "week";

type PresetClient = { id: string; name: string; phone: string | null } | null;

export function AgendaClient({ initialDate, presetClient, startBlocking }: { initialDate: string; presetClient: PresetClient; startBlocking: boolean }) {
  const [date, setDate] = useState(initialDate);
  const [view, setView] = useState<View>("day");
  const [data, setData] = useState<AgendaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [pick, setPick] = useState<SlotPick | null>(null);
  const [creating, setCreating] = useState(Boolean(presetClient));
  const [client, setClient] = useState<PresetClient>(presetClient);
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dir, setDir] = useState(0);
  const [focusService, setFocusService] = useState<string | null>(null);
  const [blocking, setBlocking] = useState<BlockStart | null>(startBlocking ? {} : null);
  const [blockId, setBlockId] = useState<string | null>(null);
  const [showCanceled, setShowCanceled] = useState(false);

  const rangeStart = view === "week" ? startOfWeek(date) : date;

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await apiGet<AgendaData>(`/api/agenda?date=${rangeStart}&days=${view === "week" ? 7 : 1}`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [rangeStart, view]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Tira o ?cliente= / ?bloquear= da barra para um F5 não reabrir a gaveta
  useEffect(() => {
    if (presetClient || startBlocking) window.history.replaceState(null, "", "/painel/agenda");
  }, [presetClient, startBlocking]);

  // Atualiza sozinho a cada 60s (outra pessoa da recepção pode ter marcado)
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const visibleProviders = useMemo(() => (data?.providers ?? []).filter((p) => !hidden.has(p.id)), [data, hidden]);

  const columns: Column[] = useMemo(() => {
    if (!data) return [];
    if (view === "week") return weekColumns(data, visibleProviders.map((p) => p.id));
    return visibleProviders.map((p) => ({ key: p.id, date, providerIds: [p.id], title: p.name, color: p.color, isToday: date === data.today }));
  }, [data, view, visibleProviders, date]);

  const stats = useMemo(() => {
    if (!data) return null;
    const ids = new Set(visibleProviders.map((p) => p.id));
    const list = data.appointments.filter((a) => ids.has(a.providerId) && a.status !== "CANCELED");
    const booked = list.reduce((t, a) => t + (a.endMin - a.startMin), 0);
    const capacity = visibleProviders.reduce((t, p) => t + Object.values(p.hours).flat().reduce((s, [a, b]) => s + (b - a), 0), 0);
    return {
      count: list.length,
      confirmed: list.filter((a) => a.status === "CONFIRMED" || a.status === "DONE").length,
      revenue: list.filter((a) => a.status !== "NO_SHOW").reduce((t, a) => t + a.priceCents, 0),
      occupancy: capacity ? Math.round((booked / capacity) * 100) : 0,
    };
  }, [data, visibleProviders]);

  function shift(n: number) {
    setDir(n);
    setDate((d) => addDays(d, n * (view === "week" ? 7 : 1)));
  }

  const openAppt = data?.appointments.find((a) => a.id === openId) ?? null;
  const title = view === "week" ? `Semana de ${formatDateLong(rangeStart).split(",")[1]?.trim()}` : formatDateLong(date);
  const isToday = data && date === data.today;

  const openBlock = data?.blocks.find((b) => b.id === blockId) ?? null;
  const canceledCount = data?.appointments.filter((a) => a.status === "CANCELED" && visibleProviders.some((p) => p.id === a.providerId)).length ?? 0;
  // cancelados ficam escondidos para o horário aparecer livre
  const gridData = useMemo(
    () => (data && !showCanceled ? { ...data, appointments: data.appointments.filter((a) => a.status !== "CANCELED") } : data),
    [data, showCanceled],
  );

  function afterChange(msg: string) {
    setToast(msg);
    setCreating(false);
    setOpenId(null);
    setBlockId(null);
    load();
  }

  return (
    <div className="space-y-5">
      {/* Barra de topo */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="min-w-0 basis-full lg:basis-0 lg:flex-1">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.h1
              key={title}
              custom={dir}
              initial={{ opacity: 0, x: dir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -24 }}
              transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
              className="truncate text-xl font-bold tracking-tight text-zinc-900 first-letter:uppercase sm:text-2xl"
            >
              {title}
            </motion.h1>
          </AnimatePresence>
          <p className="text-sm text-zinc-500">{isToday ? "Hoje" : view === "week" ? "Visão da semana" : "Agenda do dia"}</p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1">
          <button onClick={() => shift(-1)} aria-label="Anterior" className="grid size-8 place-items-center rounded-lg text-zinc-600 hover:bg-zinc-100"><ChevronLeft size={17} /></button>
          <button onClick={() => { setDir(0); setDate(data?.today ?? initialDate); }} className="h-8 rounded-lg px-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-100">Hoje</button>
          <button onClick={() => shift(1)} aria-label="Próximo" className="grid size-8 place-items-center rounded-lg text-zinc-600 hover:bg-zinc-100"><ChevronRight size={17} /></button>
          <label className="relative grid size-8 cursor-pointer place-items-center rounded-lg text-zinc-600 hover:bg-zinc-100" title="Escolher data">
            <CalendarDays size={16} />
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Escolher data" />
          </label>
        </div>

        <div className="relative flex rounded-xl border border-zinc-200 bg-white p-1">
          {(["day", "week"] as View[]).map((v) => (
            <button key={v} onClick={() => setView(v)} className={`relative h-8 rounded-lg px-3.5 text-sm font-semibold transition ${view === v ? "text-[var(--brand-ink)]" : "text-zinc-600 hover:text-zinc-900"}`}>
              {view === v && <motion.span layoutId="view-pill" className="absolute inset-0 rounded-lg bg-[var(--brand)] shadow-[0_8px_18px_-10px_var(--brand)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{v === "day" ? "Dia" : "Semana"}</span>
            </button>
          ))}
        </div>

        <div className="flex gap-2 max-sm:ml-auto">
          <Btn variant="secondary" onClick={() => setBlocking({ date: view === "day" ? date : undefined })} disabled={!data?.providers.length}><Lock size={15} /> Bloquear</Btn>
          <Btn onClick={() => { setPick(null); setClient(null); setCreating(true); }} disabled={!data}><Plus size={16} /> Agendar</Btn>
        </div>
      </div>

      {/* Indicadores */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={CalendarDays} label={view === "week" ? "Atendimentos na semana" : "Atendimentos"} value={String(stats.count)} i={0} />
          <Stat icon={UserCheck} label="Confirmados" value={`${stats.confirmed}/${stats.count}`} i={1} />
          <Stat icon={Wallet} label="Receita prevista" value={formatMoney(stats.revenue)} i={2} />
          <Stat icon={TrendingUp} label="Ocupação" value={`${stats.occupancy}%`} i={3} bar={stats.occupancy} />
        </div>
      )}

      {/* Filtro de profissionais */}
      {data && data.me.canSeeAll && data.providers.length > 1 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {data.providers.map((p) => {
            const on = !hidden.has(p.id);
            return (
              <button
                key={p.id}
                onClick={() => setHidden((h) => {
                  const n = new Set(h);
                  if (n.has(p.id)) n.delete(p.id);
                  else if (data.providers.length - n.size > 1) n.add(p.id);
                  return n;
                })}
                className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border pr-3 pl-1 text-sm font-medium transition ${on ? "border-zinc-200 bg-white text-zinc-900 shadow-sm" : "border-dashed border-zinc-300 text-zinc-400"}`}
              >
                <span className={`grid size-7 place-items-center rounded-full text-[10px] font-bold text-white transition ${on ? "" : "opacity-40 grayscale"}`} style={{ backgroundColor: p.color }}>{initials(p.name)}</span>
                {p.name.split(" ")[0]}
              </button>
            );
          })}
        </div>
      )}

      {/* Legenda de serviços: clicar destaca só aquele serviço na agenda */}
      {data && data.services.length > 0 && (
        <div className="-mx-1 flex flex-wrap items-center gap-1.5 px-1">
          <span className="mr-1 text-xs font-semibold text-zinc-500">Serviços:</span>
          {data.services.map((s) => {
            const on = focusService === s.id;
            const off = focusService && !on;
            return (
              <button
                key={s.id}
                onClick={() => setFocusService(on ? null : s.id)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition ${on ? "border-transparent shadow-md" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"} ${off ? "opacity-45" : ""}`}
                style={on ? { backgroundColor: s.color, color: readableOn(s.color) } : undefined}
                title={on ? "Mostrar todos" : `Destacar ${s.name}`}
              >
                {!on && <span className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />}
                {s.name}
              </button>
            );
          })}
          {focusService && <button onClick={() => setFocusService(null)} className="text-xs font-semibold text-[var(--brand)] hover:underline">Mostrar todos</button>}
        </div>
      )}

      {canceledCount > 0 && (
        <button type="button" onClick={() => setShowCanceled((v) => !v)} className="text-xs font-semibold text-zinc-500 hover:text-zinc-900">
          {showCanceled ? "Esconder cancelados" : `Mostrar cancelados (${canceledCount})`}
        </button>
      )}

      {/* Grade */}
      {error ? (
        <Card className="p-6 text-sm text-red-600">{error}</Card>
      ) : loading && !data ? (
        <div className="h-[520px] animate-pulse rounded-2xl border border-zinc-200 bg-white" />
      ) : data && data.providers.length === 0 ? (
        <Empty icon={<Users size={24} />} title="Ninguém atendendo ainda" text="Defina quem atende e o expediente de cada um para a agenda aparecer." action={<Link href="/painel/horarios"><Btn>Configurar horários</Btn></Link>} />
      ) : data && data.services.length === 0 ? (
        <Empty icon={<Sparkles size={24} />} title="Cadastre seus serviços" text="Com os serviços (duração e preço), a agenda calcula os horários livres sozinha." action={<Link href="/painel/servicos"><Btn>Cadastrar serviços</Btn></Link>} />
      ) : data && gridData ? (
        <motion.div key={`${view}-${rangeStart}`} initial={{ opacity: 0, x: dir * 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
          <AgendaGrid
            data={gridData}
            columns={columns}
            week={view === "week"}
            onPick={(p) => { setPick(p); setCreating(true); }}
            onOpen={(a: Appointment) => setOpenId(a.id)}
            onDayClick={(d) => { setDate(d); setView("day"); }}
            onBlockClick={(b) => setBlockId(b.id)}
            focusService={focusService}
          />
        </motion.div>
      ) : null}

      {data && (
        <>
          <NewAppointment open={creating} pick={pick} data={data} presetClient={client} onClose={() => { setCreating(false); setClient(null); }} onCreated={(m) => { setClient(null); afterChange(m); }} onBlock={(start) => { setCreating(false); setClient(null); setBlocking(start); }} />
          <AppointmentDetails appt={openAppt} data={data} onClose={() => setOpenId(null)} onChanged={afterChange} />
          <BlockDetails block={openBlock} data={data} onClose={() => setBlockId(null)} onChanged={afterChange} />
          <Drawer open={blocking !== null && data.providers.length > 0} onClose={() => setBlocking(null)} title="Bloquear horário" subtitle="Nesse período ninguém consegue marcar.">
            {blocking && (
              <BlockForm
                providers={data.providers}
                today={data.today}
                nowMin={data.nowMin}
                initial={{ providerId: data.me.id, ...Object.fromEntries(Object.entries(blocking).filter(([, v]) => v !== undefined)) }}
                companyName={data.companyName}
                bookingPath={data.bookingPath}
                onSaved={load}
                onClose={(msg) => { setBlocking(null); if (msg) setToast(msg); }}
              />
            )}
          </Drawer>
        </>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2.5 rounded-2xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white shadow-2xl"
            role="status"
          >
            <span className="grid size-6 place-items-center rounded-full bg-emerald-500"><Clock4 size={13} /></span>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ icon: Icon, label, value, i, bar }: { icon: typeof CalendarDays; label: string; value: string; i: number; bar?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
      <Card className="p-4">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
          <span className="grid size-7 place-items-center rounded-lg bg-[var(--brand)]/10 text-[var(--brand)]"><Icon size={14} /></span>
          {label}
        </div>
        <motion.p key={value} initial={{ opacity: 0.3, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-2 text-xl font-bold tracking-tight text-zinc-900 tabular-nums">{value}</motion.p>
        {bar !== undefined && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-[var(--brand)] to-[var(--brand-2)]" initial={{ width: 0 }} animate={{ width: `${Math.min(100, bar)}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
          </div>
        )}
      </Card>
    </motion.div>
  );
}
