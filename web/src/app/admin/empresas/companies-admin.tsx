"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Ban, CalendarPlus, Crown, Mail, MapPin, Phone, Play, Search, Sparkles, Users } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { formatDocument, formatPhone } from "@/lib/documents";
import { getSegment, SEGMENTS } from "@/lib/segments";
import { Btn, Card, Drawer, Label, PInput } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";

type Company = {
  id: string; name: string; legalName: string; segment: string; documentType: string; document: string; city: string | null; state: string | null;
  color: string; createdAt: string; plan: string; planUntil: string | null; vip: boolean; pro: boolean; planLabel: string;
  suspendedAt: string | null; suspendReason: string | null;
  owner: { name: string; email: string; phone: string | null } | null; members: number; clients: number; appointments30d: number;
};
type List = { total: number; page: number; pageSize: number; companies: Company[] };

export function PlanBadge({ c }: { c: Pick<Company, "vip" | "pro" | "planLabel" | "suspendedAt"> }) {
  if (c.suspendedAt) return <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600 ring-1 ring-red-200"><Ban size={11} /> Suspensa</span>;
  if (c.vip) return <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 px-2.5 py-1 text-[11px] font-black text-amber-950 shadow-sm"><Crown size={11} /> VIP</span>;
  if (c.pro) return <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-700 ring-1 ring-teal-200"><Sparkles size={11} /> {c.planLabel}</span>;
  return <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600">{c.planLabel}</span>;
}

function useRole() {
  const [role, setRole] = useState<"ADMIN" | "MODERATOR" | null>(null);
  useEffect(() => {
    apiGet<{ role: "ADMIN" | "MODERATOR" }>("/api/admin/me").then((r) => setRole(r.role)).catch(() => {});
  }, []);
  return role;
}

