"use client";

import { Fragment, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Accessibility, Baby, CalendarCheck2, Car, ChevronLeft, ChevronRight, Clock, Coffee, Copy, CreditCard, Crown, Dog, Gamepad2, Images,
  MapPin, MessageCircle, Navigation, Phone, Search, Share2, Snowflake, Sparkles, Star, Users, Wifi, Wine, X,
} from "lucide-react";
import { apiGet, ApiClientError } from "@/lib/client-api";
import { lighten, readableOn } from "@/lib/colors";
import { formatPhone } from "@/lib/documents";
import { AMENITIES, FONTS, PAY_METHODS, RADII } from "@/lib/site-shared";
import { formatMoney, minutesToHHMM, weekdayOf, WEEKDAYS } from "@/lib/time";
import { TimeRings } from "@/components/panel/kit";
import { BookingSheet } from "./booking-client";
import type { SiteInfo, SiteService } from "./site-types";

const AMENITY_ICON: Record<string, typeof Wifi> = {
  wifi: Wifi, estacionamento: Car, acessibilidade: Accessibility, criancas: Baby, cafe: Coffee, bebidas: Wine, ar: Snowflake, pet: Dog, tv: Gamepad2,
};
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}min` : ""}` : `${m} min`);
const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const SECTIONS = [
  { id: "servicos", label: "Serviços" },
  { id: "equipe", label: "Equipe" },
  { id: "clube", label: "Clube" },
  { id: "avaliacoes", label: "Avaliações" },
  { id: "sobre", label: "Sobre" },
] as const;

/** Aberto agora? E quando abre/fecha. */
function openStatus(info: SiteInfo) {
  const wd = weekdayOf(info.window.today);
  const now = info.window.nowMin;
  const today = info.hours[wd] ?? [];
  const cur = today.find(([s, e]) => now >= s && now < e);
  if (cur) return { open: true, text: `Aberto agora · fecha às ${minutesToHHMM(cur[1])}` };
  const later = today.find(([s]) => s > now);
  if (later) return { open: false, text: `Fechado · abre hoje às ${minutesToHHMM(later[0])}` };
  for (let i = 1; i <= 7; i++) {
    const d = (wd + i) % 7;
    const first = info.hours[d]?.[0];
    if (first) return { open: false, text: `Fechado · abre ${i === 1 ? "amanhã" : WEEKDAYS[d].toLowerCase()} às ${minutesToHHMM(first[0])}` };
  }
  return { open: false, text: "Horários sob consulta" };
}

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-[var(--st-line)] text-[var(--st-line)]"} />
      ))}
    </span>
  );
}

