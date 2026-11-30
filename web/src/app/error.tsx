"use client";

import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="lp lp-hero grid min-h-dvh place-items-center px-5">
      <div className="ts-aurora" aria-hidden><i /><i /><i /></div>
      <div className="ts-rise relative max-w-md text-center">
        <span className="ts-badge !size-20 !rounded-3xl" style={{ "--d": 0 } as React.CSSProperties}><TriangleAlert size={34} /></span>
        <h1 className="ts-display mt-6 !text-3xl" style={{ "--d": 1 } as React.CSSProperties}>Algo saiu do previsto</h1>
        <p className="lp-muted mt-3" style={{ "--d": 2 } as React.CSSProperties}>Já registramos o problema. Tente de novo; se continuar, volte ao início.</p>
        <div className="mt-8 flex justify-center gap-3" style={{ "--d": 3 } as React.CSSProperties}>
          <button onClick={reset} className="ts-btn !w-auto !px-6"><RotateCcw size={16} /> Tentar de novo</button>
          <Link href="/" className="ts-btn ghost">Início</Link>
        </div>
      </div>
    </div>
  );
}
