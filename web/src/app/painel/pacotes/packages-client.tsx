"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Layers, Plus, Ticket, Wallet } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { formatMoney } from "@/lib/time";
import { TsAlert } from "@/components/auth/fields";
import { Btn, Card, centsFromInput, Drawer, Empty, Label, moneyInput, PageHeader, PInput, PSelect } from "@/components/panel/kit";
import { ClientPicker, MethodPicker, type PickedClient } from "@/components/panel/client-picker";

type Service = { id: string; name: string; color: string; priceCents: number };
type Pkg = {
  id: string; sessions: number; used: number; priceCents: number; soldAt: string; expiresOn: string | null;
  status: "ACTIVE" | "FINISHED" | "EXPIRED" | "CANCELED";
  client: { id: string; name: string; phone: string | null };
  service: { id: string; name: string; color: string };
};
type Data = { today: string; services: Service[]; packages: Pkg[]; stats: { active: number; sessionsLeft: number; prepaidLeftCents: number } };

const br = (d: string) => d.split("-").reverse().join("/");
const STATUS: Record<Pkg["status"], { label: string; tone: string }> = {
  ACTIVE: { label: "Em uso", tone: "bg-emerald-50 text-emerald-700" },
  FINISHED: { label: "Concluído", tone: "bg-zinc-100 text-zinc-600" },
  EXPIRED: { label: "Vencido", tone: "bg-amber-50 text-amber-700" },
  CANCELED: { label: "Cancelado", tone: "bg-red-50 text-red-600" },
};

