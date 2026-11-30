"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft, AtSign, Ban, Cake, CalendarPlus, CheckCircle2, CircleAlert, CircleCheck, Clock, Crown, Heart, Mail, MessageCircle,
  Pencil, Repeat, Scissors, Send, ShieldAlert, Sparkles, StickyNote, Trash2, TrendingUp, Wallet,
} from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { SEGMENTS, birthdayIn, relativeDays, sourceLabel, type ClientMetrics } from "@/lib/crm-shared";
import { messages, waLink } from "@/lib/crm-messages";
import { formatPhone } from "@/lib/documents";
import { formatDateLong, formatMoney, minutesToHHMM } from "@/lib/time";
import { Btn, Card, Drawer } from "@/components/panel/kit";
import { ClientDrawer, type ClientFormValues } from "@/components/panel/client-form";
import { TsAlert } from "@/components/auth/fields";
import { SegmentBadge, avatarColor, initialsOf } from "../clients-client";

type Status = "SCHEDULED" | "CONFIRMED" | "DONE" | "NO_SHOW" | "CANCELED";
type Profile = {
  client: { id: string; name: string; phone: string | null; email: string | null; birthDate: string | null; gender: string | null; instagram: string | null; source: string | null; notes: string | null; tags: string[]; marketingOptIn: boolean; createdAt: string };
  metrics: ClientMetrics;
  favorite: { service: { name: string; times: number } | null; provider: { name: string; times: number } | null };
  monthly: { month: string; cents: number }[];
  history: { id: string; date: string; startMin: number; status: Status; priceCents: number; notes: string | null; service: { name: string; color: string }; provider: { name: string; color: string } }[];
  notes: { id: string; text: string; createdAt: string; author: string | null; mine: boolean }[];
  canErase: boolean;
  today: string;
};

