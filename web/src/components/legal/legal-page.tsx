import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, CalendarCheck2 } from "lucide-react";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="lp min-h-dvh">
      <nav className="lp-nav">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <Link href="/" className="ts-brand"><span className="ts-logo"><CalendarCheck2 size={19} /></span><span className="ts-display text-[17px]">To Schedule</span></Link>
          <Link href="/" className="lp-muted inline-flex items-center gap-1.5 text-sm font-medium hover:text-[var(--ts-ink)]"><ArrowLeft size={15} /> Início</Link>
        </div>
      </nav>
      <main className="mx-auto max-w-3xl px-5 py-14">
        <p className="text-sm font-bold tracking-widest uppercase" style={{ color: "var(--ts-accent)" }}>Versão de testes</p>
        <h1 className="ts-display mt-2 !text-4xl">{title}</h1>
        <p className="lp-muted mt-2 text-sm">Atualizado em {updated}</p>
        <article className="legal mt-10">{children}</article>
      </main>
    </div>
  );
}
