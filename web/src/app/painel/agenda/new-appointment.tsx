"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, Check, Clock, Lock, Moon, Phone, Search, Sun, Sunrise, UserPlus, X } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { formatPhone } from "@/lib/documents";
import { addDays, formatDateLong, formatMoney, hhmmToMinutes, minutesToHHMM } from "@/lib/time";
import { Btn, Drawer, Label, PInput, Switch } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";
import { initials, type AgendaData } from "./types";
import type { SlotPick } from "./agenda-grid";
import type { BlockStart } from "./block-form";

type ClientOpt = { id: string; name: string; phone: string | null; visits?: number };
type Avail = { providers: { providerId: string; name: string; color: string; slots: number[] }[] };

export function NewAppointment({ open, pick, data, presetClient, onClose, onCreated, onBlock }: {
  open: boolean;
  pick: SlotPick | null;
  data: AgendaData;
  presetClient?: ClientOpt | null;
  onClose: () => void;
  onCreated: (msg: string) => void;
  onBlock: (start: BlockStart) => void;
}) {
  return (
    <Drawer open={open} onClose={onClose} title="Novo agendamento" subtitle="Cliente, serviço e horário. Pronto.">
      {open && <Form key={`${pick?.date}-${pick?.startMin}-${pick?.providerId}-${presetClient?.id}`} pick={pick} data={data} presetClient={presetClient ?? null} onClose={onClose} onCreated={onCreated} onBlock={onBlock} />}
    </Drawer>
  );
}

