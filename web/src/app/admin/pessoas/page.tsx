"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, Crown, KeyRound, LogOut, Play, Search, ShieldCheck, Unlock } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { formatPhone } from "@/lib/documents";
import { Btn, Card, Drawer } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";

type Person = {
  id: string; name: string; email: string; phone: string | null; createdAt: string; lastSeen: string | null; sessions: number;
  twoFactor: boolean; locked: boolean; disabled: boolean; vip: boolean; admin: boolean; moderator: boolean; wallet: { members: number; seats: number; extra: number } | null;
  companies: { id: string; name: string; role: string; status: string }[];
};
type List = { total: number; page: number; pageSize: number; users: Person[] };

const ago = (iso: string | null) => {
  if (!iso) return "nunca";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 60) return `há ${Math.max(1, m)} min`;
  if (m < 1440) return `há ${Math.round(m / 60)} h`;
  return `há ${Math.round(m / 1440)} d`;
};

export default function AdminPeople() {
  const [role, setRole] = useState<"ADMIN" | "MODERATOR" | null>(null);
  useEffect(() => {
    apiGet<{ role: "ADMIN" | "MODERATOR" }>("/api/admin/me").then((r) => setRole(r.role)).catch(() => {});
  }, []);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<List | null>(null);
  const [open, setOpen] = useState<Person | null>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(() => apiGet<List>(`/api/admin/users?${new URLSearchParams({ page: String(page), ...(q ? { q } : {}), ...(filter ? { filter } : {}) })}`).then(setData), [q, filter, page]);
  useEffect(() => {
    const t = setTimeout(load, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [load, q]);
  useEffect(() => setPage(0), [q, filter]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">Pessoas</h1>
        <p className="text-sm text-zinc-500">Todas as contas: donos, recepção, profissionais e quem ainda não entrou numa empresa. {data && <strong>{data.total}</strong>}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, e-mail ou telefone" className="h-11 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm outline-none focus:border-[#0e9f8e] focus:ring-4 focus:ring-[#0e9f8e]/10" />
        </div>
        <div className="flex rounded-xl border border-zinc-200 bg-white p-1">
          {[["", "Todas"], ["vip", "👑 VIP"], ["no_company", "Sem empresa"], ["locked", "Bloqueadas"]].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)} className={`relative h-9 rounded-lg px-3 text-sm font-semibold ${filter === v ? "text-white" : "text-zinc-600 hover:text-zinc-900"}`}>
              {filter === v && <motion.span layoutId="ppl-filter" className="absolute inset-0 rounded-lg bg-zinc-900" />}
              <span className="relative">{l}</span>
            </button>
          ))}
        </div>
      </div>

      {!data ? <div className="h-64 animate-pulse rounded-2xl bg-white" /> : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            {data.users.map((u, i) => (
              <motion.li key={u.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.3) }}>
                <button onClick={() => setOpen(u)} className={`flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-zinc-50 ${u.disabled ? "opacity-55" : ""}`}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-zinc-700 to-zinc-900 text-xs font-bold text-white">{u.name.split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 font-semibold text-zinc-900">
                      <span className="truncate">{u.name}</span>
                      {u.admin && <span className="rounded bg-zinc-900 px-1.5 text-[10px] font-bold text-white">ADMIN</span>}
                      {u.moderator && <span className="rounded bg-[#0fa39a] px-1.5 text-[10px] font-bold text-white">MOD</span>}
                      {u.vip && <span className="inline-flex items-center gap-0.5 rounded bg-amber-300 px-1.5 text-[10px] font-black text-amber-950"><Crown size={10} /> VIP</span>}
                      {u.twoFactor && <ShieldCheck size={13} className="text-emerald-500" aria-label="2FA ligado" />}
                      {u.locked && <span className="rounded bg-amber-100 px-1.5 text-[10px] font-bold text-amber-700">BLOQUEADA</span>}
                      {u.disabled && <span className="rounded bg-red-100 px-1.5 text-[10px] font-bold text-red-700">DESATIVADA</span>}
                    </p>
                    <p className="truncate text-xs text-zinc-500">{u.email}{u.companies.length ? ` · ${u.companies.map((c) => `${c.name} (${c.role}${c.status !== "ACTIVE" ? ", pendente" : ""})`).join(", ")}` : " · sem empresa"}</p>
                  </div>
                  <span className="hidden shrink-0 text-right text-xs text-zinc-500 sm:block">visto {ago(u.lastSeen)}<br />conta de {new Date(u.createdAt).toLocaleDateString("pt-BR")}</span>
                </button>
              </motion.li>
            ))}
          </ul>
          {data.total > data.pageSize && (
            <div className="flex items-center justify-between border-t border-zinc-100 px-5 py-3 text-sm">
              <span className="text-zinc-500">Página {page + 1} de {Math.ceil(data.total / data.pageSize)}</span>
              <div className="flex gap-2">
                <Btn size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Btn>
                <Btn size="sm" variant="secondary" disabled={(page + 1) * data.pageSize >= data.total} onClick={() => setPage((p) => p + 1)}>Próxima</Btn>
              </div>
            </div>
          )}
        </Card>
      )}

      <PersonDrawer isAdmin={role === "ADMIN"} person={open} onClose={() => setOpen(null)} onDone={(m) => { setToast(m); setOpen(null); load(); }} />
      <AnimatePresence>
        {toast && <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-2xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white shadow-2xl">✓ {toast}</motion.div>}
      </AnimatePresence>
    </div>
  );
}

