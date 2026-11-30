"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, CalendarCheck2, CalendarPlus, Check, ChevronRight, Clock, MapPin, MessageCircle, Phone, User, Users, X } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { lighten } from "@/lib/colors";
import { formatPhone } from "@/lib/documents";
import { addDays, formatMoney, minutesToHHMM, weekdayOf, WEEKDAYS, WEEKDAYS_SHORT } from "@/lib/time";
import { Turnstile } from "@/components/auth/turnstile";

import type { SiteService as Service, SiteProvider as Provider } from "./site-types";
import type { SiteInfo } from "./site-types";
type Step = "service" | "provider" | "time" | "details" | "done";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}min` : ""}` : `${m} min`);
const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const longDate = (d: string) => `${WEEKDAYS[weekdayOf(d)]}, ${+d.slice(8)} de ${MONTHS[+d.slice(5, 7) - 1]}`;
const LS = "ts-booking-me";

export function BookingSheet({ slug, info, siteKey, initialServiceId, initialProviderId, onClose }: { slug: string; info: SiteInfo; siteKey: string | null; initialServiceId?: string; initialProviderId?: string; onClose: () => void }) {
  const startService = info.services.find((x) => x.id === initialServiceId) ?? null;
  const startProvider = info.providers.find((p) => p.id === initialProviderId) ?? null;
  const firstStep: Step = !startService ? "service" : startProvider || info.providers.filter((p) => startService.providerIds.includes(p.id)).length <= 1 ? "time" : "provider";
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>(firstStep);
  const [service, setService] = useState<Service | null>(startService);
  const [provider, setProvider] = useState<Provider | null | "any">(startProvider ?? (startService && firstStep === "time" ? info.providers.find((p) => startService.providerIds.includes(p.id)) ?? "any" : null));
  const [date, setDate] = useState(info.window.today);
  const [slots, setSlots] = useState<number[] | null>(null);
  const [time, setTime] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [robot, setRobot] = useState("");
  const [robotReset, setRobotReset] = useState(0);
  const [saving, setSaving] = useState(false);
  const [token, setToken] = useState("");
  const top = useRef<HTMLDivElement>(null);
  const onRobot = useCallback((t: string) => setRobot(t), []);

  useEffect(() => {
    try {
      const me = JSON.parse(localStorage.getItem(LS) ?? "null");
      if (me?.name) setName(me.name);
      if (me?.phone) setPhone(me.phone);
    } catch {}
  }, []);

  const providerId = provider && provider !== "any" ? provider.id : "";
  useEffect(() => {
    if (step !== "time" || !service || !date) return;
    let alive = true;
    setSlots(null);
    apiGet<{ slots: number[] }>(`/api/public/booking/${slug}/slots?serviceId=${service.id}&date=${date}&providerId=${providerId}`)
      .then((r) => alive && setSlots(r.slots))
      .catch(() => alive && setSlots([]));
    return () => {
      alive = false;
    };
  }, [step, service, date, providerId, slug]);

  const days = useMemo(() => {
    const out: string[] = [];
    for (let d = info.window.today; d <= info.window.last && out.length < 60; d = addDays(d, 1)) out.push(d);
    return out;
  }, [info]);

  const go = (s: Step) => {
    setStep(s);
    top.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  async function book() {
    if (!service || time === null) return;
    setError("");
    setSaving(true);
    try {
      const r = await api<{ token: string }>(`/api/public/booking/${slug}`, {
        serviceId: service.id, providerId: providerId || null, date, startMin: time, name, phone, notes: notes || undefined, turnstile: robot || undefined,
      });
      try {
        localStorage.setItem(LS, JSON.stringify({ name, phone }));
      } catch {}
      setToken(r.token);
      go("done");
    } catch (e) {
      const err = e as ApiClientError;
      setError(err.message);
      if (siteKey) setRobotReset((n) => n + 1);
      if (err.data?.conflict) {
        setTime(null);
        go("time");
      }
    } finally {
      setSaving(false);
    }
  }

  const c = info.company;
  const svcProviders = service ? info.providers.filter((p) => service.providerIds.includes(p.id)) : [];
  const periods = slots
    ? ([["Manhã", 0, 12 * 60], ["Tarde", 12 * 60, 18 * 60], ["Noite", 18 * 60, 24 * 60]] as const).map(([label, a, b]) => ({ label, list: slots.filter((s) => s >= a && s < b) })).filter((p) => p.list.length)
    : [];
  const stepIndex = { service: 0, provider: 1, time: 2, details: 3, done: 4 }[step];
  const manage = typeof window !== "undefined" && token ? `${window.location.origin}/agendar/meu/${token}` : "";
  const startStr = date && time !== null ? `${date.replace(/-/g, "")}T${minutesToHHMM(time).replace(":", "")}00` : "";
  const endStr = date && time !== null && service ? `${date.replace(/-/g, "")}T${minutesToHHMM(Math.min(time + service.durationMin, 24 * 60 - 1)).replace(":", "")}00` : "";
  const gcal = service ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${service.name} · ${c.name}`)}&dates=${startStr}/${endStr}&ctz=America/Sao_Paulo&details=${encodeURIComponent(manage)}&location=${encodeURIComponent(c.address ?? "")}` : "";

  return (
    <motion.div className="bk-sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="bk-sheet"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Agendar na ${c.name}`}
      >
        <div className="bk-sheet-head">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--brand)] text-[var(--brand-ink)]"><CalendarCheck2 size={18} /></span>
            <div className="min-w-0"><p className="truncate text-sm font-extrabold text-[var(--st-ink)]">Agendar horário</p><p className="truncate text-xs text-[var(--st-muted)]">{c.name}</p></div>
          </div>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-full bg-[var(--st-soft)] text-[var(--st-muted)] hover:bg-[var(--st-line)]" aria-label="Fechar"><X size={18} /></button>
        </div>
      <div ref={top} className="bk-sheet-body">
      <main className="relative mx-auto max-w-xl px-4 pt-4">
        {/* Progresso */}
        {step !== "done" && (
          <div className="mb-4 flex gap-1.5 rounded-2xl bg-[var(--st-card)] p-2 shadow-sm">
            {["Serviço", "Profissional", "Horário", "Seus dados"].map((l, i) => (
              <div key={l} className="flex-1">
                <div className={`h-1.5 rounded-full transition-all duration-500 ${i <= stepIndex ? "bg-[var(--brand)]" : "bg-[var(--st-line)]"}`} />
                <p className={`mt-1 text-center text-[10.5px] font-semibold ${i === stepIndex ? "text-[var(--st-ink)]" : "text-[var(--st-faint)]"}`}>{l}</p>
              </div>
            ))}
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.section key={step} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}>
            {step !== "service" && step !== "done" && (
              <button onClick={() => go(step === "provider" ? "service" : step === "time" ? (svcProviders.length > 1 ? "provider" : "service") : "time")} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-[var(--st-muted)] hover:text-[var(--st-ink)]">
                <ArrowLeft size={15} /> Voltar
              </button>
            )}

            {step === "service" && (
              <div className="space-y-3">
                <h2 className="bk-h">O que você vai fazer?</h2>
                {info.services.length === 0 && <p className="rounded-2xl bg-[var(--st-card)] p-6 text-center text-sm text-[var(--st-muted)]">Nenhum serviço disponível online no momento.</p>}
                {info.services.map((s, i) => (
                  <motion.button
                    key={s.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    onClick={() => {
                      setService(s);
                      setTime(null);
                      const ps = info.providers.filter((p) => s.providerIds.includes(p.id));
                      if (ps.length > 1) go("provider");
                      else {
                        setProvider(ps[0] ?? "any");
                        go("time");
                      }
                    }}
                    className="bk-card group flex w-full items-center gap-4 p-4 text-left"
                  >
                    <span className="h-12 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-[var(--st-ink)]">{s.name}</span>
                      {s.description && <span className="block truncate text-sm text-[var(--st-muted)]">{s.description}</span>}
                      <span className="mt-1 flex items-center gap-1 text-xs text-[var(--st-muted)]"><Clock size={12} /> {dur(s.durationMin)}</span>
                    </span>
                    <span className="text-right">
                      <span className="block font-extrabold text-[var(--st-ink)] tabular-nums">{s.priceCents ? formatMoney(s.priceCents) : "A combinar"}</span>
                      <ChevronRight size={18} className="ml-auto text-[var(--st-faint)] transition group-hover:translate-x-0.5 group-hover:text-[var(--brand)]" />
                    </span>
                  </motion.button>
                ))}
              </div>
            )}

            {step === "provider" && service && (
              <div className="space-y-3">
                <h2 className="bk-h">Com quem?</h2>
                <button onClick={() => { setProvider("any"); setTime(null); go("time"); }} className="bk-card flex w-full items-center gap-4 p-4 text-left">
                  <span className="grid size-12 place-items-center rounded-full bg-[var(--brand)]/12 text-[var(--brand)]"><Users size={20} /></span>
                  <span className="flex-1"><span className="block font-bold text-[var(--st-ink)]">Sem preferência</span><span className="text-sm text-[var(--st-muted)]">Mostra todos os horários livres</span></span>
                  <ChevronRight size={18} className="text-[var(--st-faint)]" />
                </button>
                <div className="grid grid-cols-2 gap-3">
                  {svcProviders.map((p) => (
                    <button key={p.id} onClick={() => { setProvider(p); setTime(null); go("time"); }} className="bk-card flex flex-col items-center gap-2 p-5 text-center">
                      <span className="grid size-16 place-items-center rounded-full text-lg font-bold text-white shadow-md" style={{ background: `linear-gradient(135deg, ${p.color}, ${lighten(p.color, 0.3)})` }}>{initials(p.name)}</span>
                      <span className="font-bold text-[var(--st-ink)]">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === "time" && service && (
              <div className="space-y-4">
                <div className="bk-card flex items-center gap-3 p-3 text-sm">
                  <span className="h-9 w-1.5 rounded-full" style={{ backgroundColor: service.color }} />
                  <span className="min-w-0 flex-1"><b className="text-[var(--st-ink)]">{service.name}</b><span className="block text-xs text-[var(--st-muted)]">{dur(service.durationMin)} · {provider && provider !== "any" ? `com ${provider.name}` : "qualquer profissional"}</span></span>
                  <b className="tabular-nums">{service.priceCents ? formatMoney(service.priceCents) : ""}</b>
                </div>
                <h2 className="bk-h">Escolha o dia</h2>
                <div className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1">
                  {days.map((d) => {
                    const on = d === date;
                    return (
                      <button key={d} onClick={() => { setDate(d); setTime(null); }} className={`flex w-16 shrink-0 snap-start flex-col items-center rounded-2xl border py-2.5 transition ${on ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)] shadow-[0_12px_24px_-12px_var(--brand)]" : "border-[var(--st-line)] bg-[var(--st-card)] text-[var(--st-muted)] hover:border-[var(--st-line)]"}`}>
                        <span className="text-[11px] font-semibold uppercase opacity-80">{d === info.window.today ? "Hoje" : WEEKDAYS_SHORT[weekdayOf(d)]}</span>
                        <span className="text-xl font-extrabold">{+d.slice(8)}</span>
                        <span className="text-[10px] opacity-70">{MONTHS[+d.slice(5, 7) - 1]}</span>
                      </button>
                    );
                  })}
                </div>
                <h2 className="bk-h">Horários livres</h2>
                {slots === null ? (
                  <div className="grid grid-cols-4 gap-2">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-11 animate-pulse rounded-xl bg-[var(--st-soft)]" />)}</div>
                ) : periods.length === 0 ? (
                  <p className="rounded-2xl bg-[var(--st-card)] p-6 text-center text-sm text-[var(--st-muted)]">Sem horários livres nesse dia. Tente outro dia{provider !== "any" && svcProviders.length > 1 ? " ou outro profissional" : ""}.</p>
                ) : (
                  periods.map((p) => (
                    <div key={p.label}>
                      <p className="mb-2 text-xs font-bold tracking-wide text-[var(--st-faint)] uppercase">{p.label}</p>
                      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                        {p.list.map((s) => (
                          <button key={s} onClick={() => { setTime(s); go("details"); }} className={`h-11 rounded-xl border text-sm font-bold tabular-nums transition ${time === s ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-[var(--st-line)] bg-[var(--st-card)] text-[var(--st-ink)] hover:border-[var(--brand)] hover:text-[var(--brand)]"}`}>
                            {minutesToHHMM(s)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {step === "details" && service && time !== null && (
              <div className="space-y-4">
                <div className="bk-card overflow-hidden">
                  <div className="bg-[var(--brand)]/[.08] px-5 py-4">
                    <p className="text-xs font-semibold tracking-wide text-[var(--st-muted)] uppercase">Seu horário</p>
                    <p className="mt-1 text-xl font-extrabold text-[var(--st-ink)]">{longDate(date)} · {minutesToHHMM(time)}</p>
                  </div>
                  <div className="flex items-center justify-between px-5 py-3 text-sm">
                    <span className="text-[var(--st-muted)]">{service.name} · {provider && provider !== "any" ? provider.name : "qualquer profissional"}</span>
                    <b className="tabular-nums">{service.priceCents ? formatMoney(service.priceCents) : ""}</b>
                  </div>
                </div>
                <h2 className="bk-h">Seus dados</h2>
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--st-ink)]"><User size={14} /> Nome</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} placeholder="Seu nome completo" className="bk-input" />
                </label>
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--st-ink)]"><Phone size={14} /> WhatsApp</span>
                  <input value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} inputMode="tel" autoComplete="tel" placeholder="(00) 00000-0000" className="bk-input" />
                </label>
                <label className="block">
                  <span className="mb-1.5 text-sm font-semibold text-[var(--st-ink)]">Recado <span className="font-normal text-[var(--st-faint)]">(opcional)</span></span>
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} placeholder="Ex.: quero tirar só as pontas" className="bk-input" />
                </label>
                <Turnstile siteKey={siteKey} onToken={onRobot} resetKey={robotReset} />
                {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
                <p className="text-center text-xs text-[var(--st-faint)]">Seus dados ficam só com {c.name}, para confirmar e lembrar do horário. <Link href="/privacidade" className="underline">Privacidade</Link></p>
              </div>
            )}

            {step === "done" && service && time !== null && (
              <div className="space-y-4 text-center">
                <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="mx-auto grid size-20 place-items-center rounded-full bg-[var(--brand)] text-[var(--brand-ink)] shadow-[0_20px_40px_-16px_var(--brand)]">
                  <Check size={40} strokeWidth={3} />
                </motion.span>
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[var(--st-ink)]">Horário marcado!</h2>
                  <p className="mt-1 text-[var(--st-muted)]">Te esperamos, {name.split(" ")[0]}.</p>
                </div>
                <div className="bk-card p-5 text-left">
                  <p className="text-lg font-extrabold text-[var(--st-ink)]">{longDate(date)} às {minutesToHHMM(time)}</p>
                  <p className="mt-1 text-sm text-[var(--st-muted)]">{service.name} · {dur(service.durationMin)}{service.priceCents ? ` · ${formatMoney(service.priceCents)}` : ""}</p>
                  {c.address && <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--st-muted)]"><MapPin size={14} /> {c.address}</p>}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <a href={gcal} target="_blank" rel="noopener noreferrer" className="bk-btn-ghost"><CalendarPlus size={17} /> Pôr na minha agenda</a>
                  {c.phone && <a href={`https://wa.me/55${c.phone}?text=${encodeURIComponent(`Oi! Marquei ${service.name} em ${longDate(date)} às ${minutesToHHMM(time)} pelo link. ${name}`)}`} target="_blank" rel="noopener noreferrer" className="bk-btn-ghost !text-[#128c4a]"><MessageCircle size={17} /> Falar no WhatsApp</a>}
                </div>
                <div className="rounded-2xl border border-dashed border-[var(--st-line)] bg-[var(--st-soft)] p-4 text-left text-sm">
                  <p className="font-semibold text-[var(--st-ink)]">Precisa remarcar ou cancelar?</p>
                  <p className="mt-0.5 text-[var(--st-muted)]">Guarde este link do seu agendamento:</p>
                  <Link href={`/agendar/meu/${token}`} className="mt-2 block truncate font-mono text-xs font-semibold text-[var(--brand)] underline">{manage}</Link>
                </div>
                <button onClick={() => { setService(null); setTime(null); setToken(""); go("service"); }} className="text-sm font-semibold text-[var(--st-muted)] hover:text-[var(--st-ink)]">Marcar outro horário</button>
              </div>
            )}
          </motion.section>
        </AnimatePresence>
      </main>

      </div>
      {step === "details" && (
        <div className="bk-sheet-foot">
          <button onClick={book} disabled={saving || name.trim().length < 3 || phone.replace(/\D/g, "").length < 10 || Boolean(siteKey && !robot)} className="bk-btn">
            {saving ? <span className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <CalendarCheck2 size={19} />}
            {saving ? "Marcando…" : "Confirmar horário"}
          </button>
        </div>
      )}
      </motion.div>
    </motion.div>
  );
}
