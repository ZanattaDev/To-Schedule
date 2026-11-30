import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/panel/kit";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { ChangePassword, RevokeSession, TwoFactor } from "./security-client";

const EVENT_LABELS: Record<string, string> = {
  login_ok: "Entrou",
  login_fail: "Senha errada",
  locked: "Conta bloqueada por tentativas",
  logout: "Saiu",
  signup: "Conta criada",
  "2fa_ok": "Entrou com 2FA",
  "2fa_fail": "Código 2FA errado",
  "2fa_on": "2FA ligado",
  "2fa_off": "2FA desligado",
  reset_request: "Pediu redefinição de senha",
  reset_ok: "Redefiniu a senha",
  password_change: "Trocou a senha",
  sessions_revoked: "Desconectou aparelhos",
  export: "Exportou relatório",
  payment_voided: "Estornou pagamento",
  client_erased: "Apagou dados de cliente (LGPD)",
};

function device(ua: string | null) {
  if (!ua) return "Aparelho desconhecido";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Outro";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  return `${browser} · ${os}`;
}

const fmt = (d: Date) =>
  d.toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

export default async function SecurityPage() {
  const user = await requireUser();
  const current = await getSession();
  const [sessions, events] = await Promise.all([
    db.session.findMany({ where: { userId: user.id, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: "desc" } }),
    db.authEvent.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader icon={<ShieldCheck />} title="Segurança da conta" subtitle="Proteja seu acesso e veja de onde sua conta está sendo usada." />

      <TwoFactor enabled={user.totpEnabled} />
      <ChangePassword email={user.email} changedAt={fmt(user.passwordChangedAt)} />

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-zinc-900">Aparelhos conectados</h2>
            <p className="text-sm text-zinc-500">Não reconhece algum? Desconecte e troque a senha.</p>
          </div>
          {sessions.length > 1 && <RevokeSession allOthers label="Desconectar os outros" />}
        </div>
        <ul className="mt-4 divide-y divide-zinc-100">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-900">
                  {device(s.userAgent)}
                  {s.id === current?.id && (
                    <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">este aparelho</span>
                  )}
                </p>
                <p className="text-xs text-zinc-500">
                  {s.ip ?? "IP oculto"} · ativo em {fmt(s.lastSeenAt)}
                </p>
              </div>
              {s.id !== current?.id && <RevokeSession id={s.id} label="Desconectar" />}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="font-semibold text-zinc-900">Atividade recente</h2>
        <ul className="mt-4 space-y-2">
          {events.map((e) => {
            const bad = ["login_fail", "2fa_fail", "locked"].includes(e.type);
            return (
              <li key={e.id} className="flex items-center justify-between gap-3 text-sm">
                <span className={bad ? "font-medium text-red-600" : "text-zinc-800"}>
                  {EVENT_LABELS[e.type] ?? e.type}
                </span>
                <span className="shrink-0 text-xs text-zinc-500">
                  {fmt(e.createdAt)} · {device(e.userAgent)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
