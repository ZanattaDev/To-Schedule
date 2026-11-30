"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight, BarChart3, CalendarCheck2, Check, HeartHandshake, Lock, MessageCircle, PiggyBank, Scissors, ShieldCheck, Sparkles, Wallet,
} from "lucide-react";
import { SHOWCASE_THEMES, Showcase, useParallax, useThemeCycle } from "@/components/auth/hero";
import { HeroPortal } from "./hero-portal";

const FEATURES = [
  { icon: CalendarCheck2, c: "#0e9f8e", title: "Agenda que se organiza", text: "Horários livres calculados pelo expediente de cada profissional. Encaixe, remarcação e nunca dois clientes no mesmo horário." },
  { icon: HeartHandshake, c: "#e0457b", title: "Clientes que voltam", text: "Quem é VIP, quem sumiu, quem faz aniversário. Mensagem pronta no WhatsApp para reconquistar com um toque." },
  { icon: Wallet, c: "#0fa39a", title: "Caixa sem susto", text: "Fecha a comanda com PIX, cartão ou dinheiro (com troco), abre e fecha o caixa e mostra se sobrou ou faltou." },
  { icon: Scissors, c: "#e0821e", title: "Comissão automática", text: "Cada profissional com seu percentual. O sistema calcula, você paga com um clique e vira despesa sozinho." },
  { icon: BarChart3, c: "#2f7fd1", title: "Números que ajudam a decidir", text: "Horários de pico, taxa de retorno, faturamento por cadeira e lucro de verdade, já descontando taxas e comissões." },
  { icon: PiggyBank, c: "#18a058", title: "Minhas finanças (grátis)", text: "Controle de dinheiro pessoal, para a equipe ou para quem não tem negócio. Dá para dividir com mais 1 pessoa." },
];

const MARQUEE = ["💈 Barbearias", "💇 Salões de beleza", "✨ Clínicas estéticas", "💅 Nail designers", "👁️ Lash e sobrancelha", "🌿 Depilação", "💆 Massoterapia", "🎨 Maquiagem"];

