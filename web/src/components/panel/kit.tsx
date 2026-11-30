"use client";

import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";

export const PALETTE = ["#0e9f8e", "#e0457b", "#e0821e", "#7cc4f5", "#2f7fd1", "#18a058", "#d9a400", "#ff9f7f", "#ef4444", "#334155"];

/** Anéis do relógio: a "assinatura" visual do To Schedule (aparece nos cabeçalhos). */
export function TimeRings({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={`ts-rings ${className}`}>
      <defs>
        <linearGradient id="tsr-g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--brand)" />
          <stop offset="1" stopColor="var(--brand-2)" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeOpacity=".22" />
      <circle cx="100" cy="100" r="70" fill="none" stroke="currentColor" strokeOpacity=".16" />
      <circle cx="100" cy="100" r="46" fill="none" stroke="currentColor" strokeOpacity=".12" />
      <g className="ts-rings-ticks">
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} x1="100" y1={i % 5 ? 12 : 8} x2="100" y2="16" stroke="currentColor" strokeOpacity={i % 5 ? 0.25 : 0.55} strokeWidth={i % 5 ? 1 : 2} transform={`rotate(${i * 6} 100 100)`} />
        ))}
      </g>
      <circle className="ts-rings-arc" cx="100" cy="100" r="81" fill="none" stroke="url(#tsr-g)" strokeWidth="3" strokeLinecap="round" strokeDasharray="120 389" />
      <g className="ts-rings-hand">
        <line x1="100" y1="100" x2="100" y2="40" stroke="url(#tsr-g)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="100" cy="100" r="5" fill="var(--brand)" />
      </g>
    </svg>
  );
}

export function PageHeader({ title, subtitle, action, icon, eyebrow }: { title: string; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }} className="page-hero mb-6">
      {icon && <TimeRings className="page-hero-rings" />}
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {icon && <span className="page-hero-icon">{icon}</span>}
          <div className="min-w-0">
            {eyebrow && <div className="mb-1 text-[11px] font-bold tracking-[.12em] text-[var(--brand)] uppercase">{eyebrow}</div>}
            <h1 className="ts-display truncate text-[26px] leading-tight font-bold tracking-tight text-zinc-900 sm:text-[30px]">{title}</h1>
            {subtitle && <p className="mt-1 max-w-2xl text-sm text-zinc-500">{subtitle}</p>}
          </div>
        </div>
        {action && <div className="relative flex flex-wrap gap-2">{action}</div>}
      </div>
    </motion.div>
  );
}

