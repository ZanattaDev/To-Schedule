"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { AlertTriangle, CalendarClock, Pencil, Plus, Repeat, TrendingUp, Users, Wallet } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { formatMoney } from "@/lib/time";
import { TsAlert } from "@/components/auth/fields";
import { Btn, Card, centsFromInput, Drawer, Empty, Label, moneyInput, PageHeader, PInput, PSelect } from "@/components/panel/kit";
import { ClientPicker, MethodPicker, type PickedClient } from "@/components/panel/client-picker";

type Service = { id: string; name: string; color: string; priceCents: number };
type Plan = { id: string; name: string; priceCents: number; usesPerMonth: number | null; serviceIds: string[]; active: boolean; subscribers: number };
type Sub = {
  id: string; status: "ACTIVE" | "CANCELED"; paidUntil: string; overdue: boolean; usesThisMonth: number;
  client: { id: string; name: string; phone: string | null };
  plan: { id: string; name: string; priceCents: number; usesPerMonth: number | null };
};
type Data = { today: string; services: Service[]; plans: Plan[]; subscriptions: Sub[]; stats: { active: number; overdue: number; mrrCents: number; receivedMonthCents: number } };

const br = (d: string) => d.split("-").reverse().join("/");
type Method = "PIX" | "CASH" | "DEBIT" | "CREDIT";

