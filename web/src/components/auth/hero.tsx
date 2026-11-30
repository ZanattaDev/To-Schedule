"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BarChart3, CalendarCheck2, ShieldCheck, Users } from "lucide-react";

const THEMES = [
  {
    word: "barbearias",
    color: "#e0821e",
    station: "Cadeira",
    bookings: [
      { time: "09:00", name: "Lucas M.", service: "Corte + barba", pro: "Zé" },
      { time: "09:40", name: "Rafael S.", service: "Degradê", pro: "Léo" },
      { time: "10:20", name: "Bruno A.", service: "Barba completa", pro: "Zé" },
    ],
  },
  {
    word: "salões de beleza",
    color: "#e0457b",
    station: "Estação",
    bookings: [
      { time: "09:00", name: "Ana P.", service: "Escova + hidratação", pro: "Bia" },
      { time: "09:40", name: "Júlia R.", service: "Mechas", pro: "Carol" },
      { time: "10:20", name: "Marina L.", service: "Manicure", pro: "Duda" },
    ],
  },
  {
    word: "clínicas estéticas",
    color: "#0fa39a",
    station: "Sala",
    bookings: [
      { time: "09:00", name: "Paula C.", service: "Limpeza de pele", pro: "Dra. Lia" },
      { time: "09:40", name: "Renata T.", service: "Drenagem", pro: "Gabi" },
      { time: "10:20", name: "Sofia M.", service: "Peeling", pro: "Dra. Lia" },
    ],
  },
];

const FEATURES = [
  [CalendarCheck2, "Agenda que se organiza", "Horários por profissional, sem conflito e sem papel."],
  [BarChart3, "Faturamento na palma da mão", "Por cadeira, por profissional e do espaço inteiro."],
  [Users, "Equipe com acessos certos", "Dono, recepção e profissionais, cada um no seu lugar."],
  [ShieldCheck, "Segurança de banco", "2FA, bloqueio de tentativas e registro de cada acesso."],
] as const;

export function AuthHero() {
  const [i, setI] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const theme = THEMES[i];

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % THEMES.length), 4200);
    return () => clearInterval(t);
  }, []);

  function move(e: React.MouseEvent) {
    const r = stage.current?.getBoundingClientRect();
    if (!r) return;
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    stage.current!.style.setProperty("--ry", `${-14 + x * 16}deg`);
    stage.current!.style.setProperty("--rx", `${8 - y * 12}deg`);
  }
  function leave() {
    stage.current?.style.removeProperty("--ry");
    stage.current?.style.removeProperty("--rx");
  }

  return (
    <section className="ts-hero" style={{ "--ts-hero": theme.color } as CSSProperties} onMouseMove={move} onMouseLeave={leave}>
      <div className="ts-aurora" aria-hidden>
        <i />
        <i />
        <i />
      </div>

      <div className="ts-rise">
        <span className="ts-brand" style={{ "--d": 0 } as CSSProperties}>
          <span className="ts-logo">
            <CalendarCheck2 size={19} />
          </span>
          <span className="ts-display" style={{ fontSize: 19 }}>To Schedule</span>
        </span>
      </div>

      <Showcase i={i} stageRef={stage} />

      <div className="ts-rise" style={{ display: "grid", gap: 24 }}>
        <h2 className="ts-display" style={{ "--d": 1 } as CSSProperties}>
          A agenda inteligente para{" "}
          <span className="ts-word">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme.word}
                initial={{ opacity: 0, y: "0.4em", filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: "-0.4em", filter: "blur(6px)" }}
                transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
                style={{ display: "inline-block" }}
              >
                {theme.word}.
              </motion.span>
            </AnimatePresence>
          </span>
        </h2>
        <div className="ts-features">
          {FEATURES.map(([Icon, title, text], n) => (
            <div key={title} className="ts-feature" style={{ "--d": n + 2 } as CSSProperties}>
              <span className="ic">
                <Icon size={17} />
              </span>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{title}</div>
                <div className="txt" style={{ fontSize: 13, color: "var(--ts-dim)" }}>{text}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export const SHOWCASE_THEMES = THEMES;

/** Vitrine 3D da agenda (usada no login e na página inicial). Acompanha o mouse do elemento pai via `stageRef`. */
export function Showcase({ i, stageRef }: { i: number; stageRef: React.RefObject<HTMLDivElement | null> }) {
  const theme = THEMES[i];
  const stage = stageRef;
  return (
    <div className="ts-stage" ref={stage} aria-hidden>
      <div className="rig">
        <div className="ts-panel main ts-float">
          <div className="sheen" />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div>
              <div className="ts-micro">Agenda de hoje</div>
              <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.02em" }}>Quinta, 5 de novembro</div>
            </div>
            <span className="ts-avatar" style={{ width: 28, height: 28 }}>12</span>
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={theme.word}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
            >
              {theme.bookings.map((b, n) => (
                <div className="ts-slot" key={b.time}>
                  <time>{b.time}</time>
                  <div className="ts-booking" style={{ animationDelay: `${n * 140 + 120}ms` }}>
                    <span className="ts-avatar">{b.name[0]}</span>
                    <div style={{ minWidth: 0 }}>
                      <b>{b.name}</b> <span>· {b.service}</span>
                      <div style={{ fontSize: 10, color: "var(--ts-faint)" }}>com {b.pro}</div>
                    </div>
                  </div>
                </div>
              ))}
              <div className="ts-slot">
                <time>11:00</time>
                <div style={{ fontSize: 11, color: "var(--ts-faint)", padding: "7px 0" }}>Horário livre</div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="ts-panel side-a ts-float" style={{ "--delay": "-2.4s" } as CSSProperties}>
          <div className="sheen" />
          <div className="ts-micro">Faturamento por {theme.station.toLowerCase()}</div>
          <div className="ts-kpi">R$ 18.430</div>
          <div className="ts-bars" key={theme.word}>
            {[48, 72, 56, 90, 64].map((h, n) => (
              <i key={n} style={{ height: `${h}%`, animationDelay: `${n * 90}ms` }} />
            ))}
          </div>
        </div>

        <div className="ts-panel side-b ts-float" style={{ "--delay": "-4.8s" } as CSSProperties}>
          <div className="ts-micro">Ocupação da semana</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <span className="ts-kpi">86%</span>
            <span style={{ fontSize: 11, color: "var(--ts-ok)", fontWeight: 600 }}>+12%</span>
          </div>
          <div className="ts-progress">
            <i style={{ width: "86%" }} />
          </div>
        </div>
      </div>
      <div className="ts-shadow-floor" />
    </div>
  );
}

export function useParallax() {
  const stage = useRef<HTMLDivElement>(null);
  function move(e: React.MouseEvent) {
    const r = stage.current?.getBoundingClientRect();
    if (!r) return;
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    stage.current!.style.setProperty("--ry", `${-14 + x * 16}deg`);
    stage.current!.style.setProperty("--rx", `${8 - y * 12}deg`);
  }
  function leave() {
    stage.current?.style.removeProperty("--ry");
    stage.current?.style.removeProperty("--rx");
  }
  return { stage, move, leave };
}

export function useThemeCycle(ms = 4200) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % THEMES.length), ms);
    return () => clearInterval(t);
  }, [ms]);
  return i;
}
