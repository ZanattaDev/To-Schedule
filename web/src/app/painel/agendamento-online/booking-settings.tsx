"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Copy, ExternalLink, Globe, MessageCircle, Sparkles } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { TsAlert } from "@/components/auth/fields";
import { Btn, Card, Label, PageHeader, PInput, PSelect, Switch } from "@/components/panel/kit";
import { SiteEditor } from "./site-editor";

type Settings = { slug: string; enabled: boolean; leadMin: number; daysAhead: number; cancelHours: number; message: string; pro: boolean; ready: { providersWithHours: number; services: number } };

export function BookingSettings({ companyName }: { companyName: string }) {
  const [s, setS] = useState<Settings | null>(null);
  const [origin, setOrigin] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    apiGet<Settings>("/api/company/booking").then(setS).catch(() => {});
  }, []);

  if (!s) return <div className="h-64 animate-pulse rounded-2xl bg-zinc-100" />;
  const link = `${origin}/agendar/${s.slug}`;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((x) => (x ? { ...x, [k]: v } : x));

  async function save(next = s!) {
    setMsg(null);
    setSaving(true);
    try {
      await api("/api/company/booking", { enabled: next.enabled, slug: next.slug, leadMin: next.leadMin, daysAhead: next.daysAhead, cancelHours: next.cancelHours, message: next.message }, "PUT");
      setMsg({ tone: "ok", text: next.enabled ? "Salvo. Seu link está no ar." : "Salvo." });
    } catch (e) {
      setMsg({ tone: "danger", text: (e as ApiClientError).message });
    } finally {
      setSaving(false);
    }
  }

  const share = `Agende seu horário na ${companyName} direto pelo link: ${link}`;
  const notReady = s.ready.providersWithHours === 0 || s.ready.services === 0;

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader icon={<Globe />} eyebrow="Pro" title="Agendamento online e página" subtitle="Sua página com fotos, serviços e avaliações, e o cliente marca sozinho 24h por dia." />

      {!s.pro && (
        <Card className="flex items-start gap-3 border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900">
          <Sparkles size={18} className="mt-0.5 shrink-0" />
          <p>O agendamento online faz parte do plano Pro. <Link href="/painel/plano" className="font-semibold underline">Ver plano</Link></p>
        </Card>
      )}

      <Card className="relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-[var(--brand)]/10 blur-2xl" />
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-[var(--brand)]/12 text-[var(--brand)]"><Globe size={20} /></span>
            <div>
              <p className="font-semibold text-zinc-900">{s.enabled ? "Recebendo agendamentos" : "Desligado"}</p>
              <p className="text-sm text-zinc-500">{s.enabled ? "Os horários marcados aparecem na agenda na hora." : "Ligue para abrir sua agenda para os clientes."}</p>
            </div>
          </div>
          <Switch checked={s.enabled} onChange={(v) => { const n = { ...s, enabled: v }; setS(n); save(n); }} />
        </div>

        <div className="mt-5 rounded-2xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Seu link</p>
          <p className="mt-1 truncate font-mono text-sm font-semibold text-zinc-900">{link}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn size="sm" variant="secondary" onClick={() => navigator.clipboard?.writeText(link).then(() => setMsg({ tone: "ok", text: "Link copiado. Cole na bio do Instagram!" }))}><Copy size={14} /> Copiar</Btn>
            <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25d366] px-3 text-xs font-semibold text-white"><MessageCircle size={14} /> Enviar no WhatsApp</a>
            <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"><ExternalLink size={14} /> Ver como cliente</a>
          </div>
        </div>

        {notReady && (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            {s.ready.services === 0 ? "Cadastre ao menos um serviço." : "Defina o expediente da equipe em Horários da equipe: sem isso não aparecem horários livres."}
          </p>
        )}
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="font-semibold text-zinc-900">Regras</h2>
        <label className="block">
          <Label hint="letras, números e hífen">Endereço do link</Label>
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-zinc-500">/agendar/</span>
            <PInput value={s.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40))} />
          </div>
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block">
            <Label>Antecedência mínima</Label>
            <PSelect value={s.leadMin} onChange={(e) => set("leadMin", Number(e.target.value))}>
              {[[0, "Nenhuma"], [30, "30 min"], [60, "1 hora"], [120, "2 horas"], [240, "4 horas"], [720, "12 horas"], [1440, "1 dia"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </PSelect>
          </label>
          <label className="block">
            <Label>Marcar até</Label>
            <PSelect value={s.daysAhead} onChange={(e) => set("daysAhead", Number(e.target.value))}>
              {[[7, "7 dias à frente"], [14, "14 dias"], [30, "30 dias"], [60, "60 dias"], [90, "90 dias"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </PSelect>
          </label>
          <label className="block">
            <Label>Cliente cancela até</Label>
            <PSelect value={s.cancelHours} onChange={(e) => set("cancelHours", Number(e.target.value))}>
              {[[0, "Qualquer hora"], [1, "1h antes"], [2, "2h antes"], [6, "6h antes"], [12, "12h antes"], [24, "24h antes"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </PSelect>
          </label>
        </div>
        <label className="block">
          <Label hint="aparece no topo da página">Recado para o cliente</Label>
          <textarea value={s.message} onChange={(e) => set("message", e.target.value.slice(0, 300))} rows={3} placeholder="Ex.: Chegue 5 min antes. Atrasos acima de 15 min podem ser remarcados." className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10" />
        </label>
        {msg && <TsAlert tone={msg.tone}>{msg.text}</TsAlert>}
        <Btn onClick={() => save()} loading={saving}><Check size={16} /> Salvar</Btn>
      </Card>

      <SiteEditor link={link} />
    </div>
  );
}