export function SubscriptionsClient() {
  const [data, setData] = useState<Data | null>(null);
  const [toast, setToast] = useState("");
  const [planDrawer, setPlanDrawer] = useState<Plan | "new" | null>(null);
  const [subDrawer, setSubDrawer] = useState(false);
  const [payDrawer, setPayDrawer] = useState<Sub | null>(null);
  const [filter, setFilter] = useState<"ACTIVE" | "OVERDUE" | "CANCELED">("ACTIVE");

  const load = useCallback(() => apiGet<Data>("/api/subscriptions").then(setData).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);
  function done(msg: string) {
    setToast(msg);
    setPlanDrawer(null);
    setSubDrawer(false);
    setPayDrawer(null);
    load();
    setTimeout(() => setToast(""), 3500);
  }

  if (!data) return <div className="h-64 animate-pulse rounded-2xl bg-zinc-100" />;
  const s = data.stats;
  const subs = data.subscriptions.filter((x) => (filter === "CANCELED" ? x.status === "CANCELED" : filter === "OVERDUE" ? x.overdue : x.status === "ACTIVE"));

  return (
    <div>
      <PageHeader
        icon={<Repeat />}
        title="Assinaturas"
        subtitle="Clube do cliente: paga por mês e usa os serviços do plano."
        action={
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={() => setPlanDrawer("new")}><Plus size={16} /> Plano</Btn>
            <Btn onClick={() => setSubDrawer(true)} disabled={!data.plans.some((p) => p.active)}><Plus size={16} /> Novo assinante</Btn>
          </div>
        }
      />
      {toast && <div className="mb-4"><TsAlert tone="ok">{toast}</TsAlert></div>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat i={0} icon={Users} label="Assinantes ativos" value={String(s.active)} />
        <Stat i={1} icon={TrendingUp} label="Receita recorrente" value={formatMoney(s.mrrCents)} sub="por mês" />
        <Stat i={2} icon={Wallet} label="Recebido no mês" value={formatMoney(s.receivedMonthCents)} />
        <Stat i={3} icon={AlertTriangle} label="Mensalidade vencida" value={String(s.overdue)} tone={s.overdue ? "#e0821e" : undefined} />
      </div>

      <h2 className="mb-3 font-semibold text-zinc-900">Planos</h2>
      {data.plans.length === 0 ? (
        <Empty icon={<Repeat size={24} />} title="Crie seu primeiro plano" text="Ex.: “Clube do Corte” por R$ 120/mês com 4 cortes. O cliente paga a mensalidade e na agenda o atendimento sai como pago pela assinatura." action={<Btn onClick={() => setPlanDrawer("new")}><Plus size={16} /> Criar plano</Btn>} />
      ) : (
        <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.plans.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Card className={`relative h-full overflow-hidden p-5 ${p.active ? "" : "opacity-60"}`}>
                <div className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-[var(--brand)]/10 blur-2xl" />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-zinc-900">{p.name}</p>
                    <p className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">{formatMoney(p.priceCents)}<span className="text-sm font-medium text-zinc-500">/mês</span></p>
                  </div>
                  <button onClick={() => setPlanDrawer(p)} className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700" aria-label="Editar plano"><Pencil size={15} /></button>
                </div>
                <p className="mt-3 text-sm text-zinc-600">{p.usesPerMonth ? `${p.usesPerMonth} uso(s) por mês` : "Uso ilimitado"} · {p.serviceIds.length ? p.serviceIds.map((id) => data.services.find((x) => x.id === id)?.name).filter(Boolean).join(", ") : "todos os serviços"}</p>
                <p className="mt-3 text-xs font-semibold text-[var(--brand)]">{p.subscribers} assinante(s){!p.active && " · desativado"}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {data.plans.length > 0 && (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-zinc-900">Assinantes</h2>
            <div className="flex rounded-xl border border-zinc-200 bg-white p-1 text-sm">
              {([["ACTIVE", "Ativos"], ["OVERDUE", "Vencidos"], ["CANCELED", "Cancelados"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k)} className={`h-8 rounded-lg px-3 font-semibold transition ${filter === k ? "bg-[var(--brand)] text-[var(--brand-ink)]" : "text-zinc-600 hover:text-zinc-900"}`}>{l}</button>
              ))}
            </div>
          </div>
          <Card className="divide-y divide-zinc-100">
            {subs.length === 0 && <p className="p-6 text-center text-sm text-zinc-500">Ninguém aqui.</p>}
            {subs.map((x) => (
              <div key={x.id} className="flex flex-wrap items-center gap-3 p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--brand)]/10 text-xs font-bold text-[var(--brand)]">{x.client.name.split(" ").slice(0, 2).map((w) => w[0]).join("")}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-zinc-900">{x.client.name}</p>
                  <p className="text-xs text-zinc-500">{x.plan.name} · {x.plan.usesPerMonth ? `${x.usesThisMonth}/${x.plan.usesPerMonth} usos no mês` : `${x.usesThisMonth} uso(s) no mês`}</p>
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${x.status === "CANCELED" ? "bg-zinc-100 text-zinc-500" : x.overdue ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                  <CalendarClock size={12} /> {x.status === "CANCELED" ? "Cancelada" : x.overdue ? `Venceu ${br(x.paidUntil)}` : `Pago até ${br(x.paidUntil)}`}
                </span>
                <Btn size="sm" variant={x.overdue || x.status === "CANCELED" ? "primary" : "secondary"} onClick={() => setPayDrawer(x)}>
                  {x.status === "CANCELED" ? "Reativar" : "Mensalidade"}
                </Btn>
              </div>
            ))}
          </Card>
        </>
      )}

      <PlanDrawer key={planDrawer === "new" ? "new" : planDrawer?.id ?? "x"} plan={planDrawer} services={data.services} onClose={() => setPlanDrawer(null)} onDone={done} />
      <SubscribeDrawer open={subDrawer} plans={data.plans.filter((p) => p.active)} onClose={() => setSubDrawer(false)} onDone={done} />
      <PayDrawer key={payDrawer?.id ?? "none"} sub={payDrawer} onClose={() => setPayDrawer(null)} onDone={done} />
    </div>
  );
}

function Stat({ icon: Icon, label, value, sub, i, tone }: { icon: typeof Users; label: string; value: string; sub?: string; i: number; tone?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
      <Card className="h-full p-4">
        <p className="flex items-center gap-2 text-xs font-medium text-zinc-500">
          <span className="grid size-7 place-items-center rounded-lg bg-[var(--brand)]/10 text-[var(--brand)]" style={tone ? { color: tone, backgroundColor: `${tone}18` } : undefined}><Icon size={14} /></span>
          {label}
        </p>
        <p className="mt-2 text-xl font-bold tracking-tight text-zinc-900 tabular-nums">{value}</p>
        {sub && <p className="text-xs text-zinc-500">{sub}</p>}
      </Card>
    </motion.div>
  );
}

function PlanDrawer({ plan, services, onClose, onDone }: { plan: Plan | "new" | null; services: Service[]; onClose: () => void; onDone: (m: string) => void }) {
  const edit = plan && plan !== "new" ? plan : null;
  const [name, setName] = useState(edit?.name ?? "");
  const [price, setPrice] = useState(edit ? moneyInput(edit.priceCents) : "");
  const [unlimited, setUnlimited] = useState(edit ? edit.usesPerMonth === null : false);
  const [uses, setUses] = useState(String(edit?.usesPerMonth ?? 4));
  const [ids, setIds] = useState<string[]>(edit?.serviceIds ?? []);
  const [active, setActive] = useState(edit?.active ?? true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    setError("");
    setSaving(true);
    try {
      const body = { name, priceCents: centsFromInput(price), usesPerMonth: unlimited ? null : Math.max(1, Number(uses) || 1), serviceIds: ids, active };
      if (edit) await api(`/api/subscriptions/plans/${edit.id}`, body, "PATCH");
      else await api("/api/subscriptions", body);
      onDone(edit ? "Plano atualizado" : "Plano criado");
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer open={plan !== null} onClose={onClose} title={edit ? "Editar plano" : "Novo plano"} subtitle="O valor novo vale a partir da próxima mensalidade." footer={<Btn onClick={save} loading={saving} className="h-11 w-full">Salvar plano</Btn>}>
      <div className="space-y-4">
        <label className="block"><Label>Nome</Label><PInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Clube do Corte" maxLength={60} /></label>
        <label className="block"><Label>Valor por mês</Label><PInput value={price} inputMode="numeric" onChange={(e) => setPrice(moneyInput(centsFromInput(e.target.value)))} placeholder="120,00" /></label>
        <div>
          <Label>Usos por mês</Label>
          <div className="flex items-center gap-3">
            <PInput type="number" min={1} max={100} value={uses} disabled={unlimited} onChange={(e) => setUses(e.target.value)} className="w-28" />
            <label className="flex items-center gap-2 text-sm text-zinc-700"><input type="checkbox" checked={unlimited} onChange={(e) => setUnlimited(e.target.checked)} /> Ilimitado</label>
          </div>
        </div>
        <div>
          <Label hint={ids.length ? `${ids.length} selecionado(s)` : "nenhum = todos"}>Serviços incluídos</Label>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => {
              const on = ids.includes(s.id);
              return (
                <button key={s.id} type="button" onClick={() => setIds((x) => (on ? x.filter((i) => i !== s.id) : [...x, s.id]))} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-transparent text-white" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`} style={on ? { backgroundColor: s.color } : undefined}>
                  {s.name}
                </button>
              );
            })}
          </div>
        </div>
        {edit && <label className="flex items-center gap-2 text-sm text-zinc-700"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Plano à venda (desmarque para não aceitar novos assinantes)</label>}
        {error && <TsAlert tone="danger">{error}</TsAlert>}
      </div>
    </Drawer>
  );
}

function SubscribeDrawer({ open, plans, onClose, onDone }: { open: boolean; plans: Plan[]; onClose: () => void; onDone: (m: string) => void }) {
  const [client, setClient] = useState<PickedClient | null>(null);
  const [planId, setPlanId] = useState("");
  const [method, setMethod] = useState<Method>("PIX");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const plan = plans.find((p) => p.id === (planId || plans[0]?.id));

  async function save() {
    if (!client || !plan) return;
    setError("");
    setSaving(true);
    try {
      await api("/api/subscriptions/members", { clientId: client.id, planId: plan.id, method });
      setClient(null);
      onDone(`${client.name.split(" ")[0]} agora assina ${plan.name}`);
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title="Novo assinante" subtitle="A primeira mensalidade é registrada agora." footer={<Btn onClick={save} loading={saving} disabled={!client || !plan} className="h-11 w-full">Receber {plan ? formatMoney(plan.priceCents) : ""} e assinar</Btn>}>
      <div className="space-y-4">
        <div><Label>Cliente</Label><ClientPicker value={client} onChange={setClient} /></div>
        <label className="block">
          <Label>Plano</Label>
          <PSelect value={plan?.id ?? ""} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {formatMoney(p.priceCents)}/mês</option>)}
          </PSelect>
        </label>
        <div><Label>Forma de pagamento</Label><MethodPicker value={method} onChange={setMethod} /></div>
        {error && <TsAlert tone="danger">{error}</TsAlert>}
      </div>
    </Drawer>
  );
}

function PayDrawer({ sub, onClose, onDone }: { sub: Sub | null; onClose: () => void; onDone: (m: string) => void }) {
  const [method, setMethod] = useState<Method>("PIX");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  async function run(action: "pay" | "cancel" | "reactivate") {
    if (!sub) return;
    if (action === "cancel" && !confirm(`Cancelar a assinatura de ${sub.client.name}?`)) return;
    setError("");
    setBusy(action);
    try {
      const r = await api<{ paidUntil?: string }>(`/api/subscriptions/members/${sub.id}`, action === "cancel" ? { action } : { action, method }, "PATCH");
      onDone(action === "cancel" ? "Assinatura cancelada" : `Mensalidade registrada · pago até ${br(r.paidUntil ?? "")}`);
    } catch (e) {
      setError((e as ApiClientError).message);
    } finally {
      setBusy("");
    }
  }

  return (
    <Drawer open={sub !== null} onClose={onClose} title={sub?.client.name ?? ""} subtitle={sub ? `${sub.plan.name} · ${formatMoney(sub.plan.priceCents)}/mês` : ""}>
      {sub && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-zinc-900 p-5 text-white">
            <p className="text-xs text-white/60">{sub.status === "CANCELED" ? "Assinatura cancelada" : sub.overdue ? "Mensalidade vencida em" : "Pago até"}</p>
            <p className="mt-1 text-2xl font-bold">{sub.status === "CANCELED" ? "Reativar cobra o mês" : br(sub.paidUntil)}</p>
          </div>
          <div><Label>Forma de pagamento</Label><MethodPicker value={method} onChange={setMethod} /></div>
          <Btn onClick={() => run(sub.status === "CANCELED" ? "reactivate" : "pay")} loading={busy === "pay" || busy === "reactivate"} className="h-11 w-full">
            Receber {formatMoney(sub.plan.priceCents)} {sub.status === "CANCELED" ? "e reativar" : "(mais 1 mês)"}
          </Btn>
          {sub.status === "ACTIVE" && <Btn variant="danger" onClick={() => run("cancel")} loading={busy === "cancel"} className="w-full">Cancelar assinatura</Btn>}
          {error && <TsAlert tone="danger">{error}</TsAlert>}
        </div>
      )}
    </Drawer>
  );
}
