import Link from "next/link";
import { CalendarX2 } from "lucide-react";

export default function NotFound() {
  return (
    <div className="lp lp-hero grid min-h-dvh place-items-center px-5">
      <div className="ts-aurora" aria-hidden><i /><i /><i /></div>
      <div className="ts-rise relative text-center">
        <span className="ts-badge !size-20 !rounded-3xl" style={{ "--d": 0 } as React.CSSProperties}><CalendarX2 size={36} /></span>
        <p className="ts-display mt-6 text-7xl font-extrabold" style={{ "--d": 1 } as React.CSSProperties}>404</p>
        <h1 className="ts-display mt-2 !text-2xl" style={{ "--d": 2 } as React.CSSProperties}>Esse horário não existe na agenda</h1>
        <p className="lp-muted mx-auto mt-3 max-w-sm" style={{ "--d": 3 } as React.CSSProperties}>A página que você procurou foi movida ou nunca existiu.</p>
        <div className="mt-8 flex justify-center gap-3" style={{ "--d": 4 } as React.CSSProperties}>
          <Link href="/" className="ts-btn !w-auto !px-6">Ir para o início</Link>
          <Link href="/painel" className="ts-btn ghost">Abrir o painel</Link>
        </div>
      </div>
    </div>
  );
}
