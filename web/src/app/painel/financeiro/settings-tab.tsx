"use client";

import { useEffect, useState } from "react";
import { Check, CreditCard, Percent } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { formatMoney } from "@/lib/time";
import { Btn, Card, Switch } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";

type Data = { feeDebitBp: number; feeCreditBp: number; feePixBp: number; commissionOnNet: boolean; members: { id: string; name: string; color: string; commissionPct: number }[] };

const bpToInput = (bp: number) => (bp / 100).toFixed(2).replace(".", ",");
const inputToBp = (v: string) => Math.round(Number(v.replace(",", ".")) * 100) || 0;

export function SettingsTab() {
  const [data, setData] = useState<Data | null>(null);
  const [fees, setFees] = useState({ debit: "", credit: "", pix: "" });
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiGet<Data>("/api/finance/settings").then((d) => {
      setData(d);
      setFees({ debit: bpToInput(d.feeDebitBp), credit: bpToInput(d.feeCreditBp), pix: bpToInput(d.feePixBp) });
    });
  }, []);

  if (!data) return <div className="h-48 animate-pulse rounded-2xl bg-white" />;

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      await api("/api/finance/settings", {
        feeDebitBp: inputToBp(fees.debit),
        feeCreditBp: inputToBp(fees.credit),
        feePixBp: inputToBp(fees.pix),
        commissionOnNet: data!.commissionOnNet,
        commissions: data!.members.map((m) => ({ membershipId: m.id, commissionPct: m.commissionPct })),
      }, "PUT");
      setMsg({ tone: "ok", text: "Configurações salvas. Valem para os próximos recebimentos." });
    } catch (e) {
      setMsg({ tone: "danger", text: (e as ApiClientError).message });
    } finally {
      setSaving(false);
    }
  }

  const example = 10_000;
  return (
    <div className="grid max-w-4xl gap-5 lg:grid-cols-2">
      <Card className="p-6">
        <h2 className="mb-1 flex items-center gap-2 font-semibold text-zinc-900"><CreditCard size={17} className="text-[var(--brand)]" /> Taxas da maquininha</h2>
        <p className="mb-5 text-sm text-zinc-500">Descontadas de cada recebimento para mostrar o valor líquido.</p>
        <div className="space-y-3">
          {([["debit", "Débito"], ["credit", "Crédito"], ["pix", "PIX"]] as const).map(([k, label]) => (
            <label key={k} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-zinc-800">{label}</span>
              <span className="flex items-center gap-3">
                <span className="text-xs text-zinc-400">em R$ 100: {formatMoney(Math.round((example * inputToBp(fees[k])) / 10_000))}</span>
                <span className="relative w-24">
                  <input value={fees[k]} inputMode="decimal" onChange={(e) => setFees((f) => ({ ...f, [k]: e.target.value.replace(/[^\d,]/g, "").slice(0, 5) }))} className="h-10 w-full rounded-xl border border-zinc-200 pr-7 pl-3 text-right text-sm font-semibold tabular-nums outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10" />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-zinc-400">%</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="mb-1 flex items-center gap-2 font-semibold text-zinc-900"><Percent size={17} className="text-[var(--brand)]" /> Comissão por profissional</h2>
        <p className="mb-5 text-sm text-zinc-500">Percentual sobre os serviços que cada um executa.</p>
        <div className="space-y-4">
          {data.members.map((m) => (
            <div key={m.id}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-semibold text-zinc-900"><span className="grid size-7 place-items-center rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: m.color }}>{m.name[0]}</span>{m.name.split(" ")[0]}</span>
                <span className="w-12 text-right font-bold text-[var(--brand)] tabular-nums">{m.commissionPct}%</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={m.commissionPct} onChange={(e) => setData((d) => d && { ...d, members: d.members.map((x) => (x.id === m.id ? { ...x, commissionPct: Number(e.target.value) } : x)) })} className="w-full accent-[var(--brand)]" aria-label={`Comissão de ${m.name}`} />
            </div>
          ))}
        </div>
        <label className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3 text-sm">
          <span>
            <span className="font-semibold text-zinc-900">Descontar a taxa antes da comissão</span>
            <span className="block text-xs text-zinc-500">Ex.: corte de R$ 100 no crédito ({bpToInput(inputToBp(fees.credit))}%) gera comissão sobre {formatMoney(example - Math.round((example * inputToBp(fees.credit)) / 10_000))}.</span>
          </span>
          <Switch checked={data.commissionOnNet} onChange={(v) => setData((d) => d && { ...d, commissionOnNet: v })} />
        </label>
      </Card>

      <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
        <Btn onClick={save} loading={saving}><Check size={16} /> Salvar configurações</Btn>
        {msg && <div className="flex-1"><TsAlert tone={msg.tone}>{msg.text}</TsAlert></div>}
      </div>
    </div>
  );
}
