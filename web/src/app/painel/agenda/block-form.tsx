"use client";

import { useState } from "react";
import { Ban, Check, Lock, MessageCircle, TriangleAlert } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { DAY_END, blockPresets, cancelMessage, nextQuarter, whatsappLink } from "@/lib/agenda-shared";
import { formatDateLong, hhmmToMinutes, minutesToHHMM } from "@/lib/time";
import { Btn, Label, PInput, PSelect } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";

type Conflict = { id: string; client: string; phone: string | null; service: string; date: string; startMin: number; paid: boolean };
type Result = { canceled: Conflict[]; kept: Conflict[] };

export type BlockStart = { date?: string; startMin?: number; providerId?: string };

const REASONS = ["Almoço", "Compromisso", "Médico", "Folga", "Férias"];

/** Formulário de bloqueio, usado na Agenda e em Horários da equipe. */
export function BlockForm({ providers, today, nowMin, initial, companyName, bookingPath, onSaved, onClose }: {
  providers: { id: string; name: string }[];
  today: string;
  nowMin: number;
  initial?: BlockStart | null;
  companyName: string;
  bookingPath: string | null;
  /** chamado assim que grava, para a tela atrás se atualizar */
  onSaved: () => void;
  onClose: (msg?: string) => void;
}) {
  const firstDate = initial?.date && initial.date >= today ? initial.date : today;
  const firstStart = initial?.startMin ?? nextQuarter(nowMin);
  const [providerId, setProviderId] = useState(providers.find((p) => p.id === initial?.providerId)?.id ?? providers[0]?.id ?? "");
  const [allDay, setAllDay] = useState(false);
  const [date, setDate] = useState(firstDate);
  const [endDate, setEndDate] = useState(firstDate);
  const [start, setStart] = useState(firstStart);
  const [end, setEnd] = useState(Math.min(firstStart + 60, DAY_END));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<"ask" | "keep" | "cancel" | null>(null);
  const [conflicts, setConflicts] = useState<Conflict[] | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  // mudou o período: a lista de conflitos antiga não vale mais
  const changed = <T,>(set: (v: T) => void) => (v: T) => {
    setConflicts(null);
    setError("");
    set(v);
  };

  async function save(onConflict: "ask" | "keep" | "cancel") {
    setError("");
    setSaving(onConflict);
    try {
      const r = await api<Result>("/api/agenda/blocks", {
        providerId,
        date,
        endDate: allDay ? endDate : date,
        startMin: allDay ? 0 : start,
        endMin: allDay ? DAY_END : end,
        reason,
        onConflict,
      });
      onSaved();
      if (r.canceled.length) setResult(r);
      else onClose("Horário bloqueado");
    } catch (err) {
      const e = err as ApiClientError;
      const list = e.data?.conflicts as Conflict[] | undefined;
      if (list) setConflicts(list);
      else setError(e.message);
    } finally {
      setSaving(null);
    }
  }

  if (result) {
    return (
      <div className="space-y-4">
        <TsAlert tone="ok">Horário bloqueado. {result.canceled.length === 1 ? "1 atendimento foi cancelado" : `${result.canceled.length} atendimentos foram cancelados`}.</TsAlert>
        <p className="text-sm text-zinc-600">Avise cada cliente. A mensagem já vai pronta no WhatsApp.</p>
        <ul className="space-y-2">
          {result.canceled.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3 py-2.5">
              <ConflictText c={c} />
              {c.phone ? (
                <a
                  href={whatsappLink(c.phone, cancelMessage({ ...c, company: companyName, bookingUrl: bookingPath ? `${window.location.origin}${bookingPath}` : null }))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#25d366] px-3 text-xs font-semibold text-white"
                >
                  <MessageCircle size={14} /> Avisar
                </a>
              ) : (
                <span className="text-xs text-zinc-400">Sem telefone</span>
              )}
            </li>
          ))}
        </ul>
        {result.kept.length > 0 && (
          <TsAlert tone="danger">Não foram cancelados porque já têm pagamento: {result.kept.map((c) => c.client).join(", ")}. Estorne no Financeiro antes.</TsAlert>
        )}
        <Btn onClick={() => onClose("Horário bloqueado")} className="w-full"><Check size={16} /> Concluir</Btn>
      </div>
    );
  }

  const invalid = !providerId || (allDay ? endDate < date : end <= start);

  return (
    <div className="space-y-4">
      {providers.length > 1 && (
        <label className="block">
          <Label>Profissional</Label>
          <PSelect value={providerId} onChange={(e) => changed(setProviderId)(e.target.value)}>
            {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </PSelect>
        </label>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Chip on={!allDay} onClick={() => changed(setAllDay)(false)}>Algumas horas</Chip>
        <Chip on={allDay} onClick={() => changed(setAllDay)(true)}>Dia inteiro / férias</Chip>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className={allDay ? "" : "col-span-2"}>
          <Label>{allDay ? "De" : "Dia"}</Label>
          <PInput type="date" value={date} min={today} onChange={(e) => { if (!e.target.value) return; changed(setDate)(e.target.value); if (!allDay || e.target.value > endDate) setEndDate(e.target.value); }} />
        </label>
        {allDay ? (
          <label>
            <Label>Até</Label>
            <PInput type="date" value={endDate < date ? date : endDate} min={date} onChange={(e) => e.target.value && changed(setEndDate)(e.target.value)} />
          </label>
        ) : (
          <>
            <label>
              <Label>Das</Label>
              <PInput type="time" step={300} value={minutesToHHMM(start)} onChange={(e) => { const v = hhmmToMinutes(e.target.value); if (v !== null) changed(setStart)(v); }} />
            </label>
            <label>
              <Label>Até</Label>
              <PInput type="time" step={300} value={minutesToHHMM(end)} onChange={(e) => { const v = hhmmToMinutes(e.target.value); if (v !== null) changed(setEnd)(v); }} />
            </label>
          </>
        )}
      </div>

      {!allDay && (
        <div className="flex flex-wrap gap-2">
          {blockPresets(start).map((p) => (
            <Chip key={p.label} on={start === p.startMin && end === p.endMin} onClick={() => { changed(setStart)(p.startMin); setEnd(p.endMin); }}>{p.label}</Chip>
          ))}
        </div>
      )}

      <div>
        <label className="block">
          <Label hint="opcional">Motivo</Label>
          <PInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: dentista" maxLength={120} />
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          {REASONS.map((r) => <Chip key={r} on={reason === r} onClick={() => setReason(reason === r ? "" : r)}>{r}</Chip>)}
        </div>
      </div>

      {error && <TsAlert tone="danger">{error}</TsAlert>}

      {conflicts ? (
        <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-amber-800"><TriangleAlert size={16} /> Já tem cliente marcado nesse período</p>
          <ul className="space-y-1.5">
            {conflicts.map((c) => <li key={c.id} className="rounded-lg bg-white px-3 py-2"><ConflictText c={c} /></li>)}
          </ul>
          {conflicts.some((c) => !c.paid) && (
            <Btn variant="danger" onClick={() => save("cancel")} loading={saving === "cancel"} disabled={saving !== null} className="w-full">
              <Ban size={15} /> Bloquear e cancelar esses horários
            </Btn>
          )}
          {conflicts.some((c) => c.paid) && <p className="text-xs text-amber-800">Horários pagos não são cancelados: estorne antes no Financeiro.</p>}
          <Btn variant="secondary" onClick={() => save("keep")} loading={saving === "keep"} disabled={saving !== null} className="w-full">
            <Lock size={15} /> Bloquear e manter os clientes
          </Btn>
        </div>
      ) : (
        <div className="flex gap-2">
          <Btn onClick={() => save("ask")} loading={saving === "ask"} disabled={invalid} className="flex-1"><Lock size={15} /> Bloquear</Btn>
          <Btn variant="secondary" onClick={() => onClose()}>Voltar</Btn>
        </div>
      )}
    </div>
  );
}

function ConflictText({ c }: { c: Conflict }) {
  return (
    <div className="min-w-0 text-sm">
      <p className="truncate font-semibold text-zinc-900">{c.client}{c.paid ? " · pago" : ""}</p>
      <p className="truncate text-xs text-zinc-500">{formatDateLong(c.date)} às {minutesToHHMM(c.startMin)} · {c.service}</p>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex h-9 items-center justify-center rounded-full border px-3 text-sm font-medium transition ${on ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"}`}
    >
      {children}
    </button>
  );
}
