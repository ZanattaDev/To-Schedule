"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Lock, ShieldCheck, ShieldOff } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { OtpInput, PasswordInput, StrengthMeter, TsAlert, TsButton, TsField, passwordScore } from "@/components/auth/fields";

function errorText(err: unknown) {
  return err instanceof ApiClientError ? err.message : "Algo deu errado";
}

export function TwoFactor({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [disabling, setDisabling] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function start() {
    setError("");
    setLoading(true);
    try {
      setSetup(await api("/api/account/2fa/setup"));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }

  async function enable(value = code) {
    setError("");
    setLoading(true);
    try {
      const res = await api<{ recoveryCodes: string[] }>("/api/account/2fa/enable", { code: value });
      setCodes(res.recoveryCodes);
      setSetup(null);
      setCode("");
    } catch (e) {
      setError(errorText(e));
      setCode("");
    } finally {
      setLoading(false);
    }
  }

  async function disable(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/api/account/2fa/disable", { password, code });
      setDisabling(false);
      setPassword("");
      setCode("");
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${enabled || codes ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
            {enabled || codes ? <ShieldCheck size={20} /> : <ShieldOff size={20} />}
          </span>
          <div>
            <h2 className="font-semibold text-zinc-900">Verificação em duas etapas</h2>
            <p className="text-sm text-zinc-500">
              {enabled || codes
                ? "Ligada. Além da senha, pedimos o código do app autenticador."
                : "Recomendado para donos. Mesmo que descubram sua senha, sem o celular não entram."}
            </p>
          </div>
        </div>
        {!enabled && !setup && !codes && (
          <button onClick={start} disabled={loading} className="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60">
            {loading ? "Gerando…" : "Ligar 2FA"}
          </button>
        )}
        {enabled && !disabling && (
          <button onClick={() => setDisabling(true)} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">
            Desligar
          </button>
        )}
      </div>

      {error && <div className="mt-4"><TsAlert tone="danger">{error}</TsAlert></div>}

      {setup && (
        <div className="mt-5 grid gap-5 sm:grid-cols-[200px_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR code para o app autenticador" className="size-[200px] rounded-xl border border-zinc-200 bg-white p-2" />
          <div className="space-y-4 text-sm">
            <ol className="list-decimal space-y-1 pl-4 text-zinc-700">
              <li>Abra o Google Authenticator, Authy ou 1Password.</li>
              <li>Escaneie o QR code (ou digite a chave abaixo).</li>
              <li>Digite o código de 6 dígitos que aparecer.</li>
            </ol>
            <code className="block rounded-lg bg-zinc-100 px-3 py-2 font-mono text-xs tracking-wider text-zinc-800">{setup.secret}</code>
            <OtpInput
              value={code}
              disabled={loading}
              onChange={(v) => {
                setCode(v);
                if (v.length === 6) enable(v);
              }}
            />
          </div>
        </div>
      )}

      {codes && (
        <div className="mt-5 space-y-3">
          <TsAlert tone="ok">
            2FA ligado! Guarde estes códigos de recuperação num lugar seguro. Cada um funciona uma vez, caso você perca o celular. <strong>Eles não aparecem de novo.</strong>
          </TsAlert>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-50 p-4 font-mono text-sm sm:grid-cols-4">
            {codes.map((c) => (
              <span key={c} className="text-zinc-900">{c}</span>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => navigator.clipboard.writeText(codes.join("\n"))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Copy size={14} /> Copiar
            </button>
            <button onClick={() => { setCodes(null); router.refresh(); }} className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white">
              Já guardei
            </button>
          </div>
        </div>
      )}

      {disabling && (
        <form onSubmit={disable} className="mt-5 max-w-sm space-y-4">
          <TsField label="Sua senha">
            <PasswordInput icon={Lock} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </TsField>
          <TsField label="Código do app">
            <OtpInput value={code} onChange={setCode} />
          </TsField>
          <div className="flex gap-2">
            <TsButton loading={loading} disabled={code.length !== 6 || !password} style={{ width: "auto", padding: "0 18px", height: 42 }}>
              Desligar 2FA
            </TsButton>
            <button type="button" onClick={() => { setDisabling(false); setError(""); }} className="ts-btn ghost">
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function ChangePassword({ email, changedAt }: { email: string; changedAt: string }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (passwordScore(password) < 2 || password.length < 10) {
      setFields({ password: "Use 10+ caracteres com letras e números" });
      return;
    }
    setFields({});
    setMsg(null);
    setLoading(true);
    try {
      const res = await api<{ message: string }>("/api/account/password", { current, password });
      setMsg({ tone: "ok", text: res.message });
      setCurrent("");
      setPassword("");
      setOpen(false);
      router.refresh();
    } catch (err) {
      const e = err as ApiClientError;
      setFields(e.fields ?? {});
      setMsg({ tone: "danger", text: e.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-600">
            <KeyRound size={20} />
          </span>
          <div>
            <h2 className="font-semibold text-zinc-900">Senha</h2>
            <p className="text-sm text-zinc-500">Última troca em {changedAt}.</p>
          </div>
        </div>
        {!open && (
          <button onClick={() => setOpen(true)} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">
            Trocar senha
          </button>
        )}
      </div>
      {msg && <div className="mt-4"><TsAlert tone={msg.tone}>{msg.text}</TsAlert></div>}
      {open && (
        <form onSubmit={submit} className="mt-5 max-w-sm space-y-4" noValidate>
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <TsField label="Senha atual" error={fields.current}>
            <PasswordInput icon={Lock} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} invalid={!!fields.current} required />
          </TsField>
          <TsField label="Nova senha" error={fields.password} hint={<StrengthMeter password={password} />}>
            <PasswordInput icon={Lock} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!fields.password} maxLength={72} />
          </TsField>
          <div className="flex gap-2">
            <TsButton loading={loading} style={{ width: "auto", padding: "0 18px", height: 42 }}>Salvar</TsButton>
            <button type="button" onClick={() => setOpen(false)} className="ts-btn ghost">Cancelar</button>
          </div>
        </form>
      )}
    </section>
  );
}

export function RevokeSession({ id, allOthers, label }: { id?: string; allOthers?: boolean; label: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <button
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        await api("/api/account/sessions", allOthers ? { allOthers: true } : { id }).catch(() => {});
        setLoading(false);
        router.refresh();
      }}
      className="shrink-0 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {loading ? "…" : label}
    </button>
  );
}
