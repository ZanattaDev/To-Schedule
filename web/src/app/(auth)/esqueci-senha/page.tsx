"use client";

import Link from "next/link";
import { useState, type CSSProperties, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, KeyRound, Mail, MailCheck, Send } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { CardHeader } from "@/components/auth/card-header";
import { TsAlert, TsButton, TsField, TsInput, useShake } from "@/components/auth/fields";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { shake, shakeKey, className: shakeClass } = useShake();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api<{ message: string }>("/api/auth/forgot", { email });
      setSent(res.message);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Algo deu errado");
      shake();
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence mode="wait">
      {!sent ? (
        <motion.form key="f" exit={{ opacity: 0, y: -10 }} onSubmit={submit} className="ts-rise" style={{ display: "grid", gap: 18 }}>
          <CardHeader
            icon={<span className="ts-badge"><KeyRound size={28} /></span>}
            title="Esqueceu a senha?"
            subtitle="Sem problema. Enviamos um link seguro para você criar uma nova."
          />
          <TsField label="E-mail da sua conta" d={2}>
            <TsInput icon={Mail} type="email" autoComplete="email" placeholder="voce@seuespaco.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus maxLength={200} />
          </TsField>
          <div key={shakeKey} className={error ? shakeClass : ""}>
            {error && <TsAlert tone="danger">{error}</TsAlert>}
          </div>
          <div style={{ "--d": 3 } as CSSProperties}>
            <TsButton loading={loading}>
              {loading ? "Enviando…" : (
                <>
                  <Send size={17} /> Enviar link
                </>
              )}
            </TsButton>
          </div>
          <Link href="/login" className="ts-btn ghost" style={{ justifySelf: "center", "--d": 4 } as CSSProperties}>
            <ArrowLeft size={15} /> Voltar para o login
          </Link>
        </motion.form>
      ) : (
        <motion.div key="s" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ display: "grid", gap: 18 }}>
          <CardHeader
            icon={<span className="ts-badge ok"><MailCheck size={28} /></span>}
            title="Confira seu e-mail"
            subtitle={sent}
          />
          <TsAlert tone="info">O link vale por 30 minutos e só pode ser usado uma vez. Olhe também a caixa de spam.</TsAlert>
          <Link href="/login" className="ts-btn">
            Voltar para o login
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
