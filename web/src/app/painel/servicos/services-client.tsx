"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Clock, Pencil, Plus, Scissors, Users } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { formatMoney } from "@/lib/time";
import { Btn, Card, ColorPicker, Drawer, Empty, Label, PALETTE, PInput, PageHeader, Switch, centsFromInput, moneyInput } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";

type Provider = { id: string; name: string; color: string };
type Service = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  color: string;
  active: boolean;
  providerIds: string[];
  uses: number;
};

const DURATIONS = [15, 30, 45, 60, 90, 120];

export function ServicesClient({ services, providers, canManage, segmentLabel }: { services: Service[]; providers: Provider[]; canManage: boolean; segmentLabel: string }) {
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const active = services.filter((s) => s.active);
  const inactive = services.filter((s) => !s.active);

  return (
    <div className="max-w-5xl">
      <PageHeader
        icon={<Scissors />}
        title="Serviços"
        subtitle="O que o seu espaço oferece, quanto tempo leva e quem faz."
        action={canManage && services.length > 0 && <Btn onClick={() => setEditing("new")}><Plus size={16} /> Novo serviço</Btn>}
      />

      {services.length === 0 ? (
        <Empty
          icon={<Scissors size={24} />}
          title="Cadastre seu primeiro serviço"
          text={`Ex.: para ${segmentLabel}, comece pelos 3 serviços mais pedidos. Eles aparecem na hora de agendar.`}
          action={canManage && <Btn onClick={() => setEditing("new")}><Plus size={16} /> Novo serviço</Btn>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...active, ...inactive].map((s, i) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Card className={`group relative h-full overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lg ${s.active ? "" : "opacity-55"}`}>
                <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: s.color }} />
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-zinc-900">{s.name}</h3>
                    {s.description && <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">{s.description}</p>}
                  </div>
                  {canManage && (
                    <button onClick={() => setEditing(s)} aria-label={`Editar ${s.name}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-400 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-900 max-md:opacity-100">
                      <Pencil size={15} />
                    </button>
                  )}
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <span className="text-xl font-bold tracking-tight text-zinc-900">{formatMoney(s.priceCents)}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-600">
                    <Clock size={12} /> {s.durationMin} min
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <Users size={13} className="text-zinc-400" />
                  <div className="flex -space-x-1.5">
                    {s.providerIds.map((id) => {
                      const p = providers.find((x) => x.id === id);
                      return p ? (
                        <span key={id} title={p.name} className="grid size-6 place-items-center rounded-full text-[10px] font-bold text-white ring-2 ring-white" style={{ backgroundColor: p.color }}>
                          {p.name[0]}
                        </span>
                      ) : null;
                    })}
                  </div>
                  {s.providerIds.length === 0 && <span className="text-xs text-amber-600">Ninguém faz ainda</span>}
                  {!s.active && <span className="ml-auto text-xs font-medium text-zinc-500">Pausado</span>}
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {canManage && <ServiceDrawer key={editing === "new" ? "new" : (editing?.id ?? "none")} service={editing} providers={providers} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ServiceDrawer({ service, providers, onClose }: { service: Service | "new" | null; providers: Provider[]; onClose: () => void }) {
  const router = useRouter();
  const initial = service && service !== "new" ? service : null;
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [duration, setDuration] = useState(initial?.durationMin ?? 30);
  const [price, setPrice] = useState(moneyInput(initial?.priceCents ?? 0));
  const [color, setColor] = useState(initial?.color ?? PALETTE[0]);
  const [providerIds, setProviderIds] = useState<string[]>(initial?.providerIds ?? providers.map((p) => p.id));
  const [active, setActive] = useState(initial?.active ?? true);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function save(e?: FormEvent) {
    e?.preventDefault();
    setError("");
    setLoading(true);
    const body = { name, description, durationMin: duration, priceCents: centsFromInput(price), color, providerIds, active };
    try {
      if (initial) await api(`/api/services/${initial.id}`, body, "PATCH");
      else await api("/api/services", body);
      onClose();
      router.refresh();
    } catch (err) {
      const e = err as ApiClientError;
      setError(e.message);
      setFields(e.fields ?? {});
    } finally {
      setLoading(false);
    }
  }

  const toggle = (id: string) => setProviderIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <Drawer
      open={service !== null}
      onClose={onClose}
      title={initial ? "Editar serviço" : "Novo serviço"}
      footer={
        <div className="flex gap-2">
          <Btn onClick={() => save()} loading={loading} className="flex-1">Salvar</Btn>
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        </div>
      }
    >
      <form onSubmit={save} className="space-y-5">
        {error && <TsAlert tone="danger">{error}</TsAlert>}
        <label className="block">
          <Label error={fields.name}>Nome</Label>
          <PInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Corte + barba" maxLength={80} autoFocus invalid={!!fields.name} />
        </label>
        <label className="block">
          <Label hint="opcional">Descrição</Label>
          <PInput value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Aparece para a recepção na hora de agendar" maxLength={300} />
        </label>
        <div>
          <Label error={fields.durationMin}>Duração</Label>
          <div className="flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button
                type="button"
                key={d}
                onClick={() => setDuration(d)}
                className={`h-9 rounded-xl border px-3 text-sm font-medium transition ${duration === d ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-ink)] shadow-[0_8px_18px_-10px_var(--brand)]" : "border-zinc-200 text-zinc-700 hover:border-zinc-300"}`}
              >
                {d < 60 ? `${d} min` : `${d / 60}h${d % 60 ? ` ${d % 60}` : ""}`}
              </button>
            ))}
            <PInput type="number" min={5} max={480} step={5} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="!h-9 !w-24" aria-label="Duração em minutos" />
          </div>
        </div>
        <label className="block">
          <Label error={fields.priceCents}>Preço</Label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-zinc-500">R$</span>
            <PInput inputMode="numeric" value={price} onChange={(e) => setPrice(moneyInput(centsFromInput(e.target.value)))} className="pl-10 font-semibold" />
          </div>
        </label>
        <div>
          <Label>Cor na agenda</Label>
          <ColorPicker value={color} onChange={setColor} />
        </div>
        <div>
          <Label hint={`${providerIds.length} de ${providers.length}`}>Quem faz</Label>
          {providers.length === 0 ? (
            <p className="text-sm text-amber-600">Ninguém atende ainda. Ative em Horários da equipe.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {providers.map((p) => {
                const on = providerIds.includes(p.id);
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => toggle(p.id)}
                    className={`inline-flex h-9 items-center gap-2 rounded-full border pr-3 pl-1 text-sm transition ${on ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}
                  >
                    <span className="grid size-7 place-items-center rounded-full text-[11px] font-bold text-white" style={{ backgroundColor: p.color }}>{p.name[0]}</span>
                    {p.name.split(" ")[0]}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {initial && (
          <label className="flex items-center justify-between rounded-xl border border-zinc-200 p-3 text-sm">
            <span>
              <span className="font-semibold text-zinc-900">Disponível para agendar</span>
              <span className="block text-xs text-zinc-500">Pausar esconde da agenda, mas mantém o histórico.</span>
            </span>
            <Switch checked={active} onChange={setActive} />
          </label>
        )}
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}