export function PackagesClient() {
  const [data, setData] = useState<Data | null>(null);
  const [sell, setSell] = useState(false);
  const [toast, setToast] = useState("");
  const [filter, setFilter] = useState<"ACTIVE" | "ALL">("ACTIVE");

  const load = useCallback(() => apiGet<Data>("/api/packages").then(setData).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);
  function done(msg: string) {
    setToast(msg);
    setSell(false);
    load();
    setTimeout(() => setToast(""), 3500);
  }
  async function cancel(p: Pkg) {
    if (!confirm(`Cancelar o pacote de ${p.client.name}? As ${p.sessions - p.used} sessões restantes deixam de valer. Se for devolver dinheiro, estorne no Financeiro.`)) return;
    try {
      await api(`/api/packages/${p.id}`, undefined, "DELETE");
      done("Pacote cancelado");
    } catch (e) {
      setToast((e as ApiClientError).message);
    }
  }

  if (!data) return <div className="h-64 animate-pulse rounded-2xl bg-zinc-100" />;
  const rows = data.packages.filter((p) => filter === "ALL" || p.status === "ACTIVE");

  return (
    <div>
      <PageHeader icon={<Ticket />} title="Pacotes de sessões" subtitle="O cliente paga o pacote e cada atendimento usa uma sessão." action={<Btn onClick={() => setSell(true)}><Plus size={16} /> Vender pacote</Btn>} />
      {toast && <div className="mb-4"><TsAlert tone="ok">{toast}</TsAlert></div>}

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { icon: Ticket, label: "Pacotes em uso", value: String(data.stats.active) },
          { icon: Layers, label: "Sessões a realizar", value: String(data.stats.sessionsLeft) },
          { icon: Wallet, label: "Já pago, a atender", value: formatMoney(data.stats.prepaidLeftCents) },
        ].map((k, i) => (
          <motion.div key={k.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Card className="p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-zinc-500"><span className="grid size-7 place-items-center rounded-lg bg-[var(--brand)]/10 text-[var(--brand)]"><k.icon size={14} /></span>{k.label}</p>
              <p className="mt-2 text-xl font-bold tracking-tight text-zinc-900 tabular-nums">{k.value}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      {data.packages.length === 0 ? (
        <Empty icon={<Ticket size={24} />} title="Nenhum pacote vendido ainda" text="Ex.: 10 sessões de drenagem por R$ 990. Na agenda, ao concluir o atendimento, você escolhe “usar sessão do pacote”." action={<Btn onClick={() => setSell(true)}><Plus size={16} /> Vender pacote</Btn>} />
      ) : (
        <>
          <div className="mb-3 flex justify-end">
            <div className="flex rounded-xl border border-zinc-200 bg-white p-1 text-sm">
              {([["ACTIVE", "Em uso"], ["ALL", "Todos"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k)} className={`h-8 rounded-lg px-3 font-semibold transition ${filter === k ? "bg-[var(--brand)] text-[var(--brand-ink)]" : "text-zinc-600 hover:text-zinc-900"}`}>{l}</button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {rows.length === 0 && <p className="text-sm text-zinc-500">Nenhum pacote em uso.</p>}
            {rows.map((p) => (
              <Card key={p.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-900">{p.client.name}</p>
                    <p className="flex items-center gap-1.5 text-xs text-zinc-500"><span className="size-2 rounded-full" style={{ backgroundColor: p.service.color }} />{p.service.name} · {formatMoney(p.priceCents)}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[p.status].tone}`}>{STATUS[p.status].label}</span>
                </div>
                <div className="mt-4 flex gap-1">
                  {Array.from({ length: p.sessions }, (_, i) => (
                    <span key={i} className={`h-2 flex-1 rounded-full ${i < p.used ? "bg-[var(--brand)]" : "bg-zinc-200"}`} />
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
                  <span><b className="text-zinc-900">{p.used}</b> de {p.sessions} sessões{p.expiresOn && ` · vale até ${br(p.expiresOn)}`}</span>
                  {p.status === "ACTIVE" && <button onClick={() => cancel(p)} className="font-semibold text-red-600 hover:underline">Cancelar</button>}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <SellDrawer open={sell} services={data.services} onClose={() => setSell(false)} onDone={done} />
    </div>
  );
}

function SellDrawer({ open, services, onClose, onDone }: { open: boolean; services: Service[]; onClose: () => void; onDone: (m: string) => void }) {
  const [client, setClient] = useState<PickedClient | null>(null);
  const [serviceId, setServiceId] = useState("");
  const [sessions, setSessions] = useState("10");
  const [price, setPrice] = useState("");
  const [validity, setValidity] = useState("6");
  const [method, setMethod] = useState<"PIX" | "CASH" | "DEBIT" | "CREDIT">("PIX");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const service = services.find((s) => s.id === (serviceId || services[0]?.id));
  const n = Math.max(0, Number(sessions) || 0);
  const full = service ? service.priceCents * n : 0;
  const cents = price ? centsFromInput(price) : full;

  async function save() {
    if (!client || !service) return;
    setError("");
    setSaving(true);
    try {
      await api("/api/packages", { clientId: client.id, serviceId: service.id, sessions: n, priceCents: cents, validityMonths: validity === "0" ? null : Number(validity), method });
      setClient(null);
      setPrice("");
      onDone(`Pacote vendido para ${client.name.split(" ")[0]}`);
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title="Vender pacote" subtitle="O pagamento entra no caixa agora." footer={<Btn onClick={save} loading={saving} disabled={!client || !service || n < 2} className="h-11 w-full">Receber {formatMoney(cents)}</Btn>}>
      <div className="space-y-4">
        <div><Label>Cliente</Label><ClientPicker value={client} onChange={setClient} /></div>
        <label className="block">
          <Label>Serviço</Label>
          <PSelect value={service?.id ?? ""} onChange={(e) => setServiceId(e.target.value)}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {formatMoney(s.priceCents)}</option>)}
          </PSelect>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><Label>Sessões</Label><PInput type="number" min={2} max={100} value={sessions} onChange={(e) => setSessions(e.target.value)} /></label>
          <label className="block">
            <Label>Validade</Label>
            <PSelect value={validity} onChange={(e) => setValidity(e.target.value)}>
              {[["3", "3 meses"], ["6", "6 meses"], ["12", "1 ano"], ["0", "Sem validade"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </PSelect>
          </label>
        </div>
        <label className="block">
          <Label hint={full ? `avulso sairia ${formatMoney(full)}` : undefined}>Valor do pacote</Label>
          <PInput value={price || moneyInput(full)} inputMode="numeric" onChange={(e) => setPrice(moneyInput(centsFromInput(e.target.value)))} />
          {full > 0 && cents < full && <p className="mt-1 text-xs font-semibold text-emerald-700">Desconto de {Math.round((1 - cents / full) * 100)}% para o cliente</p>}
        </label>
        <div><Label>Forma de pagamento</Label><MethodPicker value={method} onChange={setMethod} /></div>
        {error && <TsAlert tone="danger">{error}</TsAlert>}
      </div>
    </Drawer>
  );
}
