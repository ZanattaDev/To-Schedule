"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Activity, Building2, CalendarCheck2, Crown, Sparkles, TimerReset, Users, Wallet } from "lucide-react";
import { apiGet } from "@/lib/client-api";
import { SEGMENTS } from "@/lib/segments";
import { formatMoney } from "@/lib/time";
import { Card } from "@/components/panel/kit";
import { BarList, Donut } from "@/components/panel/charts";

type Overview = {
  companies: number; users: number; activeUsers7d: number; newUsers30d: number; newCompanies30d: number; appointmentsDone30d: number; volume30dCents: number;
  bySegment: Record<string, number>; byDocument: Record<string, number>;
  plans: { vip: number; pro: number; trial: number; expired: number; free: number; suspended: number };
  trialsEnding: { id: string; name: string; until: string }[];
  series: { date: string; users: number; companies: number }[];
};

export default function AdminHome() {
  const [d, setD] = useState<Overview | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    apiGet<Overview>("/api/admin/overview").then(setD).catch((e) => setErr(e.message));
  }, []);
  if (err) return <Card className="p-6 text-sm text-red-600">{err}</Card>;
  if (!d) return <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />)}</div>;
  const max = Math.max(1, ...d.series.map((s) => s.users + s.companies));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">Visão geral</h1>
        <p className="text-sm text-zinc-500">Tudo o que está acontecendo no To Schedule.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={0} icon={Building2} label="Empresas" value={String(d.companies)} sub={`+${d.newCompanies30d} em 30 dias`} c="#0e9f8e" />
        <Kpi i={1} icon={Users} label="Pessoas" value={String(d.users)} sub={`+${d.newUsers30d} em 30 dias`} c="#0fa39a" />
        <Kpi i={2} icon={Activity} label="Ativas na semana" value={String(d.activeUsers7d)} sub="pessoas que entraram" c="#e0821e" />
        <Kpi i={3} icon={CalendarCheck2} label="Atendimentos (30d)" value={String(d.appointmentsDone30d)} sub={`${formatMoney(d.volume30dCents)} movimentados`} c="#e0457b" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-zinc-900">Cadastros nos últimos 30 dias</h2>
          <div className="flex h-40 items-end gap-1">
            {d.series.map((s, i) => (
              <div key={s.date} className="group relative flex h-full flex-1 flex-col justify-end" title={`${s.date.slice(8)}/${s.date.slice(5, 7)}: ${s.users} pessoas, ${s.companies} empresas`}>
                <motion.div className="w-full rounded-t bg-[#0fa39a]/70" initial={{ height: 0 }} animate={{ height: `${(s.users / max) * 100}%` }} transition={{ delay: i * 0.015 }} />
                <motion.div className="w-full bg-[#0e9f8e]" initial={{ height: 0 }} animate={{ height: `${(s.companies / max) * 100}%` }} transition={{ delay: 0.1 + i * 0.015 }} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#0fa39a]/70" /> Pessoas</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#0e9f8e]" /> Empresas</span>
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-zinc-900">Planos</h2>
          <Donut items={[
            { label: "VIP", cents: d.plans.vip, color: "#d9a400", count: d.plans.vip },
            { label: "Pro", cents: d.plans.pro, color: "#0e9f8e", count: d.plans.pro },
            { label: "Em teste", cents: d.plans.trial, color: "#34c3ae", count: d.plans.trial },
            { label: "Teste vencido", cents: d.plans.expired, color: "#ef4444", count: d.plans.expired },
            { label: "Grátis", cents: d.plans.free, color: "#a1a1aa", count: d.plans.free },
          ].filter((x) => x.cents > 0)} format={(v) => `${v} ${v === 1 ? "empresa" : "empresas"}`} />
          {d.plans.suspended > 0 && <p className="mt-3 text-xs font-semibold text-red-600">{d.plans.suspended} empresa(s) suspensa(s)</p>}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-zinc-900">Por tipo de negócio</h2>
          <BarList format={(v) => String(v)} items={SEGMENTS.map((s) => ({ key: s.id, label: `${s.emoji} ${s.label}`, value: d.bySegment[s.id] ?? 0, color: s.defaultColor }))} />
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-zinc-900">Empresa ou pessoa física</h2>
          <BarList format={(v) => String(v)} items={[
            { key: "CNPJ", label: "🏢 Empresas (CNPJ)", value: d.byDocument.CNPJ ?? 0, color: "#2f7fd1" },
            { key: "CPF", label: "🙋 Autônomos (CPF)", value: d.byDocument.CPF ?? 0, color: "#e0457b" },
          ]} />
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-zinc-900"><TimerReset size={16} className="text-amber-500" /> Testes acabando (7 dias)</h2>
          {d.trialsEnding.length === 0 ? <p className="text-sm text-zinc-400">Nenhum teste vence esta semana.</p> : (
            <ul className="space-y-2">
              {d.trialsEnding.map((t) => (
                <li key={t.id} className="flex items-center justify-between text-sm">
                  <Link href={`/admin/empresas?q=${encodeURIComponent(t.name)}`} className="truncate font-medium text-zinc-800 hover:underline">{t.name}</Link>
                  <span className="text-xs text-amber-600">{new Date(t.until).toLocaleDateString("pt-BR")}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700"><Crown size={12} /> {d.plans.vip} VIP</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 font-semibold text-teal-700"><Sparkles size={12} /> {d.plans.pro + d.plans.trial} Pro</span>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub, i, c }: { icon: typeof Wallet; label: string; value: string; sub: string; i: number; c: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
      <Card className="relative h-full overflow-hidden p-5">
        <div className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full opacity-15 blur-2xl" style={{ backgroundColor: c }} />
        <span className="grid size-9 place-items-center rounded-xl text-white" style={{ background: `linear-gradient(135deg, ${c}, ${c}aa)` }}><Icon size={17} /></span>
        <p className="mt-3 text-xs font-medium text-zinc-500">{label}</p>
        <p className="text-3xl font-extrabold tracking-tight text-zinc-900 tabular-nums">{value}</p>
        <p className="text-xs text-zinc-500">{sub}</p>
      </Card>
    </motion.div>
  );
}
