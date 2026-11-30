"use client";

import Link from "next/link";
import { useCallback, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, KeyRound, Lock, LogIn, Mail, ShieldCheck } from "lucide-react";
import { api, ApiClientError, safeNext } from "@/lib/client-api";
import { CardHeader } from "@/components/auth/card-header";
import { OtpInput, PasswordInput, TsAlert, TsButton, TsField, TsInput, useShake } from "@/components/auth/fields";
import { emitScene } from "@/components/auth/time-portal-events";
import { Turnstile } from "@/components/auth/turnstile";

type LoginResponse = { ok?: boolean; redirect?: string; needs2fa?: boolean; challenge?: string };

const slide = {
  initial: { opacity: 0, x: 24, filter: "blur(4px)" },
  animate: { opacity: 1, x: 0, filter: "blur(0px)" },
  exit: { opacity: 0, x: -24, filter: "blur(4px)" },
  transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] as const },
};

export function LoginForm({ siteKey }: { siteKey: string | null }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [robot, setRobot] = useState("");
  const [robotReset, setRobotReset] = useState(0);
  const onRobot = useCallback((t: string) => setRobot(t), []);
  const { shake, shakeKey, className: shakeClass } = useShake();

  function finish(res: LoginResponse) {
    setDone(true);
    setPassword("");
    // A câmera mergulha no anel 3D e só então troca de tela.
    emitScene("success");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => {
      router.replace(res.redirect === "/painel" ? next : (res.redirect ?? next));
      router.refresh();
    }, reduced ? 450 : 1250);
  }

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api<LoginResponse>("/api/auth/login", { email, password, turnstile: robot || undefined });
      if (res.needs2fa && res.challenge) {
        setPassword("");
        setChallenge(res.challenge);
      } else finish(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Algo deu errado");
      shake();
      if (siteKey) setRobotReset((n) => n + 1);
    } finally {
      setLoading(false);
    }
  }

  async function submitCode(value = code) {
    if (!challenge) return;
    setError("");
    setLoading(true);
    try {
      finish(await api<LoginResponse>("/api/auth/2fa", { challenge, code: value }));
    } catch (err) {
      const e = err as ApiClientError;
      setError(e.message);
      setCode("");
      shake();
      if (e.data?.restart) setChallenge(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence mode="wait">
      {!challenge ? (
        <motion.form key="password" {...slide} onSubmit={submitPassword} className="ts-rise" style={{ display: "grid", gap: 18 }}>
          <CardHeader title="Bem-vindo de volta" subtitle="Entre para ver a agenda do seu espaço." />
          <TsField label="E-mail" d={2}>
            <TsInput
              icon={Mail}
              type="email"
              autoComplete="username"
              placeholder="voce@seuespaco.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              maxLength={200}
            />
          </TsField>
          <TsField
            label="Senha"
            d={3}
            aside={
              <Link href="/esqueci-senha" className="ts-link" tabIndex={-1}>
                Esqueci a senha
              </Link>
            }
          >
            <PasswordInput
              icon={Lock}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              maxLength={200}
            />
          </TsField>
          <Turnstile siteKey={siteKey} onToken={onRobot} resetKey={robotReset} />
          <div key={shakeKey} className={error ? shakeClass : ""} style={{ "--d": 4 } as CSSProperties}>
            {error && <TsAlert tone="danger">{error}</TsAlert>}
          </div>
          <div style={{ "--d": 5 } as CSSProperties}>
            <TsButton loading={loading} success={done} disabled={Boolean(siteKey && !robot)}>
              {done ? "Tudo certo" : loading ? "Entrando…" : (
                <>
                  <LogIn size={18} /> Entrar
                </>
              )}
            </TsButton>
          </div>
          <p className="ts-sub" style={{ textAlign: "center", margin: 0, "--d": 6 } as CSSProperties}>
            Novo por aqui?{" "}
            <Link href="/cadastro" className="ts-link">
              Crie sua conta
            </Link>
          </p>
          <div className="ts-foot" style={{ "--d": 7 } as CSSProperties}>
            <Lock size={12} /> Conexão protegida · bloqueio após 5 tentativas erradas
          </div>
        </motion.form>
      ) : (
        <motion.form
          key="2fa"
          {...slide}
          onSubmit={(e) => {
            e.preventDefault();
            submitCode();
          }}
          style={{ display: "grid", gap: 18 }}
        >
          <CardHeader
            icon={
              <span className="ts-badge">
                {useRecovery ? <KeyRound size={28} /> : <ShieldCheck size={28} />}
              </span>
            }
            title="Verificação em duas etapas"
            subtitle={
              useRecovery
                ? "Digite um dos seus códigos de recuperação."
                : "Abra o app autenticador e digite o código de 6 dígitos."
            }
          />
          {useRecovery ? (
            <TsInput
              icon={KeyRound}
              placeholder="XXXX-XXXX"
              value={code}
              autoFocus
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 9))}
              style={{ letterSpacing: ".2em", fontFamily: "ui-monospace, monospace", fontSize: 18 }}
            />
          ) : (
            <OtpInput
              value={code}
              disabled={loading || done}
              onChange={(v) => {
                setCode(v);
                if (v.length === 6) submitCode(v);
              }}
            />
          )}
          <div key={shakeKey} className={error ? shakeClass : ""}>
            {error && <TsAlert tone="danger">{error}</TsAlert>}
          </div>
          <TsButton loading={loading} success={done} disabled={useRecovery ? code.length < 8 : code.length !== 6}>
            {done ? "Tudo certo" : loading ? "Conferindo…" : "Confirmar"}
          </TsButton>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button
              type="button"
              className="ts-btn ghost"
              onClick={() => {
                setChallenge(null);
                setCode("");
                setError("");
              }}
            >
              <ArrowLeft size={15} /> Voltar
            </button>
            <button
              type="button"
              className="ts-btn ghost"
              onClick={() => {
                setUseRecovery((v) => !v);
                setCode("");
                setError("");
              }}
            >
              {useRecovery ? "Usar o app" : "Perdi o celular"}
            </button>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
