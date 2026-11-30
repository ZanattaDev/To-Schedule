"use client";

import { emitScene } from "./time-portal-events";

import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { AlertCircle, ArrowBigUp, Check, CheckCircle2, Eye, EyeOff, Info, type LucideIcon } from "lucide-react";

export function TsField({
  label,
  aside,
  error,
  hint,
  children,
  d,
}: {
  label: string;
  aside?: ReactNode;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  d?: number;
}) {
  return (
    <label className="ts-field" style={{ "--d": d } as CSSProperties}>
      <span className="ts-label">
        {label}
        {aside}
      </span>
      {children}
      {error ? <p className="ts-error-text">{error}</p> : hint ? <div className="ts-hint">{hint}</div> : null}
    </label>
  );
}

export function TsInput({ icon: Icon, invalid, className = "", ...props }: ComponentProps<"input"> & { icon: LucideIcon; invalid?: boolean }) {
  return (
    <div className="ts-input-wrap">
      <Icon size={17} className="lead" />
      <input {...props} aria-invalid={invalid || undefined} className={`ts-input ${className}`} />
    </div>
  );
}

export function PasswordInput({
  icon: Icon,
  invalid,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { icon: LucideIcon; invalid?: boolean }) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const capsCheck = (e: React.KeyboardEvent) => setCaps(e.getModifierState?.("CapsLock") ?? false);
  return (
    <>
      <div className="ts-input-wrap">
        <Icon size={17} className="lead" />
        <input
          {...props}
          type={show ? "text" : "password"}
          aria-invalid={invalid || undefined}
          className="ts-input has-action"
          onKeyUp={capsCheck}
          onKeyDown={capsCheck}
          onBlur={() => setCaps(false)}
          spellCheck={false}
          autoCapitalize="none"
        />
        <button
          type="button"
          className="ts-eye"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Esconder senha" : "Mostrar senha"}
        >
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {caps && (
        <span className="ts-caps">
          <ArrowBigUp size={13} /> Caps Lock ligado
        </span>
      )}
    </>
  );
}

const RULES = [
  { test: (p: string) => p.length >= 10, label: "10+ caracteres" },
  { test: (p: string) => /[a-zA-Z]/.test(p) && /\d/.test(p), label: "Letras e números" },
  { test: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p), label: "Maiúscula e minúscula" },
  { test: (p: string) => /[^a-zA-Z0-9]/.test(p) || p.length >= 16, label: "Símbolo ou 16+" },
];

export function passwordScore(p: string) {
  return RULES.filter((r) => r.test(p)).length;
}

export function StrengthMeter({ password }: { password: string }) {
  const score = passwordScore(password);
  const colors = ["var(--ts-danger)", "var(--ts-danger)", "var(--ts-warn)", "#3fa66b", "var(--ts-ok)"];
  const labels = ["", "Fraca", "Razoável", "Boa", "Excelente"];
  return (
    <div aria-live="polite">
      <div className="ts-meter" style={{ "--meter-color": colors[score] } as CSSProperties}>
        {[0, 1, 2, 3].map((n) => (
          <i key={n} className={password && n < score ? "on" : ""} />
        ))}
      </div>
      <div className="ts-checks">
        {RULES.map((r) => (
          <span key={r.label} className={r.test(password) ? "ok" : ""}>
            <Check size={12} /> {r.label}
          </span>
        ))}
      </div>
      {password && (
        <div className="ts-hint" style={{ color: colors[score] }}>
          Força: {labels[score]}
        </div>
      )}
    </div>
  );
}

export function OtpInput({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => refs.current[0]?.focus(), []);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  function set(i: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (clean.length > 1) {
      // colou o código inteiro
      onChange(clean.slice(0, 6));
      refs.current[Math.min(clean.length, 6) - 1]?.focus();
      return;
    }
    const next = digits.slice();
    next[i] = clean;
    onChange(next.join("").slice(0, 6));
    if (clean && i < 5) refs.current[i + 1]?.focus();
  }

  return (
    <div className="ts-otp" role="group" aria-label="Código de 6 dígitos">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={6}
          aria-label={`Dígito ${i + 1}`}
          className={d ? "filled" : ""}
          onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus();
            if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
            if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
          }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}

export function TsAlert({ tone, children }: { tone: "danger" | "ok" | "info"; children: ReactNode }) {
  const Icon = tone === "danger" ? AlertCircle : tone === "ok" ? CheckCircle2 : Info;
  return (
    <div className={`ts-alert ${tone}`} role={tone === "danger" ? "alert" : "status"}>
      <Icon size={17} />
      <div>{children}</div>
    </div>
  );
}

export function TsButton({
  loading,
  success,
  children,
  className = "",
  ...props
}: ComponentProps<"button"> & { loading?: boolean; success?: boolean }) {
  return (
    <button {...props} disabled={loading || success || props.disabled} className={`ts-btn ${success ? "success" : ""} ${className}`}>
      {success ? <Check size={19} /> : loading ? <span className="ts-spin" /> : null}
      {children}
    </button>
  );
}

/** Repete a animação de "tremida" a cada erro novo. */
export function useShake() {
  const [n, setN] = useState(0);
  return { shakeKey: n, shake: () => { setN((x) => x + 1); emitScene("error"); }, className: n ? "ts-shake" : "" };
}
