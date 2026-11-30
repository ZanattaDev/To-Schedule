"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SceneEvent } from "./time-portal-events";

/** Fundo 3D das telas de acesso. Carrega o Three.js só aqui, depois que a página aparece. */
export function PortalStage({ children }: { children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let alive = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // sem WebGL: fica o fundo em CSS (aurora) que já está por baixo
    const gl = document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl");
    if (!gl || !canvas.current) return;
    import("./time-portal")
      .then(({ mountTimePortal }) => {
        if (!alive || !canvas.current) return;
        try {
          cleanup = mountTimePortal(canvas.current, { reduced });
          requestAnimationFrame(() => setReady(true));
        } catch (e) {
          console.warn("[3D] indisponível", e);
        }
      })
      .catch(() => {});
    const onScene = (e: Event) => {
      if ((e as CustomEvent<SceneEvent>).detail === "success") setTimeout(() => setFlash(true), reduced ? 0 : 750);
    };
    window.addEventListener("ts:scene", onScene);
    return () => {
      alive = false;
      cleanup?.();
      window.removeEventListener("ts:scene", onScene);
    };
  }, []);

  return (
    <>
      <div className="tp-bg" aria-hidden>
        <div className="ts-aurora"><i /><i /><i /></div>
        <div className="tp-grid" />
      </div>
      <canvas ref={canvas} className={`tp-canvas ${ready ? "on" : ""}`} aria-hidden />
      <div className="tp-vignette" aria-hidden />
      <div className="tp-grain" aria-hidden />
      <div className={`tp-flash ${flash ? "on" : ""}`} aria-hidden />
      {children}
    </>
  );
}