/** Revela o elemento quando entra na tela. */
function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        el.classList.add("in");
        io.disconnect();
      }
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`lp-reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}

function GlowCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`lp-card ${className}`}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
    >
      <span className="glow" />
      {children}
    </div>
  );
}

export function Landing() {
  const i = useThemeCycle();
  const { stage, move, leave } = useParallax();
  const theme = SHOWCASE_THEMES[i];

  return (
    <div className="lp min-h-dvh">
      <nav className="lp-nav">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="ts-brand"><span className="ts-logo"><CalendarCheck2 size={19} /></span><span className="ts-display text-[17px]">To Schedule</span></Link>
          <div className="hidden items-center gap-7 text-sm font-medium md:flex" style={{ color: "var(--ts-dim)" }}>
            <a href="#recursos" className="hover:text-[var(--ts-ink)]">Recursos</a>
            <a href="#como" className="hover:text-[var(--ts-ink)]">Como funciona</a>
            <a href="#planos" className="hover:text-[var(--ts-ink)]">Planos</a>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="rounded-xl px-3.5 py-2 text-sm font-semibold hover:bg-[var(--ts-accent-soft)]">Entrar</Link>
            <Link href="/cadastro" className="ts-btn !h-10 !w-auto !px-4 !text-sm">Criar conta</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <header className="lp-hero" style={{ "--ts-hero": theme.color } as CSSProperties} onMouseMove={move} onMouseLeave={leave}>
        <div className="ts-aurora" aria-hidden><i /><i /><i /></div>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-14 pb-10 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div className="ts-rise">
            <span className="lp-pill" style={{ "--d": 0 } as CSSProperties}><b>NOVO</b> 30 dias de Pro grátis, sem cartão</span>
            <h1 className="ts-display mt-6" style={{ "--d": 1 } as CSSProperties}>
              A agenda que trabalha por{" "}
              <span className="ts-word">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={theme.word} initial={{ opacity: 0, y: "0.35em", filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: "-0.35em", filter: "blur(8px)" }} transition={{ duration: 0.45 }} style={{ display: "inline-block" }}>
                    {theme.word}.
                  </motion.span>
                </AnimatePresence>
              </span>
            </h1>
            <p className="lp-muted mt-6 max-w-lg text-lg leading-relaxed" style={{ "--d": 2 } as CSSProperties}>
              Agenda, clientes, caixa, comissões e relatórios num lugar só, no computador e no celular. Feito para o dia a dia de quem atende com hora marcada.
            </p>
            <div className="mt-8 flex flex-wrap gap-3" style={{ "--d": 3 } as CSSProperties}>
              <Link href="/cadastro" className="ts-btn !h-13 !w-auto !px-7 !text-base">Começar grátis <ArrowRight size={18} /></Link>
              <Link href="/login" className="ts-btn ghost !h-13 !px-6 !text-base">Já tenho conta</Link>
            </div>
            <div className="lp-muted mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm" style={{ "--d": 4 } as CSSProperties}>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck size={15} /> Login com 2FA</span>
              <span className="inline-flex items-center gap-1.5"><Lock size={15} /> Dados protegidos (LGPD)</span>
              <span className="inline-flex items-center gap-1.5"><MessageCircle size={15} /> WhatsApp integrado</span>
            </div>
          </div>
          <HeroPortal fallback={<div aria-hidden><Showcase i={i} stageRef={stage} /></div>} />
        </div>
        <div className="lp-marquee py-8" aria-label="Para quem é">
          <div className="track">{[...MARQUEE, ...MARQUEE].map((m, n) => <span key={n} className="lp-chip">{m}</span>)}</div>
        </div>
      </header>

      {/* Recursos */}
      <section id="recursos" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-bold tracking-widest uppercase" style={{ color: "var(--ts-accent)" }}>Tudo num lugar só</p>
          <h2 className="ts-display mt-3">Menos planilha, caderno e grupo de WhatsApp.</h2>
          <p className="lp-muted mt-4 text-lg">Cada parte foi pensada com donos de barbearia, salão e clínica.</p>
        </Reveal>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, n) => (
            <Reveal key={f.title} delay={n * 70}>
              <GlowCard className="h-full p-7">
                <span className="lp-icon" style={{ "--c": f.c } as CSSProperties}><f.icon size={22} /></span>
                <h3 className="mt-5 text-lg font-bold tracking-tight">{f.title}</h3>
                <p className="lp-muted mt-2 leading-relaxed">{f.text}</p>
              </GlowCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Como funciona */}
      <section id="como" className="scroll-mt-20 border-y border-[var(--ts-line)] py-20" style={{ background: "var(--ts-card)" }}>
        <div className="mx-auto max-w-6xl px-5">
          <Reveal className="max-w-xl">
            <p className="text-sm font-bold tracking-widest uppercase" style={{ color: "var(--ts-accent)" }}>Em 5 minutos</p>
            <h2 className="ts-display mt-3">Do cadastro ao primeiro agendamento.</h2>
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { t: "Crie a conta e a empresa", d: "Escolha se é barbearia, salão ou clínica. O CEP preenche o endereço sozinho." },
              { t: "Serviços e horários", d: "Cadastre o que você oferece, quanto tempo leva e o expediente de cada um." },
              { t: "Convide a equipe e agende", d: "Mande o código de convite. Clique num horário livre e pronto." },
            ].map((s, n) => (
              <Reveal key={s.t} delay={n * 100}>
                <div className="flex gap-4">
                  <span className="lp-step-num shrink-0">{n + 1}</span>
                  <div>
                    <h3 className="font-bold tracking-tight">{s.t}</h3>
                    <p className="lp-muted mt-1.5 leading-relaxed">{s.d}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Planos */}
      <section id="planos" className="mx-auto max-w-5xl scroll-mt-20 px-5 py-20">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="ts-display">Comece grátis. Cresça no Pro.</h2>
          <p className="lp-muted mt-4 text-lg">Toda empresa nova ganha 30 dias de Pro para testar tudo, sem cartão.</p>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          <Reveal>
            <div className="lp-card lp-price h-full p-8">
              <p className="text-sm font-bold">Grátis</p>
              <p className="ts-display mt-2 text-4xl font-extrabold">R$ 0</p>
              <p className="lp-muted mt-2">Para tocar o negócio.</p>
              <ul className="mt-6 space-y-3 text-[15px]">
                {["Agenda e horários da equipe", "Clientes e WhatsApp pronto", "Caixa, comissões e despesas", "Relatórios e exportação"].map((t) => <li key={t} className="flex gap-2.5"><Check size={18} className="mt-0.5 shrink-0 text-emerald-500" /> {t}</li>)}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <div className="lp-card lp-price pro h-full p-8">
              <p className="flex items-center gap-2 text-sm font-bold">Pro <Sparkles size={15} /></p>
              <p className="ts-display mt-2 text-4xl font-extrabold">30 dias grátis</p>
              <p className="lp-muted mt-2">Para encher a agenda sem ficar no telefone.</p>
              <ul className="mt-6 space-y-3 text-[15px]">
                {["Tudo do Grátis", "Agendamento online: o cliente marca pelo link", "Assinaturas (clube) e pacotes de sessões", "Link de agendamento para o Instagram e WhatsApp"].map((t) => <li key={t} className="flex gap-2.5"><Check size={18} className="mt-0.5 shrink-0" style={{ color: "#5fd3c3" }} /> {t}</li>)}
              </ul>
              <Link href="/cadastro" className="ts-btn mt-8">Testar o Pro grátis <ArrowRight size={17} /></Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-20">
        <Reveal>
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[32px] px-8 py-16 text-center text-white" style={{ background: "linear-gradient(135deg, #0e9f8e, #34c3ae)" }}>
            <div className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full bg-white/15 blur-3xl" />
            <div className="pointer-events-none absolute -right-20 -bottom-28 size-96 rounded-full bg-black/10 blur-3xl" />
            <h2 className="ts-display relative">Sua agenda cheia, seu caixa em dia.</h2>
            <p className="relative mx-auto mt-4 max-w-lg text-lg text-white/85">Crie a conta agora e faça o primeiro agendamento em minutos.</p>
            <Link href="/cadastro" className="relative mt-8 inline-flex h-13 items-center gap-2 rounded-2xl bg-white px-7 text-base font-bold text-[#4b3fd1] shadow-xl transition hover:-translate-y-0.5">Criar conta grátis <ArrowRight size={18} /></Link>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-[var(--ts-line)]">
        <div className="lp-muted mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm">
          <span className="ts-brand !text-[var(--ts-ink)]"><span className="ts-logo !size-8"><CalendarCheck2 size={16} /></span> To Schedule</span>
          <div className="flex gap-5">
            <Link href="/termos" className="hover:text-[var(--ts-ink)]">Termos de uso</Link>
            <Link href="/privacidade" className="hover:text-[var(--ts-ink)]">Privacidade</Link>
            <Link href="/login" className="hover:text-[var(--ts-ink)]">Entrar</Link>
          </div>
          <span>© {new Date().getFullYear()} To Schedule · versão de testes</span>
        </div>
      </footer>
    </div>
  );
}
