"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Ban, CalendarClock, CalendarPlus, CheckCircle2, MapPin, MessageCircle, Star } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { lighten, readableOn } from "@/lib/colors";
import { formatMoney, minutesToHHMM, weekdayOf, WEEKDAYS } from "@/lib/time";

type Data = {
  company: { name: string; slug: string | null; phone: string | null; color: string; logo: string | null; address: string | null; cancelHours: number };
  client: string; service: string; durationMin: number; provider: string; date: string; startMin: number; priceCents: number;
  status: "SCHEDULED" | "CONFIRMED" | "DONE" | "NO_SHOW" | "CANCELED"; canCancel: boolean;
  canReview: boolean; review: { rating: number; comment: string | null } | null;
};
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function MyBooking({ token }: { token: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");

  const load = () => apiGet<Data>(`/api/public/appointment/${token}`).then(setD).catch((e) => setError((e as ApiClientError).message));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function cancel() {
    if (!confirm("Cancelar este horário?")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/public/appointment/${token}`, { action: "cancel" });
      await load();
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendReview() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/public/appointment/${token}`, { action: "review", rating, comment: comment || undefined });
      await load();
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setBusy(false);
    }
  }

  const color = d?.company.color ?? "#0e9f8e";
  const vars = { "--brand": color, "--brand-2": lighten(color, 0.35), "--brand-ink": readableOn(color) } as CSSProperties;
  if (!d) {
    return <div className="bk-root grid min-h-dvh place-items-center p-6 text-center" style={vars}>{error ? <p className="text-[var(--st-muted)]">{error}</p> : <div className="h-40 w-full max-w-md animate-pulse rounded-3xl bg-[var(--st-soft)]" />}</div>;
  }
  const when = `${WEEKDAYS[weekdayOf(d.date)]}, ${+d.date.slice(8)} de ${MONTHS[+d.date.slice(5, 7) - 1]} às ${minutesToHHMM(d.startMin)}`;
  const canceled = d.status === "CANCELED";
  const past = d.status === "DONE" || d.status === "NO_SHOW";

  return (
    <div className="bk-root min-h-dvh" style={vars}>
      <header className="bk-hero">
        <div className="mx-auto flex max-w-md items-center gap-3 px-5 pt-8 pb-14 text-[var(--brand-ink)]">
          {d.company.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.company.logo} alt="" className="size-12 rounded-2xl bg-[var(--st-card)] object-contain p-1" />
          ) : (
            <span className="grid size-12 place-items-center rounded-2xl bg-[var(--st-card)] text-xl font-black text-[var(--brand)]">{d.company.name[0]}</span>
          )}
          <div><p className="text-xs font-semibold tracking-[.14em] uppercase opacity-80">Meu agendamento</p><p className="text-xl font-extrabold">{d.company.name}</p></div>
        </div>
      </header>
      <main className="mx-auto -mt-8 max-w-md space-y-4 px-4 pb-16">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bk-card p-5">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${canceled ? "bg-red-50 text-red-600" : past ? "bg-[var(--st-soft)] text-[var(--st-muted)]" : "bg-emerald-50 text-emerald-700"}`}>
            {canceled ? <Ban size={13} /> : <CheckCircle2 size={13} />} {canceled ? "Cancelado" : past ? "Já aconteceu" : d.status === "CONFIRMED" ? "Confirmado" : "Marcado"}
          </span>
          <p className={`mt-3 text-xl font-extrabold text-[var(--st-ink)] ${canceled ? "line-through opacity-50" : ""}`}>{when}</p>
          <p className="mt-1 text-sm text-[var(--st-muted)]">{d.service} com {d.provider}{d.priceCents ? ` · ${formatMoney(d.priceCents)}` : ""}</p>
          {d.company.address && <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--st-muted)]"><MapPin size={14} /> {d.company.address}</p>}
        </motion.div>

        {d.canReview && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bk-card p-5 text-center">
            <p className="text-lg font-extrabold text-[var(--st-ink)]">Como foi seu atendimento?</p>
            <p className="text-sm text-[var(--st-muted)]">Sua nota ajuda a {d.company.name} e outros clientes.</p>
            <div className="mt-4 flex justify-center gap-1.5" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} aria-label={`${n} estrela${n > 1 ? "s" : ""}`} className="transition hover:scale-110">
                  <Star size={38} className={(hover || rating) >= n ? "fill-amber-400 text-amber-400" : "fill-[var(--st-line)] text-[var(--st-line)]"} />
                </button>
              ))}
            </div>
            {rating > 0 && (
              <>
                <textarea value={comment} onChange={(e) => setComment(e.target.value.slice(0, 400))} rows={3} placeholder="Conte como foi (opcional)" className="bk-input mt-4 !h-auto py-3 text-left" />
                <button onClick={sendReview} disabled={busy} className="bk-btn mt-3">{busy ? "Enviando…" : "Enviar avaliação"}</button>
              </>
            )}
          </motion.div>
        )}
        {d.review && (
          <div className="bk-card p-5 text-center">
            <p className="font-bold text-[var(--st-ink)]">Obrigado pela avaliação!</p>
            <div className="mt-2 flex justify-center gap-1">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={22} className={d.review!.rating >= n ? "fill-amber-400 text-amber-400" : "fill-[var(--st-line)] text-[var(--st-line)]"} />)}</div>
            {d.review.comment && <p className="mt-2 text-sm text-[var(--st-muted)]">“{d.review.comment}”</p>}
          </div>
        )}

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

        <div className="grid gap-2">
          {d.company.phone && <a href={`https://wa.me/55${d.company.phone}?text=${encodeURIComponent(`Oi! Sobre meu horário de ${d.service} (${when}). ${d.client}`)}`} target="_blank" rel="noopener noreferrer" className="bk-btn-ghost !text-[#128c4a]"><MessageCircle size={17} /> Falar no WhatsApp</a>}
          {d.canCancel && <button onClick={cancel} disabled={busy} className="bk-btn-ghost !text-red-600 disabled:opacity-50"><Ban size={17} /> {busy ? "Cancelando…" : "Cancelar horário"}</button>}
          {!d.canCancel && !canceled && !past && <p className="flex items-center gap-1.5 text-center text-xs text-[var(--st-muted)]"><CalendarClock size={13} /> Cancelamento online até {d.company.cancelHours}h antes. Depois disso, fale com o estabelecimento.</p>}
          {d.company.slug && <Link href={`/agendar/${d.company.slug}`} className="bk-btn mt-2"><CalendarPlus size={18} /> {canceled || past ? "Marcar novo horário" : "Marcar outro horário"}</Link>}
        </div>
      </main>
    </div>
  );
}