export function CompaniesAdmin() {
  const role = useRole();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [segment, setSegment] = useState("");
  const [doc, setDoc] = useState("");
  const [plan, setPlan] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<List | null>(null);
  const [open, setOpen] = useState<Company | null>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(() => {
    const p = new URLSearchParams({ page: String(page), ...(q ? { q } : {}), ...(segment ? { segment } : {}), ...(doc ? { doc } : {}), ...(plan ? { plan } : {}) });
    return apiGet<List>(`/api/admin/companies?${p}`).then(setData);
  }, [q, segment, doc, plan, page]);
  useEffect(() => {
    const t = setTimeout(load, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [load, q]);
  useEffect(() => setPage(0), [q, segment, doc, plan]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">Empresas</h1>
          <p className="text-sm text-zinc-500">Barbearias, salões, clínicas e autônomos cadastrados. {data && <strong>{data.total}</strong>}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, dono, e-mail, cidade ou CNPJ/CPF" className="h-11 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm outline-none focus:border-[#0e9f8e] focus:ring-4 focus:ring-[#0e9f8e]/10" />
        </div>
        <Select value={segment} onChange={setSegment} options={[["", "Todos os tipos"], ...SEGMENTS.map((s) => [s.id, `${s.emoji} ${s.label}`] as [string, string])]} />
        <Select value={doc} onChange={setDoc} options={[["", "CNPJ e CPF"], ["CNPJ", "🏢 Empresas (CNPJ)"], ["CPF", "🙋 Autônomos (CPF)"]]} />
        <Select value={plan} onChange={setPlan} options={[["", "Todos os planos"], ["VIP", "👑 VIP"], ["PRO", "✨ Pro / teste"], ["FREE", "Grátis / vencido"], ["SUSPENDED", "⛔ Suspensas"]]} />
      </div>

      {!data ? <div className="h-64 animate-pulse rounded-2xl bg-white" /> : data.companies.length === 0 ? (
        <Card className="p-10 text-center text-sm text-zinc-500">Nenhuma empresa com esses filtros.</Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_.9fr_.9fr_auto] gap-4 border-b border-zinc-100 bg-zinc-50/70 px-5 py-2.5 text-[11px] font-bold tracking-wide text-zinc-500 uppercase lg:grid">
            <span>Empresa</span><span>Dono</span><span>Uso (30d)</span><span>Criada</span><span>Plano</span>
          </div>
          <ul className="divide-y divide-zinc-100">
            {data.companies.map((c, i) => {
              const seg = getSegment(c.segment);
              return (
                <motion.li key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.3) }}>
                  <button onClick={() => setOpen(c)} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left transition hover:bg-zinc-50 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_.9fr_.9fr_auto] ${c.suspendedAt ? "bg-red-50/40" : ""}`}>
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold text-white" style={{ backgroundColor: c.color }}>{c.name[0]?.toUpperCase()}</span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-zinc-900">{c.name}</p>
                        <p className="truncate text-xs text-zinc-500">{seg.emoji} {seg.label} · {c.documentType === "CPF" ? "Autônomo (CPF)" : "CNPJ"}{c.city && ` · ${c.city}/${c.state}`}</p>
                      </div>
                    </div>
                    <div className="lg:hidden"><PlanBadge c={c} /></div>
                    <div className="hidden min-w-0 lg:block">
                      <p className="truncate text-sm text-zinc-800">{c.owner?.name ?? "—"}</p>
                      <p className="truncate text-xs text-zinc-500">{c.owner?.email}</p>
                    </div>
                    <p className="text-xs text-zinc-500 lg:text-sm lg:text-zinc-700"><span className="lg:hidden">{c.owner?.name} · </span>{c.members} pessoas · {c.clients} clientes · {c.appointments30d} agend.</p>
                    <p className="hidden text-sm text-zinc-600 lg:block">{new Date(c.createdAt).toLocaleDateString("pt-BR")}</p>
                    <div className="hidden lg:block"><PlanBadge c={c} /></div>
                  </button>
                </motion.li>
              );
            })}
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

      <CompanyDrawer isAdmin={role === "ADMIN"} company={open} onClose={() => setOpen(null)} onDone={(m) => { setToast(m); setOpen(null); load(); }} />
      <AnimatePresence>
        {toast && <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-2xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white shadow-2xl">✓ {toast}</motion.div>}
      </AnimatePresence>
    </div>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#0e9f8e]">
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

function CompanyDrawer({ company: c, isAdmin, onClose, onDone }: { company: Company | null; isAdmin: boolean; onClose: () => void; onDone: (m: string) => void }) {
  const [until, setUntil] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    setError("");
    setReason("");
    setUntil(new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10));
  }, [c?.id]);

  async function act(body: Record<string, unknown>) {
    if (!c) return;
    setError("");
    setBusy(String(body.action));
    try {
      const r = await api<{ message: string }>(`/api/admin/companies/${c.id}`, body, "PATCH");
      onDone(r.message);
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setBusy("");
    }
  }

  return (
    <Drawer open={c !== null} onClose={onClose} title={c?.name ?? ""} subtitle={c ? <PlanBadge c={c} /> : null}>
      {c && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-zinc-50 p-4 text-sm">
            <p className="font-semibold text-zinc-900">{c.legalName}</p>
            <p className="text-zinc-500">{c.documentType} {formatDocument(c.document)} · {getSegment(c.segment).label}</p>
            {c.city && <p className="mt-1 flex items-center gap-1.5 text-zinc-500"><MapPin size={13} /> {c.city}/{c.state}</p>}
            <p className="mt-1 text-zinc-500">Criada em {new Date(c.createdAt).toLocaleDateString("pt-BR")}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[["Pessoas", c.members], ["Clientes", c.clients], ["Agend. 30d", c.appointments30d]].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-white py-2"><p className="text-lg font-bold text-zinc-900">{v}</p><p className="text-[11px] text-zinc-500">{l}</p></div>
              ))}
            </div>
          </div>

          {c.owner && (
            <div className="text-sm">
              <p className="mb-1.5 text-xs font-bold tracking-wide text-zinc-500 uppercase">Dono</p>
              <p className="font-semibold text-zinc-900">{c.owner.name}</p>
              <p className="flex items-center gap-1.5 text-zinc-600"><Mail size={13} /> {c.owner.email}</p>
              {c.owner.phone && (
                <a href={`https://wa.me/55${c.owner.phone}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-emerald-700 hover:underline"><Phone size={13} /> {formatPhone(c.owner.phone)} (WhatsApp)</a>
              )}
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-bold tracking-wide text-zinc-500 uppercase">Plano</p>
            <div className="grid gap-2">
              {!isAdmin ? null : c.vip ? (
                <Btn variant="secondary" loading={busy === "unvip"} onClick={() => act({ action: "unvip" })}><Crown size={15} /> Tirar o VIP</Btn>
              ) : (
                <button onClick={() => act({ action: "vip" })} disabled={busy !== ""} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-400 text-sm font-black text-amber-950 shadow-[0_12px_24px_-12px_#d9a400] transition hover:-translate-y-px disabled:opacity-50">
                  <Crown size={17} /> Tornar VIP (Pro de cortesia, sem prazo)
                </button>
              )}
              <div className="grid grid-cols-3 gap-2">
                {[7, 30, 90].map((d) => <Btn key={d} variant="secondary" size="sm" loading={busy === "extend"} onClick={() => act({ action: "extend", days: d })}><CalendarPlus size={13} /> +{d} dias</Btn>)}
              </div>
              {isAdmin && <div className="flex gap-2">
                <PInput type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="!h-10" />
                <Btn size="sm" variant="secondary" className="!h-10" loading={busy === "pro_until"} onClick={() => act({ action: "pro_until", until })}>Pro até</Btn>
              </div>}
              {isAdmin && <div className="grid grid-cols-2 gap-2">
                <Btn size="sm" variant="secondary" loading={busy === "pro_forever"} onClick={() => act({ action: "pro_forever" })}><Sparkles size={13} /> Pro sem prazo</Btn>
                <Btn size="sm" variant="ghost" loading={busy === "free"} onClick={() => act({ action: "free" })}>Voltar p/ Grátis</Btn>
              </div>}
              {!isAdmin && <p className="text-xs text-zinc-500">Como moderador, você pode estender o teste. VIP e planos ficam com o admin.</p>}
            </div>
          </div>

          {isAdmin && <div>
            <p className="mb-2 text-xs font-bold tracking-wide text-zinc-500 uppercase">Acesso</p>
            {c.suspendedAt ? (
              <div className="space-y-2">
                <TsAlert tone="danger">Suspensa desde {new Date(c.suspendedAt).toLocaleDateString("pt-BR")}: {c.suspendReason}</TsAlert>
                <Btn className="w-full" loading={busy === "unsuspend"} onClick={() => act({ action: "unsuspend" })}><Play size={15} /> Reativar empresa</Btn>
              </div>
            ) : (
              <div className="space-y-2">
                <Label hint="a equipe perde o acesso ao painel">Suspender</Label>
                <PInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo (ex.: uso indevido)" maxLength={200} />
                <Btn variant="danger" className="w-full" disabled={reason.trim().length < 3} loading={busy === "suspend"} onClick={() => act({ action: "suspend", reason })}><Ban size={15} /> Suspender empresa</Btn>
              </div>
            )}
          </div>}
          {error && <TsAlert tone="danger">{error}</TsAlert>}
          <p className="flex items-center gap-1.5 text-[11px] text-zinc-400"><Users size={11} /> Por privacidade, o admin não vê os clientes nem as finanças pessoais da equipe.</p>
        </div>
      )}
    </Drawer>
  );
}
