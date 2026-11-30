"use client";

import { useRef, type ReactNode } from "react";

/** Cartão de vidro: luz que segue o mouse e leve inclinação 3D. */
export function GlassCard({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  function onMove(e: React.PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
      el.style.setProperty("--rx", `${(0.5 - y) * 3}deg`);
      el.style.setProperty("--ry", `${(x - 0.5) * 4}deg`);
      el.dataset.hover = "1";
    });
  }
  function onLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    delete el.dataset.hover;
  }

  return (
    <div ref={ref} className="tp-card" onPointerMove={onMove} onPointerLeave={onLeave}>
      <span className="tp-card-border" aria-hidden />
      <span className="tp-card-spot" aria-hidden />
      <div className="tp-card-body">{children}</div>
    </div>
  );
}
