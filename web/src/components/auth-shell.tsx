import Link from "next/link";
import { CalendarCheck2 } from "lucide-react";
import type { ReactNode } from "react";
import { TimeRings } from "@/components/panel/kit";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <span className="ts-logo" style={{ width: 32, height: 32, borderRadius: 10 }}>
        <CalendarCheck2 size={17} />
      </span>
      <span>To Schedule</span>
    </Link>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    // Mesmo visual das telas de acesso: creme, grade, anéis do relógio e cartão de vidro
    <main className="tp-root relative isolate min-h-dvh overflow-x-clip px-4 py-10" style={{ colorScheme: "light", ["--brand" as string]: "#0e9f8e", ["--brand-2" as string]: "#34c3ae", ["--brand-ink" as string]: "#fff" }}>
      <div className="tp-bg" aria-hidden>
        <div className="ts-aurora"><i /><i /><i /></div>
        <div className="tp-grid" />
      </div>
      <TimeRings className="shell-rings" />
      <div className="tp-grain" aria-hidden />
      <div className={`ts-rise relative z-[2] mx-auto ${wide ? "max-w-2xl" : "max-w-md"}`}>
        <div style={{ "--d": 0 } as React.CSSProperties} className="mb-8 flex items-center justify-between">
          <Logo className="text-zinc-900" />
        </div>
        <div className="tp-card" style={{ "--d": 1 } as React.CSSProperties}>
          <span className="tp-card-border" aria-hidden />
          <div className="tp-card-body sm:!p-9">
            <h1 className="ts-display text-[28px] font-extrabold text-zinc-900">{title}</h1>
            {subtitle && <p className="mt-1.5 text-[15px] text-zinc-500">{subtitle}</p>}
            <div className="mt-7">{children}</div>
          </div>
        </div>
      </div>
    </main>
  );
}