const STATUS: Record<Status, { label: string; icon: typeof CircleCheck; tone: string }> = {
  SCHEDULED: { label: "Agendado", icon: Clock, tone: "text-zinc-500" },
  CONFIRMED: { label: "Confirmado", icon: CircleCheck, tone: "text-sky-600" },
  DONE: { label: "Concluído", icon: CheckCircle2, tone: "text-emerald-600" },
  NO_SHOW: { label: "Faltou", icon: CircleAlert, tone: "text-amber-600" },
  CANCELED: { label: "Cancelado", icon: Ban, tone: "text-red-500" },
};
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function ClientProfile({ id, companyName, canBook }: { id: string; companyName: string; canBook: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [erasing, setErasing] = useState(false);

  const load = useCallback(() => apiGet<Profile>(`/api/clients/${id}`).then(setData).catch((e) => setError((e as Error).message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Card className="p-6 text-sm text-red-600">{error} · <Link href="/painel/clientes" className="underline">Voltar</Link></Card>;
  if (!data) return <div className="space-y-4"><div className="h-40 animate-pulse rounded-2xl bg-white" /><div className="h-64 animate-pulse rounded-2xl bg-white" /></div>;

  const { client: c, metrics: m } = data;
  const seg = SEGMENTS[m.segment];
  const today = data.today;
  const bday = birthdayIn(c.birthDate, today, 30);
  const age = c.birthDate ? Math.floor((Date.parse(today) - Date.parse(c.birthDate)) / (365.25 * 86_400_000)) : null;
  const msg = bday === 0 ? messages.birthday(c.name, companyName) : m.segment === "AT_RISK" || m.segment === "LOST" ? messages.missYou(c.name, companyName) : messages.hello(c.name, companyName);
  const maxMonth = Math.max(1, ...data.monthly.map((x) => x.cents));
  const nextIn = m.avgIntervalDays && m.daysSinceLast !== null ? m.avgIntervalDays - m.daysSinceLast : null;

  const formInitial: ClientFormValues = {
    name: c.name, phone: c.phone ?? "", email: c.email ?? "", birthDate: c.birthDate ?? "", gender: c.gender, instagram: c.instagram ?? "",
    source: c.source, notes: c.notes ?? "", tags: c.tags, marketingOptIn: c.marketingOptIn,
  };

  return (
    <div className="max-w-6xl space-y-5">
      <Link href="/painel/clientes" className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 transition hover:text-zinc-900">
        <ArrowLeft size={15} /> Clientes
      </Link>

      {/* Cabeçalho */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full opacity-[.13] blur-2xl" style={{ background: seg.color }} />
          <div className="relative flex flex-wrap items-start gap-5">
            <motion.span initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} className="grid size-20 shrink-0 place-items-center rounded-3xl text-2xl font-bold text-white shadow-lg" style={{ backgroundColor: avatarColor(c.id) }}>
              {initialsOf(c.name)}
            </motion.span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{c.name}</h1>
                <SegmentBadge segment={m.segment} />
                {bday !== null && <span className={`inline-flex h-6 items-center gap-1 rounded-full bg-pink-50 px-2.5 text-[11px] font-semibold text-pink-700 ring-1 ring-pink-200 ring-inset ${bday === 0 ? "animate-pulse" : ""}`}><Cake size={11} /> {bday === 0 ? "Aniversário hoje!" : bday === 1 ? "Aniversário amanhã" : `Aniversário em ${bday} dias`}</span>}
              </div>
              <p className="mt-1 text-sm text-zinc-500">{seg.hint} · cliente desde {new Date(c.createdAt).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-zinc-600">
                {c.phone && <span className="inline-flex items-center gap-1.5"><MessageCircle size={14} className="text-zinc-400" /> {formatPhone(c.phone)}</span>}
                {c.email && <span className="inline-flex items-center gap-1.5"><Mail size={14} className="text-zinc-400" /> {c.email}</span>}
                {c.instagram && <a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-[var(--brand)]"><AtSign size={14} className="text-zinc-400" /> {c.instagram}</a>}
                {c.birthDate && <span className="inline-flex items-center gap-1.5"><Cake size={14} className="text-zinc-400" /> {c.birthDate.slice(8)}/{c.birthDate.slice(5, 7)}{age !== null && ` · ${age} anos`}</span>}
                {sourceLabel(c.source) && <span className="inline-flex items-center gap-1.5"><Heart size={14} className="text-zinc-400" /> Veio por {sourceLabel(c.source)!.toLowerCase()}</span>}
              </div>
              {c.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {c.tags.map((t) => <span key={t} className="h-6 rounded-lg bg-[var(--brand)]/10 px-2 text-xs leading-6 font-semibold text-[var(--brand)]">{t}</span>)}
                </div>
              )}
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-col">
              {canBook && <Link href={`/painel/agenda?cliente=${c.id}`}><Btn className="w-full"><CalendarPlus size={16} /> Agendar</Btn></Link>}
              {c.phone && (c.marketingOptIn ? (
                <a href={waLink(c.phone, msg)} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#25d366] px-4 text-sm font-semibold text-white shadow-[0_10px_22px_-12px_#25d366] transition hover:-translate-y-px">
                  <MessageCircle size={16} /> WhatsApp
                </a>
              ) : (
                <span className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-zinc-100 px-3 text-xs font-medium text-zinc-500" title="O cliente não aceitou receber mensagens"><ShieldAlert size={14} /> Sem mensagens (LGPD)</span>
              ))}
              <Btn variant="secondary" onClick={() => setEditing(true)}><Pencil size={15} /> Editar</Btn>
            </div>
          </div>
          {c.notes && <p className="relative mt-5 flex gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"><StickyNote size={16} className="mt-0.5 shrink-0" /> {c.notes}</p>}
        </Card>
      </motion.div>

      {/* Números */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric i={0} icon={Repeat} label="Visitas" value={String(m.visits)} sub={m.noShows ? `${m.noShows} falta(s)` : "nenhuma falta"} warn={m.noShows > 1} />
        <Metric i={1} icon={Wallet} label="Total gasto" value={formatMoney(m.spentCents)} sub={`ticket médio ${formatMoney(m.avgTicketCents)}`} />
        <Metric i={2} icon={Clock} label="Última visita" value={relativeDays(m.daysSinceLast)} sub={m.lastVisit ? formatDateLong(m.lastVisit) : "ainda não veio"} />
        <Metric
          i={3}
          icon={TrendingUp}
          label="Costuma voltar"
          value={m.avgIntervalDays ? `a cada ${m.avgIntervalDays} dias` : "—"}
          sub={m.nextAppointment ? "já tem horário marcado ✓" : nextIn === null ? "histórico curto" : nextIn >= 0 ? `deve voltar em ~${nextIn} dias` : `atrasado ${-nextIn} dias`}
          warn={!m.nextAppointment && nextIn !== null && nextIn < 0}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_380px]">
        {/* Linha do tempo */}
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-zinc-900">Histórico de atendimentos</h2>
          {data.history.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-400">Nenhum atendimento ainda.</p>
          ) : (
            <ol className="relative space-y-1 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-zinc-200">
              {data.history.map((h, i) => {
                const st = STATUS[h.status];
                const future = h.date > today || (h.date === today && (h.status === "SCHEDULED" || h.status === "CONFIRMED"));
                return (
                  <motion.li key={h.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.03, 0.4) }} className="relative flex gap-3 rounded-xl py-2 pr-2 pl-0">
                    <span className={`relative z-10 mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-white ring-4 ring-white ${st.tone}`}>
                      <st.icon size={18} />
                    </span>
                    <div className={`min-w-0 flex-1 rounded-xl px-3 py-2 ${future ? "bg-[var(--brand)]/5 ring-1 ring-[var(--brand)]/20" : ""}`}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <p className={`text-sm font-semibold ${h.status === "CANCELED" ? "text-zinc-400 line-through" : "text-zinc-900"}`}>
                          <span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ backgroundColor: h.service.color }} />
                          {h.service.name}
                        </p>
                        <p className="text-sm font-semibold text-zinc-900 tabular-nums">{h.status === "DONE" ? formatMoney(h.priceCents) : <span className={`text-xs font-medium ${st.tone}`}>{future ? "Próximo" : st.label}</span>}</p>
                      </div>
                      <p className="text-xs text-zinc-500 first-letter:uppercase">
                        {formatDateLong(h.date)} · {minutesToHHMM(h.startMin)} · com {h.provider.name.split(" ")[0]}
                      </p>
                      {h.notes && <p className="mt-1 text-xs text-zinc-600 italic">“{h.notes}”</p>}
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          )}
        </Card>

        <div className="space-y-5">
          {/* Gasto por mês */}
          <Card className="p-6">
            <h2 className="font-semibold text-zinc-900">Gasto nos últimos 6 meses</h2>
            <div className="mt-5 flex h-32 items-end gap-2">
              {data.monthly.map((x, i) => (
                <div key={x.month} className="group flex h-full flex-1 flex-col items-center gap-1.5">
                  <span className="text-[10px] font-semibold whitespace-nowrap text-zinc-500 opacity-0 transition group-hover:opacity-100 tabular-nums">{formatMoney(x.cents)}</span>
                  <div className="flex w-full flex-1 items-end">
                  <motion.div
                    className="w-full rounded-t-lg bg-gradient-to-t from-[var(--brand)] to-[var(--brand-2)]"
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(x.cents ? 6 : 2, (x.cents / maxMonth) * 100)}%` }}
                    transition={{ delay: 0.2 + i * 0.07, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
                    style={{ opacity: x.cents ? 1 : 0.15 }}
                  />
                  </div>
                  <span className="text-[11px] text-zinc-500">{MONTHS[+x.month.slice(5) - 1]}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Preferências */}
          <Card className="p-6">
            <h2 className="mb-3 font-semibold text-zinc-900">Preferências</h2>
            <dl className="space-y-3 text-sm">
              <Pref icon={Scissors} label="Serviço favorito" value={data.favorite.service ? `${data.favorite.service.name} (${data.favorite.service.times}×)` : "—"} />
              <Pref icon={Crown} label="Profissional preferido" value={data.favorite.provider ? `${data.favorite.provider.name.split(" ")[0]} (${data.favorite.provider.times}×)` : "—"} />
            </dl>
          </Card>

          <Notes clientId={c.id} notes={data.notes} onChange={load} />

          {data.canErase && (
            <button onClick={() => setErasing(true)} className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium text-zinc-400 transition hover:bg-red-50 hover:text-red-600">
              <Trash2 size={13} /> Apagar dados deste cliente (LGPD)
            </button>
          )}
        </div>
      </div>

      <ClientDrawer open={editing} onClose={() => setEditing(false)} clientId={c.id} initial={formInitial} onSaved={() => { setEditing(false); load(); }} />
      <EraseDrawer open={erasing} name={c.name} onClose={() => setErasing(false)} onConfirm={async () => { await api(`/api/clients/${c.id}`, undefined, "DELETE"); router.replace("/painel/clientes"); }} />
    </div>
  );
}

function Metric({ icon: Icon, label, value, sub, i, warn }: { icon: typeof Clock; label: string; value: string; sub: string; i: number; warn?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }}>
      <Card className="h-full p-4">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
          <span className="grid size-7 place-items-center rounded-lg bg-[var(--brand)]/10 text-[var(--brand)]"><Icon size={14} /></span>
          {label}
        </div>
        <p className="mt-2 text-xl font-bold tracking-tight text-zinc-900 first-letter:uppercase">{value}</p>
        <p className={`mt-0.5 truncate text-xs first-letter:uppercase ${warn ? "font-medium text-amber-600" : "text-zinc-500"}`}>{sub}</p>
      </Card>
    </motion.div>
  );
}

function Pref({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-9 place-items-center rounded-xl bg-zinc-100 text-zinc-500"><Icon size={16} /></span>
      <div><dt className="text-xs text-zinc-500">{label}</dt><dd className="font-semibold text-zinc-900">{value}</dd></div>
    </div>
  );
}

function Notes({ clientId, notes, onChange }: { clientId: string; notes: Profile["notes"]; onChange: () => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function add() {
    if (!text.trim()) return;
    setSaving(true);
    setError("");
    try {
      await api(`/api/clients/${clientId}/notes`, { text });
      setText("");
      onChange();
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-6">
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-zinc-900"><Sparkles size={16} className="text-[var(--brand)]" /> Anotações da equipe</h2>
      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} maxLength={1000} placeholder="Ex.: comentou que vai casar em março" className="h-10 min-w-0 flex-1 rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10" />
        <Btn onClick={add} loading={saving} disabled={!text.trim()} aria-label="Adicionar anotação"><Send size={15} /></Btn>
      </div>
      {error && <div className="mt-2"><TsAlert tone="danger">{error}</TsAlert></div>}
      <ul className="mt-4 space-y-2">
        <AnimatePresence initial={false}>
          {notes.map((n) => (
            <motion.li key={n.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }} className="group rounded-xl bg-zinc-50 px-3 py-2.5">
              <p className="text-sm whitespace-pre-wrap text-zinc-800">{n.text}</p>
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
                <span>{n.author ?? "Alguém da equipe"} · {new Date(n.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span>
                {n.mine && (
                  <button onClick={async () => { await api(`/api/clients/${clientId}/notes/${n.id}`, undefined, "DELETE").catch(() => {}); onChange(); }} className="opacity-0 transition group-hover:opacity-100 hover:text-red-600 max-md:opacity-100" aria-label="Apagar anotação">
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
        {notes.length === 0 && <li className="text-sm text-zinc-400">Nada anotado ainda. Detalhes da conversa ajudam a criar vínculo.</li>}
      </ul>
    </Card>
  );
}

function EraseDrawer({ open, name, onClose, onConfirm }: { open: boolean; name: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const first = name.split(" ")[0];
  return (
    <Drawer open={open} onClose={onClose} title="Apagar dados do cliente" subtitle="Direito de eliminação (LGPD)">
      <div className="space-y-4 text-sm text-zinc-700">
        <TsAlert tone="danger">Isso não pode ser desfeito. Nome, telefone, e-mail, aniversário, etiquetas e anotações serão apagados.</TsAlert>
        <p>Os atendimentos continuam no faturamento, mas aparecem como <strong>“Cliente removido”</strong>.</p>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-zinc-800">Digite <strong>{first}</strong> para confirmar</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} className="h-11 w-full rounded-xl border border-zinc-200 px-3 outline-none focus:border-red-400 focus:ring-4 focus:ring-red-100" />
        </label>
        {error && <TsAlert tone="danger">{error}</TsAlert>}
        <Btn variant="danger" className="w-full" loading={loading} disabled={typed.trim().toLowerCase() !== first.toLowerCase()} onClick={async () => {
          setLoading(true);
          setError("");
          try {
            await onConfirm();
          } catch (e) {
            setError((e as ApiClientError).message);
            setLoading(false);
          }
        }}>
          <Trash2 size={15} /> Apagar definitivamente
        </Btn>
      </div>
    </Drawer>
  );
}
