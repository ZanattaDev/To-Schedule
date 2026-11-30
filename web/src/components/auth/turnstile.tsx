"use client";

import { useEffect, useRef } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

/** Cloudflare Turnstile. Só aparece se o servidor tiver TURNSTILE_SITE_KEY. */
export function Turnstile({ siteKey, onToken, resetKey }: { siteKey: string | null; onToken: (t: string) => void; resetKey: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!siteKey) return;
    let id: string | undefined;
    const w = window as unknown as { turnstile?: TurnstileApi };
    const draw = () => {
      if (!w.turnstile || !box.current) return;
      box.current.innerHTML = "";
      id = w.turnstile.render(box.current, {
        sitekey: siteKey,
        callback: onToken,
        "expired-callback": () => onToken(""),
        theme: "auto",
        language: "pt-br",
      });
    };
    if (w.turnstile) draw();
    else {
      let s = document.getElementById("cf-turnstile") as HTMLScriptElement | null;
      if (!s) {
        s = document.createElement("script");
        s.id = "cf-turnstile";
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        s.async = true;
        // 'strict-dynamic' na CSP libera scripts criados pelo nosso próprio JS.
        document.head.appendChild(s);
      }
      s.addEventListener("load", draw);
    }
    return () => {
      if (id) w.turnstile?.remove(id);
    };
  }, [siteKey, onToken, resetKey]);
  return siteKey ? <div ref={box} style={{ minHeight: 65, display: "flex", justifyContent: "center" }} /> : null;
}