export function SiteClient({ slug, color, siteKey }: { slug: string; color: string; siteKey: string | null }) {
  const [info, setInfo] = useState<SiteInfo | null>(null);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState<{ serviceId?: string; providerId?: string } | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [sort, setSort] = useState<"name" | "price">("name");
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [active, setActive] = useState<string>("servicos");
  const [scrolled, setScrolled] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiGet<SiteInfo>(`/api/public/booking/${slug}`).then(setInfo).catch((e) => setError((e as ApiClientError).message));
  }, [slug]);

  // barra fixa aparece depois do topo; aba ativa acompanha a rolagem
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 380);
      let cur: string = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < 160) cur = s.id;
      }
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [info]);

  // trava a rolagem da página com o agendamento ou a galeria abertos
  useEffect(() => {
    if (!booking && lightbox === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [booking, lightbox]);

  const categories = useMemo(() => [...new Set((info?.services ?? []).map((s) => s.category).filter((c): c is string => Boolean(c)))].sort(), [info]);
  const services = useMemo(() => {
    const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const list = (info?.services ?? []).filter((s) => (!cat || s.category === cat) && (!q || norm(s.name).includes(norm(q))));
    return [...list].sort((a, b) => (sort === "price" ? a.priceCents - b.priceCents : a.name.localeCompare(b.name, "pt-BR")));
  }, [info, q, cat, sort]);
  const grouped = useMemo(() => {
    if (cat || !categories.length) return [{ title: cat, items: services }];
    const map = new Map<string, SiteService[]>();
    for (const s of services) map.set(s.category ?? "Outros", [...(map.get(s.category ?? "Outros") ?? []), s]);
    return [...map.entries()].sort((a, b) => (a[0] === "Outros" ? 1 : b[0] === "Outros" ? -1 : a[0].localeCompare(b[0]))).map(([title, items]) => ({ title, items }));
  }, [services, cat, categories]);

  const vars = { "--brand": color, "--brand-2": lighten(color, 0.35), "--brand-ink": readableOn(color) } as CSSProperties;

  if (!info) {
    return (
      <div className="bk-root grid min-h-dvh place-items-center p-6 text-center" style={vars}>
        {error ? <div><p className="text-lg font-bold text-[var(--st-ink)]">Página indisponível</p><p className="mt-1 text-sm text-[var(--st-muted)]">{error}</p></div> : <div className="h-56 w-full max-w-3xl animate-pulse rounded-3xl bg-[var(--st-soft)]" />}
      </div>
    );
  }

  const c = info.company;
  const status = openStatus(info);
  const wd = weekdayOf(info.window.today);
  const maps = c.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name}, ${c.address}`)}` : null;
  const wa = c.phone ? `https://wa.me/55${c.phone}?text=${encodeURIComponent(`Oi! Vim pela página da ${c.name}.`)}` : null;
  const ig = c.instagram ? `https://instagram.com/${c.instagram.replace(/^@/, "")}` : null;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: info.reviews.filter((r) => r.rating === n).length }));
  const t = info.theme;
  const order = t.sections.filter((x) => x.visible && (x.id !== "clube" || info.plans.length > 0)).map((x) => x.id);
  const sections = order.map((id) => SECTIONS.find((x) => x.id === id)!).filter(Boolean);
  const cta = t.cta || "Agendar horário";
  const font = FONTS.find((f) => f.id === t.font)?.stack;
  const radius = RADII.find((r) => r.id === t.radius)?.px ?? 20;

  const sectionEls: Record<string, ReactNode> = {
    servicos: (
      <>
          {/* Serviços */}
          <section id="servicos" className="st-section">
            <h2 className="st-h">Serviços</h2>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="relative flex-1">
                <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--st-faint)]" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar serviço" className="bk-input !h-11 !text-[15px]" style={{ paddingLeft: 40 }} />
              </label>
              <select value={sort} onChange={(e) => setSort(e.target.value as "name" | "price")} className="bk-input !h-11 !w-auto !text-sm">
                <option value="name">Ordenar por nome</option>
                <option value="price">Menor valor</option>
              </select>
            </div>
            {categories.length > 0 && (
              <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
                {[null, ...categories].map((k) => (
                  <button key={k ?? "all"} onClick={() => setCat(k)} className={`st-chip ${cat === k ? "on" : ""}`}>{k ?? "Todos"}</button>
                ))}
              </div>
            )}
            <div className="mt-5 space-y-6">
              {services.length === 0 && <p className="rounded-2xl bg-[var(--st-card)] p-6 text-center text-sm text-[var(--st-muted)]">Nenhum serviço encontrado.</p>}
              {grouped.map((g) => (
                <div key={g.title ?? "all"}>
                  {g.title && !cat && <p className="mb-2.5 text-xs font-bold tracking-[.12em] text-[var(--st-faint)] uppercase">{g.title}</p>}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {g.items.map((s) => (
                      <div key={s.id} className="st-service">
                        <span className="st-service-bar" style={{ backgroundColor: s.color }} />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[var(--st-ink)]">{s.name}</p>
                          {s.description && <p className="mt-0.5 line-clamp-2 text-sm text-[var(--st-muted)]">{s.description}</p>}
                          <p className="mt-2 flex items-center gap-3 text-sm">
                            <b className="text-[var(--st-ink)] tabular-nums">{s.priceCents ? formatMoney(s.priceCents) : "A combinar"}</b>
                            <span className="inline-flex items-center gap-1 text-[var(--st-muted)]"><Clock size={13} /> {dur(s.durationMin)}</span>
                          </p>
                        </div>
                        <button onClick={() => setBooking({ serviceId: s.id })} className="st-book">Agendar</button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
      </>
    ),
    equipe: (
      <>
          {/* Equipe */}
          <section id="equipe" className="st-section">
            <h2 className="st-h">Equipe</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {info.providers.map((p) => (
                <div key={p.id} className="st-pro">
                  <span className="grid size-16 place-items-center rounded-full text-lg font-bold text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${p.color}, ${lighten(p.color, 0.3)})` }}>{initials(p.name)}</span>
                  <p className="mt-3 font-bold text-[var(--st-ink)]">{p.name}</p>
                  <p className="text-xs text-[var(--st-muted)]">{p.services} {p.services === 1 ? "serviço" : "serviços"}</p>
                  <button onClick={() => setBooking({ providerId: p.id })} className="st-book mt-3 w-full">Agendar com {p.name.split(" ")[0]}</button>
                </div>
              ))}
            </div>
          </section>
      </>
    ),
    clube: (
      <>
          {/* Clube */}
          {info.plans.length > 0 && (
            <section id="clube" className="st-section">
              <h2 className="st-h">Clube de assinatura</h2>
              <p className="mt-1 text-sm text-[var(--st-muted)]">Pague por mês e venha quantas vezes o plano permitir.</p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {info.plans.map((p) => (
                  <div key={p.id} className="st-plan">
                    <TimeRings className="st-plan-rings" />
                    <p className="relative flex items-center gap-1.5 text-sm font-semibold opacity-90"><Crown size={15} /> {p.name}</p>
                    <p className="relative mt-2 text-3xl font-extrabold tracking-tight">{formatMoney(p.priceCents)}<span className="text-base font-semibold opacity-80">/mês</span></p>
                    <p className="relative mt-2 text-sm opacity-90">{p.usesPerMonth ? `${p.usesPerMonth} ${p.usesPerMonth === 1 ? "visita" : "visitas"} por mês` : "Uso ilimitado"} · {p.services.length ? p.services.join(", ") : "todos os serviços"}</p>
                    {wa && <a href={`https://wa.me/55${c.phone}?text=${encodeURIComponent(`Oi! Quero assinar o plano ${p.name} da ${c.name}.`)}`} target="_blank" rel="noopener noreferrer" className="relative mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--st-card)] px-4 text-sm font-bold text-[var(--st-ink)] shadow-sm">Quero assinar</a>}
                  </div>
                ))}
              </div>
            </section>
          )}
      </>
    ),
    avaliacoes: (
      <>
          {/* Avaliações */}
          <section id="avaliacoes" className="st-section">
            <h2 className="st-h">Avaliações</h2>
            {info.rating.count === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-[var(--st-line)] bg-[var(--st-soft)] p-6 text-center">
                <Stars value={0} size={20} />
                <p className="mt-2 font-semibold text-[var(--st-ink)]">Ainda sem avaliações</p>
                <p className="text-sm text-[var(--st-muted)]">Depois do atendimento, você recebe o link para avaliar.</p>
              </div>
            ) : (
              <>
                <div className="mt-4 flex flex-col gap-5 rounded-[22px] border border-[var(--st-line)] bg-[var(--st-card)] p-5 sm:flex-row sm:items-center">
                  <div className="text-center sm:w-40">
                    <p className="text-5xl font-extrabold tracking-tight text-[var(--st-ink)]">{info.rating.avg?.toFixed(1).replace(".", ",")}</p>
                    <Stars value={info.rating.avg ?? 0} size={16} />
                    <p className="mt-1 text-xs text-[var(--st-muted)]">{info.rating.count} {info.rating.count === 1 ? "avaliação" : "avaliações"}</p>
                  </div>
                  <ul className="flex-1 space-y-1.5">
                    {dist.map((d) => (
                      <li key={d.n} className="flex items-center gap-2 text-xs text-[var(--st-muted)]">
                        <span className="w-3 text-right font-semibold">{d.n}</span><Star size={11} className="fill-amber-400 text-amber-400" />
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--st-soft)]"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${info.reviews.length ? (d.count / info.reviews.length) * 100 : 0}%` }} /></span>
                        <span className="w-6 text-right">{d.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {info.reviews.slice(0, 12).map((r) => (
                    <div key={r.id} className="rounded-[20px] border border-[var(--st-line)] bg-[var(--st-card)] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-2 font-semibold text-[var(--st-ink)]"><span className="grid size-8 place-items-center rounded-full bg-[var(--brand)]/12 text-xs font-bold text-[var(--brand)]">{initials(r.author)}</span>{r.author}</p>
                        <Stars value={r.rating} size={12} />
                      </div>
                      {r.comment && <p className="mt-2 text-sm text-[var(--st-muted)]">“{r.comment}”</p>}
                      <p className="mt-2 text-xs text-[var(--st-faint)]">{r.service} · {r.date.split("-").reverse().join("/")}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
      </>
    ),
    sobre: (
      <>
          {/* Sobre */}
          <section id="sobre" className="st-section">
            <h2 className="st-h">Sobre</h2>
            {c.about ? <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-[var(--st-muted)]">{c.about}</p> : <p className="mt-3 text-sm text-[var(--st-muted)]">Venha conhecer a {c.name}.</p>}
            {c.amenities.length > 0 && (
              <>
                <p className="mt-6 mb-3 text-xs font-bold tracking-[.12em] text-[var(--st-faint)] uppercase">Comodidades</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {AMENITIES.filter((a) => c.amenities.includes(a.id)).map((a) => {
                    const Icon = AMENITY_ICON[a.id] ?? Sparkles;
                    return (
                      <span key={a.id} className="flex items-center gap-2.5 rounded-2xl border border-[var(--st-line)] bg-[var(--st-card)] px-3 py-2.5 text-sm font-medium text-[var(--st-muted)]">
                        <span className="grid size-8 place-items-center rounded-xl bg-[var(--brand)]/10 text-[var(--brand)]"><Icon size={16} /></span>{a.label}
                      </span>
                    );
                  })}
                </div>
              </>
            )}
          </section>
      </>
    ),
  };

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: c.name, text: `Agende na ${c.name}`, url });
        return;
      } catch {}
    }
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className={`bk-root st-theme-${t.theme} min-h-dvh pb-28 lg:pb-12`} style={{ ...vars, ...(font ? { "--st-font": font } : {}), "--st-r": `${radius}px` } as CSSProperties}>
      {/* Barra fixa ao rolar */}
      <AnimatePresence>
        {scrolled && (
          <motion.div initial={{ y: -70 }} animate={{ y: 0 }} exit={{ y: -70 }} className="st-topbar">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <Logo c={c} size="sm" />
                <p className="truncate font-extrabold text-[var(--st-ink)]">{c.name}</p>
              </div>
              <button onClick={() => setBooking({})} className="st-cta-sm"><CalendarCheck2 size={16} /> Agendar</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Capa de destaque */}
      {t.layout === "hero" ? (
        <header className="mx-auto max-w-6xl px-4 pt-4 sm:pt-6">
          <div className="st-hero">
            {info.photos[0] ? (
              <button onClick={() => setLightbox(0)} className="st-hero-img" aria-label="Ver fotos">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={info.photos[0]} alt="" />
              </button>
            ) : (
              <TimeRings className="st-hero-rings" />
            )}
            <div className="st-hero-shade" />
            <div className="st-hero-body">
              <div className="flex items-center gap-3">
                <Logo c={c} size="sm" />
                <span className="text-xs font-bold tracking-[.18em] uppercase opacity-85">{c.name}</span>
              </div>
              <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} className="st-hero-title">
                {t.headline || c.name}
              </motion.h1>
              {(t.tagline || c.address) && <p className="max-w-xl text-[15px] opacity-85 sm:text-base">{t.tagline || c.address}</p>}
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                {info.rating.avg !== null && <a href="#avaliacoes" className="st-hero-chip"><Star size={13} className="fill-amber-400 text-amber-400" /> {info.rating.avg.toFixed(1).replace(".", ",")} · {info.rating.count} avaliações</a>}
                <span className="st-hero-chip"><span className={`size-1.5 rounded-full ${status.open ? "animate-pulse bg-emerald-400" : "bg-white/60"}`} /> {status.text}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 max-sm:flex-nowrap">
                <button onClick={() => setBooking({})} className="st-cta min-w-0 justify-center whitespace-nowrap max-sm:flex-1"><CalendarCheck2 size={18} className="shrink-0" /> <span className="truncate">{cta}</span></button>
                {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="st-hero-btn" aria-label="WhatsApp"><MessageCircle size={19} /></a>}
                {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="st-hero-btn" aria-label="Como chegar"><Navigation size={18} /></a>}
                <button onClick={share} className="st-hero-btn st-hide-sm" aria-label="Compartilhar">{copied ? <Copy size={18} /> : <Share2 size={18} />}</button>
                {info.photos.length > 1 && <button onClick={() => setLightbox(0)} className="st-hero-btn st-hide-sm !w-auto px-4 text-sm font-semibold"><Images size={16} /> {info.photos.length} fotos</button>}
              </div>
            </div>
          </div>
          {c.message && <p className="mt-4 rounded-[var(--st-r)] border border-[var(--brand)]/25 bg-[var(--brand)]/[.07] px-4 py-3 text-sm text-[var(--st-muted)]">{c.message}</p>}
        </header>
      ) : (
        <>
      <header className="mx-auto max-w-6xl px-4 pt-4 sm:pt-6">
        {info.photos.length > 0 ? (
          <div className={`st-gallery n${Math.min(info.photos.length, 5)}`}>
            {info.photos.slice(0, 5).map((src, i) => (
              <button key={src} onClick={() => setLightbox(i)} className="st-photo" aria-label={`Ver foto ${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading={i ? "lazy" : "eager"} />
                {i === 4 && info.photos.length > 5 && <span className="st-more"><Images size={18} /> +{info.photos.length - 5} fotos</span>}
              </button>
            ))}
          </div>
        ) : (
          <div className="st-cover">
            <TimeRings className="st-cover-rings" />
            <p className="relative text-sm font-semibold tracking-[.2em] text-[var(--brand-ink)] uppercase opacity-80">Agendamento online</p>
          </div>
        )}

        <div className="relative mt-[-42px] flex flex-col gap-4 px-2 sm:mt-[-48px] sm:flex-row sm:items-end sm:justify-between sm:px-4">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:gap-4">
            <Logo c={c} size="lg" />
            <div className="min-w-0 pb-1">
              <h1 className="ts-display text-[28px] leading-tight font-extrabold tracking-tight text-[var(--st-ink)] sm:text-[34px]">{c.name}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                {info.rating.avg !== null ? (
                  <a href="#avaliacoes" className="inline-flex items-center gap-1.5 font-semibold text-[var(--st-ink)]"><Stars value={info.rating.avg} /> {info.rating.avg.toFixed(1).replace(".", ",")} <span className="font-normal text-[var(--st-muted)]">({info.rating.count})</span></a>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--st-muted)]"><Sparkles size={14} /> Novo por aqui</span>
                )}
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${status.open ? "bg-emerald-50 text-emerald-700" : "bg-[var(--st-soft)] text-[var(--st-muted)]"}`}>
                  <span className={`size-1.5 rounded-full ${status.open ? "animate-pulse bg-emerald-500" : "bg-zinc-400"}`} /> {status.text}
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2 sm:pb-1">
            <button onClick={() => setBooking({})} className="st-cta flex-1 justify-center whitespace-nowrap sm:flex-none"><CalendarCheck2 size={18} /> {cta}</button>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="st-icon-btn !text-[#128c4a]" aria-label="WhatsApp"><MessageCircle size={19} /></a>}
            {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="st-icon-btn" aria-label="Como chegar"><Navigation size={18} /></a>}
            <button onClick={share} className="st-icon-btn" aria-label="Compartilhar">{copied ? <Copy size={18} /> : <Share2 size={18} />}</button>
          </div>
        </div>
        {c.message && <p className="mx-2 mt-5 rounded-2xl border border-[var(--brand)]/20 bg-[var(--brand)]/[.06] px-4 py-3 text-sm text-[var(--st-muted)] sm:mx-4">{c.message}</p>}
      </header>
        </>
      )}

      {/* Abas */}
      <nav className={`st-tabs ${scrolled ? "stuck" : ""}`}>
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className={`st-tab ${active === s.id ? "on" : ""}`}>{s.label}{s.id === "avaliacoes" && info.rating.count > 0 ? ` (${info.rating.count})` : ""}</a>
          ))}
        </div>
      </nav>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 pt-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <main className="min-w-0 space-y-12">
          {order.map((id) => <Fragment key={id}>{sectionEls[id]}</Fragment>)}
        </main>

        {/* Lateral */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {c.address && (
            <div className="st-side">
              <p className="st-side-h"><MapPin size={16} /> Localização</p>
              <p className="mt-2 text-sm text-[var(--st-muted)]">{c.address}</p>
              {maps && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a href={maps} target="_blank" rel="noopener noreferrer" className="st-mini"><Navigation size={15} /> Google Maps</a>
                  <a href={`https://waze.com/ul?q=${encodeURIComponent(c.address)}&navigate=yes`} target="_blank" rel="noopener noreferrer" className="st-mini">Waze</a>
                </div>
              )}
            </div>
          )}
          <div className="st-side">
            <p className="st-side-h"><Clock size={16} /> Horário de atendimento</p>
            <ul className="mt-3 space-y-1">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const h = info.hours[d] ?? [];
                const isToday = d === wd;
                return (
                  <li key={d} className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-sm ${isToday ? "bg-[var(--brand)]/[.08] font-semibold text-[var(--st-ink)]" : "text-[var(--st-muted)]"}`}>
                    <span className="flex items-center gap-2">{WEEKDAYS[d]}{isToday && <span className="rounded-full bg-[var(--brand)] px-1.5 text-[10px] font-bold text-[var(--brand-ink)]">Hoje</span>}</span>
                    <span className="tabular-nums">{h.length ? h.map(([s, e]) => `${minutesToHHMM(s)} – ${minutesToHHMM(e)}`).join(", ") : "Fechado"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          {c.payments.length > 0 && (
            <div className="st-side">
              <p className="st-side-h"><CreditCard size={16} /> Formas de pagamento</p>
              <div className="mt-3 flex flex-wrap gap-2">{PAY_METHODS.filter((m) => c.payments.includes(m.id)).map((m) => <span key={m.id} className="rounded-full bg-[var(--st-soft)] px-3 py-1 text-xs font-semibold text-[var(--st-muted)]">{m.label}</span>)}</div>
            </div>
          )}
          {(c.phone || ig || c.facebook || c.tiktok) && (
            <div className="st-side">
              <p className="st-side-h"><Users size={16} /> Contato e redes</p>
              <div className="mt-3 space-y-2">
                {c.phone && <a href={`tel:+55${c.phone}`} className="st-link"><Phone size={15} /> {formatPhone(c.phone)}</a>}
                {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="st-link !text-[#128c4a]"><MessageCircle size={15} /> WhatsApp</a>}
                {ig && <a href={ig} target="_blank" rel="noopener noreferrer" className="st-link">Instagram · @{c.instagram!.replace(/^@/, "")}</a>}
                {c.facebook && <a href={`https://facebook.com/${c.facebook}`} target="_blank" rel="noopener noreferrer" className="st-link">Facebook</a>}
                {c.tiktok && <a href={`https://tiktok.com/@${c.tiktok.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="st-link">TikTok</a>}
              </div>
            </div>
          )}
          <div className="st-side hidden lg:block">
            <button onClick={() => setBooking({})} className="bk-btn"><CalendarCheck2 size={19} /> {cta}</button>
            <p className="mt-2 text-center text-xs text-[var(--st-faint)]">Confirmação na hora, sem ligar.</p>
          </div>
        </aside>
      </div>

      <footer className="mt-16 text-center text-xs text-[var(--st-faint)]">
        <Link href="/" className="inline-flex items-center gap-1 hover:text-[var(--st-muted)]"><Sparkles size={12} /> Página e agenda por To Schedule</Link>
      </footer>

      {/* Botão fixo no celular */}
      <div className="st-mobile-cta lg:hidden">
        <button onClick={() => setBooking({})} className="bk-btn"><CalendarCheck2 size={19} /> {cta}</button>
      </div>

      <AnimatePresence>
        {booking && <BookingSheet key="sheet" slug={slug} info={info} siteKey={siteKey} initialServiceId={booking.serviceId} initialProviderId={booking.providerId} onClose={() => setBooking(null)} />}
      </AnimatePresence>

      {/* Galeria */}
      <AnimatePresence>
        {lightbox !== null && (
          <motion.div className="st-lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setLightbox(null)}>
            <button className="st-lb-btn right-4 top-4" onClick={() => setLightbox(null)} aria-label="Fechar"><X size={20} /></button>
            {info.photos.length > 1 && <button className="st-lb-btn left-4 top-1/2" onClick={(e) => { e.stopPropagation(); setLightbox((lightbox + info.photos.length - 1) % info.photos.length); }} aria-label="Anterior"><ChevronLeft size={22} /></button>}
            <motion.img key={lightbox} src={info.photos[lightbox]} alt="" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="max-h-[86vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
            {info.photos.length > 1 && <button className="st-lb-btn right-4 top-1/2" onClick={(e) => { e.stopPropagation(); setLightbox((lightbox + 1) % info.photos.length); }} aria-label="Próxima"><ChevronRight size={22} /></button>}
            <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-sm text-white/70">{lightbox + 1} / {info.photos.length}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Logo({ c, size }: { c: SiteInfo["company"]; size: "sm" | "lg" }) {
  const cls = size === "lg" ? "size-[84px] rounded-[26px] border-4 border-[var(--st-bg)] text-3xl shadow-xl sm:size-[104px] sm:rounded-[28px]" : "size-9 rounded-xl text-sm";
  return c.logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={c.logo} alt="" className={`${cls} shrink-0 bg-[var(--st-card)] object-contain`} />
  ) : (
    <span className={`${cls} grid shrink-0 place-items-center bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2)] font-black text-[var(--brand-ink)]`}>{c.name[0]?.toUpperCase()}</span>
  );
}