function PersonDrawer({ person: u, isAdmin, onClose, onDone }: { person: Person | null; isAdmin: boolean; onClose: () => void; onDone: (m: string) => void }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  useEffect(() => setError(""), [u?.id]);
  async function act(action: string) {
    if (!u) return;
    setBusy(action);
    setError("");
    try {
      onDone((await api<{ message: string }>(`/api/admin/users/${u.id}`, { action }, "PATCH")).message);
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <Drawer open={u !== null} onClose={onClose} title={u?.name ?? ""} subtitle={u?.email}>
      {u && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-zinc-50 p-4 text-sm text-zinc-600">
            {u.phone && <p>📱 {formatPhone(u.phone)}</p>}
            <p>Conta criada em {new Date(u.createdAt).toLocaleDateString("pt-BR")} · visto {ago(u.lastSeen)} · {u.sessions} aparelho(s) conectado(s)</p>
            <p>Verificação em duas etapas: <strong className={u.twoFactor ? "text-emerald-600" : "text-zinc-800"}>{u.twoFactor ? "ligada" : "desligada"}</strong></p>
            {u.companies.length > 0 && (
              <ul className="mt-2 space-y-1">{u.companies.map((c) => <li key={c.id}>🏪 {c.name} — {c.role}{c.status !== "ACTIVE" && " (pendente)"}</li>)}</ul>
            )}
          </div>
          <div className="grid gap-2">
            {!isAdmin ? null : u.vip ? (
              <Btn variant="secondary" loading={busy === "unvip"} onClick={() => act("unvip")}><Crown size={15} /> Tirar o VIP</Btn>
            ) : (
              <button onClick={() => act("vip")} disabled={busy !== ""} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-400 text-sm font-black text-amber-950 shadow-[0_12px_24px_-12px_#d9a400] transition hover:-translate-y-px disabled:opacity-50">
                <Crown size={17} /> Tornar VIP
              </button>
            )}
            {isAdmin && u.wallet && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-sm">
                <span className="text-zinc-600">Carteira pessoal: <b className="text-zinc-900">{u.wallet.members}/{u.wallet.seats}</b> pessoas{u.wallet.extra ? ` (${u.wallet.extra} pagas)` : ""}</span>
                <span className="flex gap-1">
                  <Btn size="sm" variant="secondary" loading={busy === "seats_minus"} disabled={!u.wallet.extra} onClick={() => act("seats_minus")}>−1</Btn>
                  <Btn size="sm" loading={busy === "seats_plus"} onClick={() => act("seats_plus")}>+1 vaga</Btn>
                </span>
              </div>
            )}
            {u.locked && <Btn variant="secondary" loading={busy === "unlock"} onClick={() => act("unlock")}><Unlock size={15} /> Desbloquear (errou a senha 5x)</Btn>}
            {!u.admin && !u.moderator && (
              <>
                <Btn variant="secondary" loading={busy === "logout_all"} onClick={() => act("logout_all")}><LogOut size={15} /> Desconectar de todos os aparelhos</Btn>
                {!isAdmin ? null : u.disabled ? (
                  <Btn loading={busy === "enable"} onClick={() => act("enable")}><Play size={15} /> Reativar conta</Btn>
                ) : (
                  <Btn variant="danger" loading={busy === "disable"} onClick={() => act("disable")}><Ban size={15} /> Desativar conta</Btn>
                )}
              </>
            )}
          </div>
          {error && <TsAlert tone="danger">{error}</TsAlert>}
          <p className="flex items-center gap-1.5 text-[11px] text-zinc-400"><KeyRound size={11} /> O admin nunca vê senhas nem as finanças pessoais. Para trocar a senha, a pessoa usa &quot;Esqueci a senha&quot;.</p>
        </div>
      )}
    </Drawer>
  );
}
