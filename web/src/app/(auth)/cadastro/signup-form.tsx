"use client";

import { emitScene } from "@/components/auth/time-portal-events";

import Link from "next/link";
import { useCallback, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Lock, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { formatPhone } from "@/lib/documents";
import { CardHeader } from "@/components/auth/card-header";
import { PasswordInput, StrengthMeter, TsAlert, TsButton, TsField, TsInput, passwordScore, useShake } from "@/components/auth/fields";
import { Turnstile } from "@/components/auth/turnstile";

const STEP1_FIELDS = new Set(["name", "email", "phone"]);

export function SignupForm({ siteKey }: { siteKey: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "", acceptTerms: false });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [robot, setRobot] = useState("");
  const [robotReset, setRobotReset] = useState(0);
  const onRobot = useCallback((t: string) => setRobot(t), []);
  const { shake, shakeKey, className: shakeClass } = useShake();

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = k === "acceptTerms" ? e.target.checked : k === "phone" ? formatPhone(e.target.value) : e.target.value;
    setForm((f) => ({ ...f, [k]: value }));
    setFields((f) => ({ ...f, [k]: "" }));
  };

  function go(to: number) {
    setDir(to > step ? 1 : -1);
    setStep(to);
    setError("");
  }

  function nextStep(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().split(/\s+/).length < 2) errs.name = "Informe nome e sobrenome";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "E-mail inválido";
    const phone = form.phone.replace(/\D/g, "");
    if (phone.length < 10) errs.phone = "Telefone com DDD";
    setFields(errs);
    if (Object.keys(errs).length) return shake();
    go(1);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (passwordScore(form.password) < 2 || form.password.length < 10) errs.password = "Use 10+ caracteres com letras e números";
    if (form.password !== form.confirm) errs.confirm = "As senhas não conferem";
    if (!form.acceptTerms) errs.acceptTerms = "Aceite os termos para continuar";
    setFields(errs);
    if (Object.keys(errs).length) return shake();

    setError("");
    setLoading(true);
    try {
      const res = await api<{ redirect: string }>("/api/auth/signup", {
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
        acceptTerms: form.acceptTerms,
        turnstile: robot || undefined,
      });
      setDone(true);
      emitScene("success");
      setTimeout(() => {
        router.replace(res.redirect);
        router.refresh();
      }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 500 : 1250);
    } catch (err) {
      const e = err as ApiClientError;
      setFields(e.fields ?? {});
      setError(e.message);
      if (Object.keys(e.fields ?? {}).some((k) => STEP1_FIELDS.has(k))) go(0);
      shake();
      if (siteKey) setRobotReset((n) => n + 1);
    } finally {
      setLoading(false);
    }
  }

  const variants = {
    enter: (d: number) => ({ opacity: 0, x: d * 30, filter: "blur(4px)" }),
    center: { opacity: 1, x: 0, filter: "blur(0px)" },
    exit: (d: number) => ({ opacity: 0, x: d * -30, filter: "blur(4px)" }),
  };

  return (
    <div className="ts-rise" style={{ display: "grid" }}>
      <CardHeader title="Crie sua conta" subtitle="Em 1 minuto você organiza a agenda do seu espaço." />
      <div className="ts-steps" style={{ marginBottom: 22, "--d": 2 } as CSSProperties} aria-label={`Passo ${step + 1} de 2`}>
        <i className="on" />
        <i className={step >= 1 ? "on" : ""} />
      </div>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        {step === 0 ? (
          <motion.form
            key="s0"
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
            onSubmit={nextStep}
            style={{ display: "grid", gap: 16 }}
            noValidate
          >
            <TsField label="Nome completo" error={fields.name}>
              <TsInput icon={User} autoComplete="name" value={form.name} onChange={set("name")} invalid={!!fields.name} maxLength={120} autoFocus />
            </TsField>
            <TsField label="E-mail" error={fields.email}>
              <TsInput icon={Mail} type="email" autoComplete="email" placeholder="voce@seuespaco.com" value={form.email} onChange={set("email")} invalid={!!fields.email} maxLength={200} />
            </TsField>
            <TsField label="Celular / WhatsApp" error={fields.phone}>
              <TsInput icon={Phone} inputMode="tel" autoComplete="tel" placeholder="(00) 00000-0000" value={form.phone} onChange={set("phone")} invalid={!!fields.phone} />
            </TsField>
            <div key={shakeKey} className={error ? shakeClass : ""}>
              {error && <TsAlert tone="danger">{error}</TsAlert>}
            </div>
            <TsButton>
              Continuar <ArrowRight size={18} />
            </TsButton>
          </motion.form>
        ) : (
          <motion.form
            key="s1"
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
            onSubmit={submit}
            style={{ display: "grid", gap: 16 }}
            noValidate
          >
            {/* Ajuda gerenciadores de senha a salvar o e-mail junto */}
            <input type="email" name="username" autoComplete="username" value={form.email} readOnly hidden />
            <TsField label="Crie uma senha" error={fields.password} hint={<StrengthMeter password={form.password} />}>
              <PasswordInput icon={Lock} autoComplete="new-password" value={form.password} onChange={set("password")} invalid={!!fields.password} maxLength={72} autoFocus />
            </TsField>
            <TsField label="Confirme a senha" error={fields.confirm}>
              <PasswordInput icon={Lock} autoComplete="new-password" value={form.confirm} onChange={set("confirm")} invalid={!!fields.confirm} maxLength={72} />
            </TsField>
            <label className="ts-check">
              <input type="checkbox" checked={form.acceptTerms} onChange={set("acceptTerms")} />
              <span>
                Li e aceito os <a href="/termos" target="_blank" rel="noopener" className="ts-link">Termos de uso</a> e a{" "}
                <a href="/privacidade" target="_blank" rel="noopener" className="ts-link">Política de privacidade</a> (LGPD).
                {fields.acceptTerms && <span className="ts-error-text" style={{ display: "block" }}>{fields.acceptTerms}</span>}
              </span>
            </label>
            <Turnstile siteKey={siteKey} onToken={onRobot} resetKey={robotReset} />
            <div key={shakeKey} className={error ? shakeClass : ""}>
              {error && <TsAlert tone="danger">{error}</TsAlert>}
            </div>
            <TsButton loading={loading} success={done} disabled={Boolean(siteKey && !robot)}>
              {done ? "Conta criada" : loading ? "Criando sua conta…" : (
                <>
                  <ShieldCheck size={18} /> Criar conta
                </>
              )}
            </TsButton>
            <button type="button" className="ts-btn ghost" onClick={() => go(0)} style={{ justifySelf: "start" }}>
              <ArrowLeft size={15} /> Voltar
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      <p className="ts-sub" style={{ textAlign: "center", marginTop: 22, "--d": 4 } as CSSProperties}>
        Já tem conta?{" "}
        <Link href="/login" className="ts-link">
          Entrar
        </Link>
      </p>
      <div className="ts-foot" style={{ marginTop: 10, "--d": 5 } as CSSProperties}>
        <Lock size={12} /> Senhas checadas contra vazamentos conhecidos
      </div>
    </div>
  );
}
