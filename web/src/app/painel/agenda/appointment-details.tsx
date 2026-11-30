"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, CalendarClock, CheckCircle2, CircleAlert, CircleCheck, Clock, MessageCircle, RotateCcw, Scissors, StickyNote, User, Star } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { formatPhone } from "@/lib/documents";
import { formatDateLong, formatMoney, minutesToHHMM } from "@/lib/time";
import { Btn, Drawer, PInput } from "@/components/panel/kit";
import { ChargePanel } from "@/components/panel/charge-panel";
import { methodLabel } from "@/lib/finance-shared";
import { CANCEL_REASONS, cancelMessage, whatsappLink } from "@/lib/agenda-shared";
import { TsAlert } from "@/components/auth/fields";
import { STATUS_META, initials, type AgendaData, type Appointment, type Status } from "./types";

export function AppointmentDetails({ appt, data, onClose, onChanged }: {
  appt: Appointment | null;
  data: AgendaData;
  onClose: () => void;
  onChanged: (msg: string) => void;
}) {
  return (
    <Drawer open={appt !== null} onClose={onClose} title="Atendimento" subtitle={appt ? <span className="inline-block first-letter:uppercase">{formatDateLong(appt.date)}</span> : null}>
      {appt && <Body key={appt.id} appt={appt} data={data} onChanged={onChanged} />}
    </Drawer>
  );
}