export function Btn({
  variant = "primary",
  size = "md",
  loading,
  className = "",
  children,
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md"; loading?: boolean }) {
  const styles = {
    primary: "bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2)] text-[var(--brand-ink)] shadow-[0_10px_24px_-12px_var(--brand)] hover:-translate-y-px hover:shadow-[0_14px_28px_-12px_var(--brand)]",
    secondary: "border border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50",
    ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
    danger: "border border-red-200 bg-white text-red-600 hover:bg-red-50",
  }[variant];
  const sizes = { sm: "h-8 px-3 text-xs rounded-lg", md: "h-10 px-4 text-sm rounded-xl" }[size];
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className={`inline-flex shrink-0 items-center justify-center gap-2 font-semibold whitespace-nowrap transition duration-200 active:scale-[.98] disabled:pointer-events-none disabled:opacity-50 ${styles} ${sizes} ${className}`}
    >
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

export function Card({ className = "", children, ...props }: ComponentProps<"div">) {
  return (
    <div {...props} className={`rounded-[20px] border border-zinc-200/70 bg-white shadow-[0_1px_2px_#17262a0a,0_12px_32px_-28px_#17262a40,inset_0_1px_0_#fff] ${className}`}>
      {children}
    </div>
  );
}

export function Label({ children, hint, error }: { children: ReactNode; hint?: ReactNode; error?: string }) {
  return (
    <span className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-semibold text-zinc-800">
      {children}
      {error ? <span className="text-xs font-medium text-red-600">{error}</span> : hint ? <span className="text-xs font-normal text-zinc-400">{hint}</span> : null}
    </span>
  );
}

export function PInput({ invalid, className = "", ...props }: ComponentProps<"input"> & { invalid?: boolean }) {
  return (
    <input
      {...props}
      aria-invalid={invalid || undefined}
      className={`h-11 w-full rounded-xl border bg-white px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10 ${invalid ? "border-red-400" : "border-zinc-200 hover:border-zinc-300"} ${className}`}
    />
  );
}

export function PSelect({ className = "", ...props }: ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={`h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none transition hover:border-zinc-300 focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10 ${className}`}
    />
  );
}

/** Paleta pronta + cor personalizada (seletor nativo e código #RRGGBB). */
export function ColorPicker({ value, onChange, name, palette = PALETTE }: { value: string; onChange: (c: string) => void; name?: string; palette?: string[] }) {
  const custom = !palette.includes(value);
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  return (
    <div className="space-y-2.5">
      {name && <input type="hidden" name={name} value={value} />}
      <div className="flex flex-wrap items-center gap-2">
        {palette.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            aria-label={`Cor ${c}`}
            aria-pressed={value === c}
            className={`size-8 rounded-full transition hover:scale-110 ${value === c ? "ring-2 ring-offset-2" : ""}`}
            style={{ backgroundColor: c, ["--tw-ring-color" as string]: c }}
          />
        ))}
        {/* cor livre: abre o seletor do sistema */}
        <label
          title="Escolher outra cor"
          className={`relative grid size-8 cursor-pointer place-items-center rounded-full transition hover:scale-110 ${custom ? "ring-2 ring-offset-2" : ""}`}
          style={{
            background: custom ? value : "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #6366f1, #d946ef, #ef4444)",
            ["--tw-ring-color" as string]: value,
          }}
        >
          {!custom && <span className="size-3.5 rounded-full bg-white/90 text-[10px] leading-[14px] font-bold text-zinc-700">+</span>}
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Cor personalizada" />
        </label>
      </div>
      <div className="flex items-center gap-2">
        <span className="size-5 rounded-md border border-zinc-200" style={{ backgroundColor: value }} />
        <input
          value={hex}
          onChange={(e) => {
            const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
            setHex(v.slice(0, 7));
            if (/^#[0-9a-fA-F]{6}$/.test(v)) onChange(v.toLowerCase());
          }}
          maxLength={7}
          spellCheck={false}
          aria-label="Código da cor"
          className="h-8 w-24 rounded-lg border border-zinc-200 px-2 font-mono text-xs uppercase outline-none focus:border-[var(--brand)]"
        />
        <span className="text-[11px] text-zinc-400">ou digite o código</span>
      </div>
    </div>
  );
}

/** Gaveta lateral (no celular vira folha de baixo). */
export function Drawer({ open, onClose, title, subtitle, children, footer }: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const desktop = useMediaQuery("(min-width: 768px)");
  const hidden = desktop ? { x: "100%", y: 0 } : { x: 0, y: "100%" };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-zinc-950/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="drawer-panel absolute flex flex-col bg-white shadow-2xl"
            initial={{ opacity: 0.6, ...hidden }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0.6, ...hidden }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
          >
            <header className="flex items-start justify-between gap-3 border-b border-zinc-100 px-6 py-5">
              <div className="min-w-0">
                <h2 className="text-lg font-bold tracking-tight text-zinc-900">{title}</h2>
                {subtitle && <div className="mt-0.5 text-sm text-zinc-500">{subtitle}</div>}
              </div>
              <button onClick={onClose} aria-label="Fechar" className="grid size-9 place-items-center rounded-xl text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900">
                <X size={18} />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && <footer className="border-t border-zinc-100 px-6 py-4">{footer}</footer>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <Card className="grid place-items-center px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-[var(--brand)]/10 text-[var(--brand)]">{icon}</span>
      <h3 className="mt-4 font-semibold text-zinc-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-zinc-500">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}

export function centsFromInput(v: string) {
  const digits = v.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

export function moneyInput(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    setMatch(mq.matches);
    const on = () => setMatch(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}

export function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-[var(--brand)]" : "bg-zinc-300"}`}
    >
      <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className={`absolute top-0.5 size-5 rounded-full bg-white shadow ${checked ? "right-0.5" : "left-0.5"}`} />
    </button>
  );
}
