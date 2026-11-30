"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Lock, LockKeyhole, TimerOff } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { CardHeader } from "@/components/auth/card-header";
import { PasswordInput, StrengthMeter, TsAlert, TsButton, TsField, passwordScore, useShake } from "@/components/auth/fields";

export default function ResetPasswordPage() {
  // O token vem no fragmento (#), que nunca é enviado ao servidor nem aparece em logs.
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [state, setState] = useState<"form" | "done" | "expired">("form");
  const [loading, setLoading] = useState(false);
  const { shake, shakeKey, className: shakeClass } = useShake();

  useEffect(() => {
    const t = window.location.hash.slice(1);
    setToken(t);
    if (!t) setState("expired");
    // Tira o token da barra de endereço e do histórico.
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (passwordScore(password) < 2 || password.length < 10) errs.password = "Use 10+ caracteres com letras e números";
    if (password !== confirm) errs.confirm = "As senhas não conferem";
    setFields(errs);
    if (Object.keys(errs).length) return shake();
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/reset", { token, password });
      setState("done");
    } catch (err) {
      const e = err as ApiClientError;
      if (e.data?.expired) setState("expired");
      setFields(e.fields ?? {});
      setError(e.message);
      shake();
    } finally {
      setLoading(false);
    }
  }

  if (token === null) return null;

  return (
    <AnimatePresence mode="wait">
      {state === "form" && (
        <motion.form key="f" exit={{ opacity: 0, y: -10 }} onSubmit={submit} className="ts-rise" style={{ display: "grid", gap: 16 }} noValidate>
          <CardHeader icon={<span className="ts-badge"><LockKeyhole size={28} /></span>} title="Crie uma nova senha" subtitle="Depois disso, todos os aparelhos conectados serão desconectados." />
          <input type="text" name="username" autoComplete="username" hidden readOnly />
          <TsField label="Nova senha" error={fields.password} hint={<StrengthMeter password={password} />} d={2}>
            <PasswordInput icon={Lock} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!fields.password} maxLength={72} autoFocus />
          </TsField>
          <TsField label="Confirme a nova senha" error={fields.confirm} d={3}>
            <PasswordInput icon={Lock} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={!!fields.confirm} maxLength={72} />
          </TsField>
          <div key={shakeKey} className={error ? shakeClass : ""}>
            {error && <TsAlert tone="danger">{error}</TsAlert>}
          </div>
          <TsButton loading={loading}>{loading ? "Salvando…" : "Salvar nova senha"}</TsButton>
        </motion.form>
      )}
      {state === "done" && (
        <motion.div key="d" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ display: "grid", gap: 18 }}>
          <CardHeader icon={<span className="ts-badge ok"><CheckCircle2 size={28} /></span>} title="Senha alterada" subtitle="Pronto! Agora entre com a sua nova senha." />
          <Link href="/login" className="ts-btn">Ir para o login</Link>
        </motion.div>
      )}
      {state === "expired" && (
        <motion.div key="e" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ display: "grid", gap: 18 }}>
          <CardHeader icon={<span className="ts-badge"><TimerOff size={28} /></span>} title="Link expirado" subtitle="Este link de redefinição expirou ou já foi usado. Peça um novo, é rapidinho." />
          <Link href="/esqueci-senha" className="ts-btn">Pedir novo link</Link>
          <Link href="/login" className="ts-btn ghost" style={{ justifySelf: "center" }}>Voltar para o login</Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