function Body({ appt, data, onChanged }: { appt: Appointment; data: AgendaData; onChanged: (msg: string) => void }) {
  const provider = data.providers.find((p) => p.id === appt.providerId);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState(appt.notes ?? "");
  const [moving, setMoving] = useState(false);
  const [charging, setCharging] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [reason, setReason] = useState("");
  const total = appt.priceCents - appt.discountCents;
  const due = total - appt.paidCents;
  const canCharge = data.me.canCharge && appt.status !== "CANCELED" && appt.status !== "NO_SHOW" && due > 0;
  const meta = STATUS_META[appt.status];
  const isPast = appt.date < data.today || (appt.date === data.today && appt.endMin <= data.nowMin);

  async function patch(body: Record<string, unknown>, msg: string, key: string) {
    setError("");
    setBusy(key);
    try {
      await api(`/api/agenda/appointments/${appt.id}`, body, "PATCH");
      onChanged(msg);
    } catch (err) {
      setError((err as ApiClientError).message);
    } finally {
      setBusy(null);
    }
  }

  const first = appt.client.name.split(" ")[0];
  const reminder = `Olá, ${first}! Passando para lembrar do seu horário de ${appt.service.name} ${appt.date === data.today ? "hoje" : `em ${formatDateLong(appt.date)}`} às ${minutesToHHMM(appt.startMin)} com ${provider?.name.split(" ")[0]}. Podemos confirmar?`;

  const open = appt.status === "SCHEDULED" || appt.status === "CONFIRMED";
  const cancelText = () =>
    cancelMessage({
      client: appt.client.name,
      service: appt.service.name,
      date: appt.date,
      startMin: appt.startMin,
      company: data.companyName,
      bookingUrl: data.bookingPath ? `${window.location.origin}${data.bookingPath}` : null,
    });

  async function cancel(notify: boolean) {
    setError("");
    setBusy(notify ? "cancel-notify" : "cancel");
    // abre a aba antes de esperar o servidor (senão o navegador bloqueia)
    const w = notify ? window.open("", "_blank") : null;
    try {
      await api(`/api/agenda/appointments/${appt.id}`, { status: "CANCELED", cancelReason: reason || undefined }, "PATCH");
      if (w) {
        w.opener = null;
        w.location.href = whatsappLink(appt.client.phone!, cancelText());
      }
      onChanged(`${first}: horário cancelado`);
    } catch (err) {
      w?.close();
      setError((err as ApiClientError).message);
    } finally {
      setBusy(null);
    }
  }

  const actions: { status: Status; label: string; icon: typeof CircleCheck; show: boolean; tone: string }[] = [
    { status: "CONFIRMED", label: "Confirmar", icon: CircleCheck, show: appt.status === "SCHEDULED", tone: "text-sky-700 bg-sky-50 hover:bg-sky-100" },
    { status: "DONE", label: "Concluir", icon: CheckCircle2, show: !data.me.canCharge && (appt.status === "SCHEDULED" || appt.status === "CONFIRMED"), tone: "text-emerald-700 bg-emerald-50 hover:bg-emerald-100" },
    { status: "NO_SHOW", label: "Faltou", icon: CircleAlert, show: (appt.status === "SCHEDULED" || appt.status === "CONFIRMED") && isPast, tone: "text-amber-700 bg-amber-50 hover:bg-amber-100" },
    { status: "SCHEDULED", label: "Reabrir", icon: RotateCcw, show: appt.status !== "SCHEDULED" && appt.status !== "CONFIRMED", tone: "text-zinc-700 bg-zinc-100 hover:bg-zinc-200" },
  ];

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl p-5 text-zinc-900" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${appt.service.color} 16%, #fff), #fff)` }}>
        <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: appt.service.color }} />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-white text-sm font-bold shadow-sm" style={{ color: appt.service.color }}>{initials(appt.client.name)}</span>
            <div>
              <p className="text-lg leading-tight font-bold">{appt.client.name}</p>
              <p className="text-sm text-zinc-600">{appt.client.phone ? formatPhone(appt.client.phone) : "Sem telefone"}</p>
              {appt.online && <p className="mt-1 inline-flex rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-700">Marcado pelo cliente no link</p>}
            </div>
          </div>
          <motion.span key={appt.status} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${meta.tone}`}>
            {meta.label}
          </motion.span>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <Info icon={Clock} label="Horário" value={`${minutesToHHMM(appt.startMin)} – ${minutesToHHMM(appt.endMin)}`} />
          <Info icon={Scissors} label="Serviço" value={appt.service.name} />
          <Info icon={User} label="Profissional" value={provider?.name ?? "—"} />
          <Info icon={CheckCircle2} label="Valor" value={formatMoney(appt.priceCents)} />
        </dl>
      </div>

      {/* Pagamento */}
      {appt.status !== "CANCELED" && appt.status !== "NO_SHOW" && (appt.paidCents > 0 || data.me.canCharge || appt.status === "DONE") && (
        <div className={`rounded-2xl border p-4 ${due <= 0 ? "border-emerald-200 bg-emerald-50/60" : "border-zinc-200"}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Pagamento</p>
              {due <= 0 ? (
                appt.coverKind ? (
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><CheckCircle2 size={15} /> Pago {appt.coverKind === "SUBSCRIPTION" ? "pela assinatura" : "com sessão do pacote"}</p>
                ) : (
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><CheckCircle2 size={15} /> Pago {formatMoney(total)} · {appt.paidMethods.map(methodLabel).join(" + ")}</p>
                )
              ) : (
                <p className="mt-0.5 text-sm font-semibold text-zinc-900">{appt.paidCents ? `Falta ${formatMoney(due)} de ${formatMoney(total)}` : appt.status === "DONE" ? `A receber ${formatMoney(due)}` : `${formatMoney(total)} ao concluir`}</p>
              )}
            </div>
            {canCharge && !charging && <Btn onClick={() => setCharging(true)}>Receber e concluir</Btn>}
          </div>
          <AnimatePresence>
            {charging && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="pt-4">
                  <ChargePanel appointmentId={appt.id} priceCents={appt.priceCents} discountCents={appt.discountCents} paidCents={appt.paidCents} onDone={(m) => onChanged(`${first}: ${m}`)} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {appt.client.phone && appt.status === "DONE" && (
        <button
          type="button"
          onClick={async () => {
            // abre a aba antes (senão o navegador bloqueia), depois põe o link
            const w = window.open("", "_blank");
            try {
              const r = await api<{ path: string }>(`/api/agenda/appointments/${appt.id}/review-link`, {});
              const msg = `Oi, ${first}! Obrigado pela visita 💛 Pode avaliar seu atendimento? Leva 10 segundos: ${window.location.origin}${r.path}`;
              if (w) w.location.href = whatsappLink(appt.client.phone!, msg);
            } catch (e) {
              w?.close();
              setError((e as ApiClientError).message);
            }
          }}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 text-sm font-semibold text-amber-800 transition hover:-translate-y-px"
        >
          <Star size={17} /> Pedir avaliação no WhatsApp
        </button>
      )}

      {appt.client.phone && open && (
        <a href={whatsappLink(appt.client.phone, reminder)} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25d366] text-sm font-semibold text-white shadow-[0_10px_22px_-12px_#25d366] transition hover:-translate-y-px">
          <MessageCircle size={17} /> Lembrar pelo WhatsApp
        </a>
      )}

      {appt.client.phone && appt.status === "CANCELED" && (
        <button
          type="button"
          onClick={() => window.open(whatsappLink(appt.client.phone!, cancelText()), "_blank", "noopener,noreferrer")}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] text-sm font-semibold text-white"
        >
          <MessageCircle size={17} /> Avisar cancelamento no WhatsApp
        </button>
      )}

      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-zinc-500 uppercase">Status</p>
        <div className="grid grid-cols-2 gap-2">
          {actions.filter((a) => a.show).map((a) => (
            <button
              key={a.status}
              disabled={busy !== null}
              onClick={() => patch({ status: a.status }, `${first}: ${STATUS_META[a.status].label.toLowerCase()}`, a.status)}
              className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition disabled:opacity-50 ${a.tone}`}
            >
              {busy === a.status ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <a.icon size={16} />}
              {a.label}
            </button>
          ))}
        </div>
      </div>

      {open &&
        (appt.paidCents > 0 ? (
          <p className="rounded-xl bg-zinc-50 p-3 text-sm text-zinc-500">Para cancelar, estorne antes o pagamento no Financeiro.</p>
        ) : !canceling ? (
          <button type="button" onClick={() => setCanceling(true)} disabled={busy !== null} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-50 text-sm font-semibold text-red-600 transition hover:bg-red-100">
            <Ban size={16} /> Cancelar horário
          </button>
        ) : (
          <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50/60 p-4">
            <p className="text-sm font-bold text-red-700">Cancelar o horário de {first}?</p>
            <div className="flex flex-wrap gap-2">
              {CANCEL_REASONS.map((r) => (
                <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(reason === r ? "" : r)} className={`h-8 rounded-full border px-3 text-xs font-semibold transition ${reason === r ? "border-red-600 bg-red-600 text-white" : "border-zinc-200 bg-white text-zinc-700"}`}>
                  {r}
                </button>
              ))}
            </div>
            <PInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo (opcional)" maxLength={120} />
            {appt.client.phone && (
              <Btn onClick={() => cancel(true)} loading={busy === "cancel-notify"} disabled={busy !== null} className="w-full">
                <MessageCircle size={16} /> Cancelar e avisar no WhatsApp
              </Btn>
            )}
            <div className="flex gap-2">
              <Btn variant="danger" onClick={() => cancel(false)} loading={busy === "cancel"} disabled={busy !== null} className="flex-1">Só cancelar</Btn>
              <Btn variant="ghost" onClick={() => setCanceling(false)} disabled={busy !== null}>Voltar</Btn>
            </div>
          </div>
        ))}

      <div>
        <button onClick={() => setMoving((v) => !v)} className="flex w-full items-center justify-between rounded-xl border border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-50">
          <span className="inline-flex items-center gap-2"><CalendarClock size={16} /> Remarcar</span>
          <span className="text-xs font-normal text-zinc-500">{moving ? "Fechar" : "Outro dia ou horário"}</span>
        </button>
        <AnimatePresence>
          {moving && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <Reschedule appt={appt} data={data} onDone={(msg) => onChanged(msg)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div>
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-zinc-500 uppercase"><StickyNote size={12} /> Observações</p>
        <div className="flex gap-2">
          <PInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Nada anotado" maxLength={500} />
          {notes !== (appt.notes ?? "") && <Btn variant="secondary" loading={busy === "notes"} onClick={() => patch({ notes }, "Observação salva", "notes")}>Salvar</Btn>}
        </div>
      </div>

      {error && <TsAlert tone="danger">{error}</TsAlert>}
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/80 px-3 py-2.5 shadow-[0_1px_2px_#0000000d]">
      <dt className="flex items-center gap-1 text-[11px] text-zinc-500"><Icon size={11} /> {label}</dt>
      <dd className="truncate font-semibold text-zinc-900">{value}</dd>
    </div>
  );
}

function Reschedule({ appt, data, onDone }: { appt: Appointment; data: AgendaData; onDone: (msg: string) => void }) {
  const [date, setDate] = useState(appt.date < data.today ? data.today : appt.date);
  const [providerId, setProviderId] = useState(appt.providerId);
  const [slots, setSlots] = useState<number[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<number | null>(null);
  const service = data.services.find((s) => s.id === appt.service.id);
  const options = data.providers.filter((p) => service?.providerIds.includes(p.id));

  useEffect(() => {
    let alive = true;
    setSlots(null);
    const q = new URLSearchParams({ date, serviceId: appt.service.id, providerId, ignore: appt.id });
    apiGet<{ providers: { slots: number[] }[] }>(`/api/agenda/availability?${q}`)
      .then((r) => alive && setSlots(r.providers[0]?.slots ?? []))
      .catch(() => alive && setSlots([]));
    return () => {
      alive = false;
    };
  }, [date, providerId, appt.id, appt.service.id]);

  async function move(startMin: number) {
    setError("");
    setSaving(startMin);
    try {
      await api(`/api/agenda/appointments/${appt.id}`, { date, startMin, providerId }, "PATCH");
      onDone(`Remarcado para ${minutesToHHMM(startMin)} · ${formatDateLong(date)}`);
    } catch (err) {
      setError((err as ApiClientError).message);
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="space-y-3 pt-3">
      <div className="flex flex-wrap gap-2">
        <PInput type="date" value={date} min={data.today} onChange={(e) => e.target.value && setDate(e.target.value)} className="!h-9 !w-auto" />
        {data.me.canSeeAll && options.length > 1 && (
          <select value={providerId} onChange={(e) => setProviderId(e.target.value)} className="h-9 rounded-xl border border-zinc-200 px-2 text-sm">
            {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
      </div>
      {slots === null ? (
        <div className="grid grid-cols-4 gap-2">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-[38px] animate-pulse rounded-[11px] bg-zinc-100" />)}</div>
      ) : slots.length === 0 ? (
        <p className="rounded-xl bg-zinc-50 p-3 text-center text-sm text-zinc-500">Sem horários livres nesse dia.</p>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {slots.map((s, i) => (
            <button key={s} onClick={() => move(s)} disabled={saving !== null} className={`ag-slot ag-pop ${saving === s ? "on" : ""}`} style={{ animationDelay: `${Math.min(i * 15, 250)}ms` }}>
              {minutesToHHMM(s)}
            </button>
          ))}
        </div>
      )}
      {error && <TsAlert tone="danger">{error}</TsAlert>}
    </div>
  );
}
