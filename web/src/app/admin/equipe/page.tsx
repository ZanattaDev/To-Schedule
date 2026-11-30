"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Crown, Lock, Mail, ShieldAlert, ShieldCheck, UserMinus, UserPlus, Wrench } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { Btn, Card, Label, PInput } from "@/components/panel/kit";
import { PasswordInput, TsAlert } from "@/components/auth/fields";

type Staff = { id: string; name: string; email: string; role: "ADMIN" | "MODERATOR"; twoFactor: boolean; disabled: boolean; since: string };
type Data = { meId: string; canManage: boolean; staff: Staff[] };

const ROLES = [
  { id: "ADMIN", label: "Admin", icon: Crown, desc: "Faz tudo: VIP, planos, suspender, desativar e gerenciar esta equipe." },
  { id: "MODERATOR", label: "Moderador", icon: Wrench, desc: "Suporte: vê tudo, estende teste grátis, desbloqueia e desconecta contas." },
] as const;

export default function AdminTeam() {
  const [data, setData] = useState<Data | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "MODERATOR">("MODERATOR");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [confirm, setConfirm] = useState<Staff | null>(null);

  const load = useCallback(() => apiGet<Data>("/api/admin/staff").then(setData), []);
  useEffect(() => {
    load();
  }, [load]);

  async function save(targetEmail: string, newRole: "ADMIN" | "MODERATOR" | "NONE", key: string) {
    setMsg(null);
    setBusy(key);
    try {
      const r = await api<{ message: string }>("/api/admin/staff", { email: targetEmail, role: newRole, password });
      setMsg({ tone: "ok", text: r.message });
      setEmail("");
      setPassword("");
      setConfirm(null);
      load();
    } catch (e) {
      setMsg({ tone: "danger", text: (e as ApiClientError).message });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">Equipe do painel</h1>
        <p className="text-sm text-zinc-500">Quem pode entrar nesta central e o que cada um pode fazer.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ROLES.map((r) => (
          <div key={r.id} className="flex gap-3 rounded-2xl border border-zinc-200 bg-white p-4">
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-white ${r.id === "ADMIN" ? "bg-gradient-to-br from-[#0e9f8e] to-[#34c3ae]" : "bg-gradient-to-br from-[#0fa39a] to-[#5fd3c9]"}`}><r.icon size={18} /></span>
            <div><p className="font-bold text-zinc-900">{r.label}</p><p className="text-sm text-zinc-500">{r.desc}</p></div>
          </div>
        ))}
      </div>

      {data?.canManage && (
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900"><UserPlus size={17} className="text-[#0e9f8e]" /> Adicionar pessoa à equipe</h2>
          <p className="mt-1 text-sm text-zinc-500">A pessoa precisa já ter conta no site. No primeiro acesso ao painel, ela vai precisar ligar a verificação em duas etapas.</p>
          <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); save(email, role, "add"); }}>
            <label className="block">
              <Label>E-mail da conta</Label>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
                <PInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="pessoa@email.com" className="pl-9" required />
              </div>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map((r) => (
                <button key={r.id} type="button" onClick={() => setRole(r.id)} className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${role === r.id ? "border-transparent bg-zinc-900 text-white" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}>
                  <r.icon size={16} /> {r.label}
                </button>
              ))}
            </div>
            <div className="ts-field">
              <Label hint="por segurança">Confirme com a sua senha</Label>
              <PasswordInput icon={Lock} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            </div>
            <Btn type="submit" loading={busy === "add"} disabled={!email || !password}><UserPlus size={16} /> Adicionar como {role === "ADMIN" ? "admin" : "moderador"}</Btn>
          </form>
        </Card>
      )}

      <AnimatePresence>{msg && <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><TsAlert tone={msg.tone}>{msg.text}</TsAlert></motion.div>}</AnimatePresence>

      <Card className="overflow-hidden">
        <div className="border-b border-zinc-100 px-5 py-3.5"><h2 className="font-semibold text-zinc-900">Quem tem acesso {data && <span className="text-zinc-400">· {data.staff.length}</span>}</h2></div>
        {!data ? <div className="h-32 animate-pulse" /> : (
          <ul className="divide-y divide-zinc-100">
            {data.staff.map((s) => {
              const me = s.id === data.meId;
              const r = ROLES.find((x) => x.id === s.role)!;
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-full text-white ${s.role === "ADMIN" ? "bg-gradient-to-br from-[#0e9f8e] to-[#34c3ae]" : "bg-gradient-to-br from-[#0fa39a] to-[#5fd3c9]"}`}><r.icon size={17} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-semibold text-zinc-900">{s.name}{me && <span className="text-xs font-medium text-zinc-400">(você)</span>}</p>
                    <p className="truncate text-xs text-zinc-500">{s.email} · {r.label}</p>
                  </div>
                  {s.twoFactor ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"><ShieldCheck size={12} /> 2FA ligado</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700"><ShieldAlert size={12} /> sem 2FA</span>
                  )}
                  {data.canManage && !me && (
                    <div className="flex gap-1.5">
                      <Btn size="sm" variant="secondary" onClick={() => { setEmail(s.email); setRole(s.role === "ADMIN" ? "MODERATOR" : "ADMIN"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                        Tornar {s.role === "ADMIN" ? "moderador" : "admin"}
                      </Btn>
                      <Btn size="sm" variant="danger" onClick={() => setConfirm(s)}><UserMinus size={13} /> Remover</Btn>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <AnimatePresence>
        {confirm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-zinc-950/40 p-4 backdrop-blur-sm" onClick={() => setConfirm(null)}>
            <motion.div initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
              <h3 className="text-lg font-bold text-zinc-900">Remover {confirm.name.split(" ")[0]} da equipe?</h3>
              <p className="mt-1 text-sm text-zinc-500">A pessoa perde o acesso ao painel admin na hora e é desconectada. A conta dela no site continua normal.</p>
              <div className="ts-field mt-4">
                <Label>Confirme com a sua senha</Label>
                <PasswordInput icon={Lock} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus />
              </div>
              <div className="mt-5 flex gap-2">
                <Btn variant="danger" className="flex-1" loading={busy === "remove"} disabled={!password} onClick={() => save(confirm.email, "NONE", "remove")}>Remover</Btn>
                <Btn variant="secondary" onClick={() => setConfirm(null)}>Cancelar</Btn>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
