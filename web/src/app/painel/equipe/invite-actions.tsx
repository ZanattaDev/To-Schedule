"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

/** Copiar o código e mandar o convite pelo WhatsApp. */
export function InviteActions({ code, company }: { code: string; company: string }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const text = `Oi! Para entrar na equipe da ${company} no To Schedule: crie sua conta em ${origin}/cadastro, escolha "Entrar em uma empresa" e use o código ${code}.`;
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); })}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-4 text-sm font-semibold text-[var(--brand-ink)] backdrop-blur transition hover:bg-white/25"
      >
        {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copiado" : "Copiar código"}
      </button>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#128c4a] shadow-sm transition hover:-translate-y-px">
        <MessageCircle size={16} /> Convidar pelo WhatsApp
      </a>
    </div>
  );
}
