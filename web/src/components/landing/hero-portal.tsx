"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Relógio 3D da página inicial. Sem WebGL (ou com "reduzir movimento") mostra o conteúdo de reserva. */
export function HeroPortal({ fallback }: { fallback: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"loading" | "3d" | "fallback">("loading");

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let alive = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl");
    if (!gl || reduced) {
      setMode("fallback");
      return;
    }
    import("@/components/auth/time-portal")
      .then(({ mountTimePortal }) => {
        if (!alive || !canvas.current) return;
        cleanup = mountTimePortal(canvas.current, { reduced: false, layout: "hero" });
        requestAnimationFrame(() => setMode("3d"));
      })
      .catch(() => setMode("fallback"));
    return () => {
      alive = false;
      cleanup?.();
    };
  }, []);

  if (mode === "fallback") return <>{fallback}</>;
  return (
    <div className="lp-portal" aria-hidden>
      <div className="lp-portal-glow" />
      <canvas ref={canvas} className={`lp-portal-canvas ${mode === "3d" ? "on" : ""}`} />
      <div className="lp-portal-chip a"><b>+12%</b> ocupação na semana</div>
      <div className="lp-portal-chip b"><span className="dot" /> 3 clientes marcaram pelo link hoje</div>
    </div>
  );
}