function Form({ pick, data, presetClient, onClose, onCreated, onBlock }: { pick: SlotPick | null; data: AgendaData; presetClient: ClientOpt | null; onClose: () => void; onCreated: (msg: string) => void; onBlock: (start: BlockStart) => void }) {
  const [client, setClient] = useState<ClientOpt | null>(presetClient);
  const [newClient, setNewClient] = useState<{ name: string; phone: string } | null>(null);
  const [serviceId, setServiceId] = useState<string>("");
  const [providerId, setProviderId] = useState<string>(pick?.providerId ?? "");
  const [date, setDate] = useState(pick?.date ?? data.today);
  const [startMin, setStartMin] = useState<number | null>(pick?.startMin ?? null);
  const [outside, setOutside] = useState(false);
  const [notes, setNotes] = useState("");
  const [avail, setAvail] = useState<Avail | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const service = data.services.find((s) => s.id === serviceId);
  const providers = data.providers.filter((p) => !service || service.providerIds.includes(p.id));

  // Se o profissional escolhido não faz o serviço, limpa
  useEffect(() => {
    if (service && providerId && !service.providerIds.includes(providerId)) setProviderId("");
  }, [service, providerId]);

  useEffect(() => {
    if (!serviceId) return setAvail(null);
    let alive = true;
    setLoadingSlots(true);
    const q = new URLSearchParams({ date, serviceId, ...(providerId ? { providerId } : {}) });
    apiGet<Avail>(`/api/agenda/availability?${q}`)
      .then((r) => alive && setAvail(r))
      .catch(() => alive && setAvail({ providers: [] }))
      .finally(() => alive && setLoadingSlots(false));
    return () => {
      alive = false;
    };
  }, [date, serviceId, providerId]);

  const slots = useMemo(() => {
    if (!avail) return [];
    if (providerId) return avail.providers.find((p) => p.providerId === providerId)?.slots ?? [];
    return [...new Set(avail.providers.flatMap((p) => p.slots))].sort((a, b) => a - b);
  }, [avail, providerId]);

  // Com "qualquer profissional", escolhe quem está livre no horário (o primeiro da lista)
  const effectiveProvider = providerId || (startMin !== null ? avail?.providers.find((p) => p.slots.includes(startMin))?.providerId : undefined) || "";
  const slotOk = startMin !== null && (outside || slots.includes(startMin));

  async function submit() {
    if (!service || startMin === null || !effectiveProvider) return;
    setError("");
    setSaving(true);
    try {
      await api("/api/agenda/appointments", {
        providerId: effectiveProvider,
        serviceId: service.id,
        date,
        startMin,
        ...(client ? { clientId: client.id } : { newClient: { name: newClient!.name, phone: newClient!.phone } }),
        notes,
        outsideHours: outside,
      });
      const who = data.providers.find((p) => p.id === effectiveProvider)?.name.split(" ")[0];
      onCreated(`${client?.name ?? newClient?.name} marcado às ${minutesToHHMM(startMin)} com ${who}`);
    } catch (err) {
      const e = err as ApiClientError;
      setError(e.message);
      if (e.data?.conflict) setStartMin(null);
    } finally {
      setSaving(false);
    }
  }

  const ready = Boolean((client || (newClient && newClient.name.trim().length >= 2)) && service && slotOk && effectiveProvider);
  const groups = [
    { label: "Manhã", icon: Sunrise, list: slots.filter((s) => s < 12 * 60) },
    { label: "Tarde", icon: Sun, list: slots.filter((s) => s >= 12 * 60 && s < 18 * 60) },
    { label: "Noite", icon: Moon, list: slots.filter((s) => s >= 18 * 60) },
  ].filter((g) => g.list.length);

  return (
    <div className="space-y-6 pb-2">
      {pick && (
        <button
          type="button"
          onClick={() => onBlock({ date, startMin: startMin ?? undefined, providerId: providerId || undefined })}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50"
        >
          <Lock size={15} /> Só bloquear {startMin !== null ? `às ${minutesToHHMM(startMin)}` : "este horário"}
        </button>
      )}

      <Step n={1} title="Cliente" done={Boolean(client || newClient?.name)}>
        <ClientPicker client={client} newClient={newClient} onPick={(c) => { setClient(c); setNewClient(null); }} onNew={(n) => { setNewClient(n); setClient(null); }} />
      </Step>

      <Step n={2} title="Serviço" done={Boolean(service)}>
        {data.services.length === 0 ? (
          <p className="text-sm text-amber-600">Nenhum serviço cadastrado. Cadastre em Serviços.</p>
        ) : (
          <div className="grid gap-2">
            {data.services.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => { setServiceId(s.id); setStartMin((m) => (m !== null && pick ? m : null)); }}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${serviceId === s.id ? "border-[var(--brand)] bg-[var(--brand)]/5 ring-4 ring-[var(--brand)]/10" : "border-zinc-200 hover:border-zinc-300"}`}
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-zinc-900">{s.name}</span>
                  <span className="text-xs text-zinc-500"><Clock size={11} className="mr-0.5 inline" /> {s.durationMin} min</span>
                </span>
                <span className="text-sm font-bold text-zinc-900">{formatMoney(s.priceCents)}</span>
              </button>
            ))}
          </div>
        )}
      </Step>

      <Step n={3} title="Profissional" done={Boolean(effectiveProvider)}>
        <div className="flex flex-wrap gap-2">
          {data.me.canSeeAll && providers.length > 1 && (
            <Chip on={!providerId} onClick={() => setProviderId("")}>Qualquer um</Chip>
          )}
          {providers.map((p) => (
            <Chip key={p.id} on={providerId === p.id} onClick={() => setProviderId(p.id)}>
              <span className="grid size-6 place-items-center rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: p.color }}>{initials(p.name)}</span>
              {p.name.split(" ")[0]}
            </Chip>
          ))}
        </div>
      </Step>

      <Step n={4} title="Dia e horário" done={slotOk}>
        <div className="flex flex-wrap items-center gap-2">
          <Chip on={date === data.today} onClick={() => setDate(data.today)}>Hoje</Chip>
          <Chip on={date === addDays(data.today, 1)} onClick={() => setDate(addDays(data.today, 1))}>Amanhã</Chip>
          <PInput type="date" value={date} min={data.today} onChange={(e) => e.target.value && setDate(e.target.value)} className="!h-9 !w-auto" />
        </div>
        <p className="mt-2 text-xs text-zinc-500 first-letter:uppercase">{formatDateLong(date)}</p>

        {!service ? (
          <p className="mt-3 text-sm text-zinc-400">Escolha o serviço para ver os horários livres.</p>
        ) : loadingSlots ? (
          <div className="mt-3 grid grid-cols-4 gap-2">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-[38px] animate-pulse rounded-[11px] bg-zinc-100" />)}
          </div>
        ) : groups.length === 0 && !outside ? (
          <div className="mt-3 rounded-xl bg-zinc-50 p-4 text-center text-sm text-zinc-500">
            <CalendarClock className="mx-auto mb-1 text-zinc-400" size={20} />
            Sem horários livres nesse dia. Tente outra data{providerId ? " ou outro profissional" : ""}.
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {groups.map((g) => (
              <div key={g.label}>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-500"><g.icon size={13} /> {g.label}</p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {g.list.map((s, i) => (
                    <button key={s} type="button" onClick={() => { setStartMin(s); setOutside(false); }} className={`ag-slot ag-pop ${startMin === s && !outside ? "on" : ""}`} style={{ animationDelay: `${Math.min(i * 18, 300)}ms` }}>
                      {minutesToHHMM(s)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {data.me.canSeeAll && service && (
          <div className="mt-4 rounded-xl border border-dashed border-zinc-300 p-3">
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>
                <span className="font-semibold text-zinc-900">Encaixe fora do expediente</span>
                <span className="block text-xs text-zinc-500">Nunca deixa marcar em cima de outro cliente.</span>
              </span>
              <Switch checked={outside} onChange={(v) => { setOutside(v); if (!v && startMin !== null && !slots.includes(startMin)) setStartMin(null); }} />
            </label>
            {outside && (
              <input
                type="time"
                step={300}
                value={startMin !== null ? minutesToHHMM(startMin) : ""}
                onChange={(e) => setStartMin(hhmmToMinutes(e.target.value))}
                className="mt-3 h-10 rounded-xl border border-zinc-200 px-3 text-sm font-semibold tabular-nums outline-none focus:border-[var(--brand)]"
              />
            )}
          </div>
        )}
      </Step>

      <label className="block">
        <Label hint="opcional">Observações</Label>
        <PInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: prefere máquina 2 na lateral" maxLength={500} />
      </label>

      {error && <TsAlert tone="danger">{error}</TsAlert>}

      <div className="sticky bottom-0 -mx-6 border-t border-zinc-100 bg-white/90 px-6 pt-4 backdrop-blur">
        <AnimatePresence>
          {service && startMin !== null && (
            <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-3 text-sm text-zinc-600">
              <strong className="text-zinc-900">{service.name}</strong> · {minutesToHHMM(startMin)}–{minutesToHHMM(startMin + service.durationMin)}
              {effectiveProvider && ` com ${data.providers.find((p) => p.id === effectiveProvider)?.name.split(" ")[0]}`} · <strong className="text-zinc-900">{formatMoney(service.priceCents)}</strong>
            </motion.p>
          )}
        </AnimatePresence>
        <div className="flex gap-2">
          <Btn onClick={submit} loading={saving} disabled={!ready} className="flex-1"><Check size={16} /> Agendar</Btn>
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-zinc-900">
        <span className={`grid size-6 place-items-center rounded-full text-[11px] transition ${done ? "bg-emerald-500 text-white" : "bg-zinc-100 text-zinc-500"}`}>
          {done ? <Check size={13} strokeWidth={3} /> : n}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium transition ${on ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 text-zinc-700 hover:border-zinc-300"} has-[span]:pl-1.5`}
    >
      {children}
    </button>
  );
}

function ClientPicker({ client, newClient, onPick, onNew }: {
  client: ClientOpt | null;
  newClient: { name: string; phone: string } | null;
  onPick: (c: ClientOpt | null) => void;
  onNew: (n: { name: string; phone: string } | null) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ClientOpt[]>([]);
  const [focus, setFocus] = useState(false);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      apiGet<{ clients: ClientOpt[] }>(`/api/clients?q=${encodeURIComponent(q)}`)
        .then((r) => alive && setResults(r.clients))
        .catch(() => {});
    }, 180);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);

  if (client) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5">
        <span className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2)] text-xs font-bold text-white">{initials(client.name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-zinc-900">{client.name}</p>
          <p className="text-xs text-zinc-500">{client.phone ? formatPhone(client.phone) : "Sem telefone"}{client.visits ? ` · ${client.visits} visita(s)` : ""}</p>
        </div>
        <button onClick={() => onPick(null)} aria-label="Trocar cliente" className="grid size-8 place-items-center rounded-lg text-zinc-400 hover:bg-white hover:text-zinc-900"><X size={15} /></button>
      </div>
    );
  }

  if (newClient) {
    return (
      <div className="space-y-2 rounded-xl border border-[var(--brand)]/30 bg-[var(--brand)]/5 p-3">
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--brand)]">
          <span className="inline-flex items-center gap-1"><UserPlus size={13} /> Cliente novo</span>
          <button onClick={() => onNew(null)} className="text-zinc-500 hover:text-zinc-900">Buscar existente</button>
        </div>
        <PInput value={newClient.name} onChange={(e) => onNew({ ...newClient, name: e.target.value })} placeholder="Nome do cliente" maxLength={120} autoFocus />
        <div className="relative">
          <Phone size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
          <PInput value={newClient.phone} onChange={(e) => onNew({ ...newClient, phone: formatPhone(e.target.value) })} placeholder="WhatsApp (opcional)" inputMode="tel" className="pl-9" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <Search size={16} className="pointer-events-none absolute top-[22px] left-3 -translate-y-1/2 text-zinc-400" />
      <PInput value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} placeholder="Buscar por nome ou telefone" className="pl-9" autoFocus />
      <AnimatePresence>
        {focus && (
          <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="absolute inset-x-0 top-12 z-10 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl">
            {results.map((c) => (
              <li key={c.id}>
                <button onMouseDown={() => onPick(c)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-zinc-50">
                  <span className="grid size-8 place-items-center rounded-full bg-zinc-100 text-[11px] font-bold text-zinc-600">{initials(c.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-zinc-900">{c.name}</span>
                    <span className="text-xs text-zinc-500">{c.phone ? formatPhone(c.phone) : "Sem telefone"}</span>
                  </span>
                  {!!c.visits && <span className="text-[11px] text-zinc-400">{c.visits}×</span>}
                </button>
              </li>
            ))}
            <li>
              <button onMouseDown={() => onNew({ name: /\d/.test(q) ? "" : q, phone: /\d/.test(q) ? formatPhone(q) : "" })} className="flex w-full items-center gap-2 border-t border-zinc-100 px-3 py-2.5 text-left text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand)]/5">
                <UserPlus size={15} /> {q ? `Cadastrar “${q}”` : "Cadastrar cliente novo"}
              </button>
            </li>
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
