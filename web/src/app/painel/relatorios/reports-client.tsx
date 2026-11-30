"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, Download, HeartHandshake, Lightbulb, LineChart, Scissors, Users, BarChart3 } from "lucide-react";
import { apiGet } from "@/lib/client-api";
import { sourceLabel } from "@/lib/crm-shared";
import { monthLabel, type Report } from "@/lib/reports-shared";
import { WEEKDAYS, formatMoney } from "@/lib/time";
import { Card, PageHeader } from "@/components/panel/kit";
import { BarList, Donut, Heatmap, MonthBars } from "@/components/panel/charts";
import { PeriodPicker, localToday, presetPeriod, type Period } from "@/components/panel/period";

type Section = "resumo" | "agenda" | "clientes" | "equipe" | "servicos";
const SECTIONS: { id: Section; label: string; icon: typeof LineChart }[] = [
  { id: "resumo", label: "Resumo", icon: LineChart },
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "clientes", label: "Clientes", icon: HeartHandshake },
  { id: "equipe", label: "Equipe", icon: Users },
  { id: "servicos", label: "Serviços", icon: Scissors },
];
const SOURCE_COLORS: Record<string, string> = { INDICACAO: "#18a058", INSTAGRAM: "#e0457b", GOOGLE: "#2f7fd1", PASSANDO: "#e0821e", OUTRO: "#38bdf8", SEM: "#a1a1aa" };
const pct = (v: number) => `${String(v).replace(".", ",")}%`;

export function ReportsClient({ stationLabel, canExportFinance, canExportClients }: { stationLabel: string; canExportFinance: boolean; canExportClients: boolean }) {
  const [period, setPeriod] = useState<Period>(() => presetPeriod("30d", localToday()));
  const [section, setSection] = useState<Section>("resumo");
  const [data, setData] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiGet<Report>(`/api/reports?from=${period.from}&to=${period.to}`)
      .then((r) => alive && setData(r))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [period]);

  const exportUrl = (tipo: string) => `/api/reports/export?tipo=${tipo}&from=${period.from}&to=${period.to}`;
  const insights = useMemo(() => (data ? buildInsights(data, stationLabel) : []), [data, stationLabel]);

  return (
    <div className="max-w-6xl">
      <PageHeader icon={<BarChart3 />} title="Relatórios" subtitle="Os números que ajudam a decidir: horários, clientes, equipe e serviços." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker value={period} onChange={setPeriod} />
        <ExportMenu items={[
          { tipo: "atendimentos", label: "Atendimentos" },
          ...(canExportFinance ? [{ tipo: "financeiro", label: "Entradas e saídas" }] : []),
          ...(canExportClients ? [{ tipo: "clientes", label: "Clientes (dados pessoais)" }] : []),
          { tipo: "equipe", label: "Equipe" },
          { tipo: "servicos", label: "Serviços" },
        ]} url={exportUrl} />
      </div>

      <div className="-mx-1 mb-6 flex gap-1 overflow-x-auto px-1 pb-1">
        {SECTIONS.map((s) => (
          <button key={s.id} onClick={() => setSection(s.id)} className={`relative inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${section === s.id ? "text-[var(--brand-ink)]" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"}`}>
            {section === s.id && <motion.span layoutId="rep-tab" className="absolute inset-0 rounded-xl bg-[var(--brand)] shadow-[0_8px_18px_-10px_var(--brand)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <s.icon size={16} className="relative" />
            <span className="relative">{s.label}</span>
          </button>
        ))}
      </div>

      {!data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : (
        <motion.div key={section} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className={`space-y-5 transition-opacity ${loading ? "opacity-60" : ""}`}>
          {section === "resumo" && <Summary data={data} insights={insights} onGo={setSection} />}
          {section === "agenda" && <AgendaSection data={data} />}
          {section === "clientes" && <ClientsSection data={data} />}
          {section === "equipe" && <TeamSection data={data} stationLabel={stationLabel} />}
          {section === "servicos" && <ServicesSection data={data} />}
        </motion.div>
      )}
    </div>
  );
}

function ExportMenu({ items, url }: { items: { tipo: string; label: string }[]; url: (t: string) => string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} onBlur={() => setTimeout(() => setOpen(false), 150)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50">
        <Download size={15} /> Exportar CSV
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="absolute right-0 z-20 mt-2 w-64 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl">
            {items.map((i) => (
              <li key={i.tipo}>
                <a href={url(i.tipo)} download className="flex items-center justify-between px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50">
                  {i.label} <Download size={13} className="text-zinc-400" />
                </a>
              </li>
            ))}
            <li className="border-t border-zinc-100 px-4 py-2 text-[11px] text-zinc-400">Abre no Excel. Cada exportação fica registrada em Segurança.</li>
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

function Kpi({ label, value, sub, i, tone }: { label: string; value: string; sub?: string; i: number; tone?: "warn" | "good" }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
      <Card className={`h-full p-4 ${tone === "warn" ? "border-amber-200 bg-amber-50/50" : ""}`}>
        <p className="text-xs font-medium text-zinc-500">{label}</p>
        <p className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${tone === "warn" ? "text-amber-700" : tone === "good" ? "text-emerald-700" : "text-zinc-900"}`}>{value}</p>
        {sub && <p className="mt-0.5 text-xs text-zinc-500">{sub}</p>}
      </Card>
    </motion.div>
  );
}

type Insight = { tone: "good" | "warn" | "idea"; text: string; go?: Section };

/** Dicas tiradas dos próprios números (regras simples e explicáveis). */
function buildInsights(d: Report, station: string): Insight[] {
  const out: Insight[] = [];
  const open = d.agenda.heat.filter((c) => c.occupancy >= 0);
  const peak = [...open].sort((a, b) => b.occupancy - a.occupancy)[0];
  const valley = open.filter((c) => c.weekday !== 0).sort((a, b) => a.occupancy - b.occupancy)[0];
  if (peak && peak.occupancy >= 85) out.push({ tone: "good", text: `${WEEKDAYS[peak.weekday]} às ${peak.hour}h está ${peak.occupancy}% ocupado: cliente que liga nessa hora não acha vaga. Vale reforçar a equipe ou esticar o expediente nesse dia.`, go: "agenda" });
  if (valley && valley.occupancy <= 35) out.push({ tone: "idea", text: `${WEEKDAYS[valley.weekday]} às ${valley.hour}h fica quase vazio (${valley.occupancy}%). Uma promoção nesse horário pode encher a agenda.`, go: "agenda" });
  if (d.agenda.noShowRate >= 8) out.push({ tone: "warn", text: `${pct(d.agenda.noShowRate)} dos clientes faltaram. Confirmar pelo WhatsApp na véspera costuma cortar isso pela metade.`, go: "agenda" });
  if (d.clients.returnRate !== null && d.clients.returnRate < 50) out.push({ tone: "warn", text: `Só ${pct(d.clients.returnRate)} dos clientes novos voltaram. Mande mensagem para quem está "em risco" em Clientes.` });
  if (d.clients.returnRate !== null && d.clients.returnRate >= 70) out.push({ tone: "good", text: `${pct(d.clients.returnRate)} dos clientes novos voltaram. Retenção excelente!`, go: "clientes" });
  const bestSource = d.clients.bySource.filter((s) => s.source !== "SEM")[0];
  if (bestSource) out.push({ tone: "idea", text: `Quem chega por ${sourceLabel(bestSource.source)?.toLowerCase()} é quem mais gasta (${formatMoney(bestSource.revenueCents)} no total). Invista nesse canal.`, go: "clientes" });
  const team = d.team.filter((t) => t.done > 0);
  if (team.length >= 2) {
    const low = [...team].sort((a, b) => a.occupancy - b.occupancy)[0];
    if (low.occupancy < 50) out.push({ tone: "idea", text: `A agenda de ${low.name.split(" ")[0]} está ${pct(low.occupancy)} ocupada. Direcione novos clientes para essa ${station.toLowerCase()}.`, go: "equipe" });
  }
  const last = d.months.at(-1);
  const prev = d.months.at(-2);
  if (last && prev && prev.revenueCents && last.revenueCents > prev.revenueCents * 1.1) out.push({ tone: "good", text: `${monthLabel(last.month)} já faturou ${Math.round((last.revenueCents / prev.revenueCents - 1) * 100)}% a mais que ${monthLabel(prev.month)}.` });
  return out.slice(0, 5);
}

function Summary({ data: d, insights, onGo }: { data: Report; insights: Insight[]; onGo: (s: Section) => void }) {
  const done = d.services.reduce((t, s) => t + s.revenueCents, 0);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={0} label="Faturamento em serviços" value={formatMoney(done)} sub={`${d.agenda.done} atendimentos`} />
        <Kpi i={1} label="Ocupação da agenda" value={pct(d.agenda.occupancy)} sub={`${Math.round(d.agenda.bookedMinutes / 60)}h de ${Math.round(d.agenda.capacityMinutes / 60)}h`} />
        <Kpi i={2} label="Clientes atendidos" value={String(d.clients.active)} sub={`${d.clients.newClients} novos`} />
        <Kpi i={3} label="Faltas" value={pct(d.agenda.noShowRate)} sub={`${d.agenda.noShow} no período`} tone={d.agenda.noShowRate >= 8 ? "warn" : undefined} />
      </div>

      {insights.length > 0 && (
        <Card className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-zinc-100 bg-gradient-to-r from-[var(--brand)]/8 to-transparent px-6 py-3.5">
            <Lightbulb size={17} className="text-[var(--brand)]" />
            <h2 className="font-semibold text-zinc-900">O que os números estão dizendo</h2>
          </div>
          <ul className="divide-y divide-zinc-100">
            {insights.map((ins, i) => (
              <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.08 }} className="flex items-start gap-3 px-6 py-3.5 text-sm">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${ins.tone === "good" ? "bg-emerald-500" : ins.tone === "warn" ? "bg-amber-500" : "bg-[var(--brand)]"}`} />
                <span className="flex-1 text-zinc-700">{ins.text}</span>
                {ins.go && <button onClick={() => onGo(ins.go!)} className="shrink-0 text-xs font-semibold text-[var(--brand)] hover:underline">Ver</button>}
              </motion.li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-zinc-900">Últimos 12 meses</h2>
          <div className="flex gap-4 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--brand)]/25" /> Faturamento</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gradient-to-t from-[var(--brand)] to-[var(--brand-2)]" /> Lucro</span>
          </div>
        </div>
        <MonthBars months={d.months} label={monthLabel} />
      </Card>
    </>
  );
}

function AgendaSection({ data: d }: { data: Report }) {
  const busiest = [...d.agenda.byWeekday].sort((a, b) => b.count - a.count)[0];
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={0} label="Agendamentos" value={String(d.agenda.total)} sub={`${d.agenda.scheduled} ainda por vir`} />
        <Kpi i={1} label="Concluídos" value={String(d.agenda.done)} tone="good" />
        <Kpi i={2} label="Cancelados" value={pct(d.agenda.cancelRate)} sub={`${d.agenda.canceled} cancelamentos`} />
        <Kpi i={3} label="Faltas" value={pct(d.agenda.noShowRate)} sub={`${d.agenda.noShow} clientes não vieram`} tone={d.agenda.noShowRate >= 8 ? "warn" : undefined} />
      </div>
      <Card className="p-6">
        <h2 className="font-semibold text-zinc-900">Horários de pico</h2>
        <p className="mb-5 text-sm text-zinc-500">Quanto do expediente ficou ocupado em cada hora. Ocupação geral: <strong className="text-zinc-900">{pct(d.agenda.occupancy)}</strong>.</p>
        <Heatmap cells={d.agenda.heat} hours={d.agenda.hours} />
      </Card>
      <Card className="p-6">
        <h2 className="mb-1 font-semibold text-zinc-900">Movimento por dia da semana</h2>
        {busiest?.count ? <p className="mb-4 text-sm text-zinc-500">{WEEKDAYS[busiest.weekday]} é o dia mais forte.</p> : null}
        <BarList items={[1, 2, 3, 4, 5, 6, 0].map((wd) => d.agenda.byWeekday[wd]).map((w) => ({ key: String(w.weekday), label: WEEKDAYS[w.weekday], value: w.revenueCents, sub: `${w.count} atendimentos` }))} />
      </Card>
    </>
  );
}

const GENDER: Record<string, { label: string; color: string }> = {
  F: { label: "Feminino", color: "#e0457b" },
  M: { label: "Masculino", color: "#2f7fd1" },
  O: { label: "Outro", color: "#e0821e" },
  NI: { label: "Não informado", color: "#d4d4d8" },
};

/** "Qual é o meu maior público": faixa etária e gênero de quem foi atendido no período. */
function AudienceCard({ data: d }: { data: Report }) {
  const a = d.clients.audience;
  const ages = a.byAge.filter((x) => x.band !== "Sem data");
  const maxAge = Math.max(1, ...ages.map((x) => x.clients));
  const top = [...ages].sort((x, y) => y.clients - x.clients)[0];
  const known = a.byGender.filter((g) => g.gender !== "NI");
  const topGender = [...known].sort((x, y) => y.clients - x.clients)[0];
  const missing = a.byAge.find((x) => x.band === "Sem data")?.clients ?? 0;
  const noGender = a.byGender.find((g) => g.gender === "NI")?.clients ?? 0;
  return (
    <Card className="p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold text-zinc-900">Seu público</h2>
          <p className="text-sm text-zinc-500">
            {top || topGender
              ? `Quem mais vem: ${[topGender ? GENDER[topGender.gender].label.toLowerCase() : null, top ? `${top.band} anos` : null].filter(Boolean).join(", ")}.`
              : "Preencha aniversário e gênero na ficha dos clientes para ver quem é seu público."}
          </p>
        </div>
        {(missing > 0 || noGender > 0) && a.attended > 0 && (
          <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-500">{Math.max(missing, noGender)} de {a.attended} sem dados completos</span>
        )}
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <p className="mb-3 text-xs font-semibold tracking-wide text-zinc-500 uppercase">Faixa etária</p>
          {ages.length === 0 ? <p className="text-sm text-zinc-400">Sem datas de aniversário ainda.</p> : (
            <ul className="space-y-3">
              {ages.map((x, i) => (
                <li key={x.band}>
                  <div className="mb-1 flex justify-between text-sm"><span className="font-medium text-zinc-800">{x.band}</span><span className="text-zinc-500 tabular-nums">{x.clients} cliente(s) · {formatMoney(x.revenueCents)}</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-zinc-100">
                    <motion.div className="h-full rounded-full bg-[var(--brand)]" initial={{ width: 0 }} animate={{ width: `${(x.clients / maxAge) * 100}%` }} transition={{ delay: i * 0.05, duration: 0.6 }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold tracking-wide text-zinc-500 uppercase">Gênero</p>
          {a.byGender.length === 0 ? <p className="text-sm text-zinc-400">Ninguém atendido no período.</p> : (
            <>
              <div className="flex h-4 overflow-hidden rounded-full">
                {a.byGender.map((g) => (
                  <motion.div key={g.gender} initial={{ width: 0 }} animate={{ width: `${(g.clients / Math.max(1, a.attended)) * 100}%` }} transition={{ duration: 0.7 }} style={{ backgroundColor: GENDER[g.gender].color }} title={GENDER[g.gender].label} />
                ))}
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                {a.byGender.map((g) => (
                  <li key={g.gender} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-zinc-700"><span className="size-2.5 rounded-sm" style={{ backgroundColor: GENDER[g.gender].color }} />{GENDER[g.gender].label}</span>
                    <span className="text-zinc-500 tabular-nums">{Math.round((g.clients / Math.max(1, a.attended)) * 100)}% · ticket {formatMoney(g.visits ? Math.round(g.revenueCents / g.visits) : 0)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

function ClientsSection({ data: d }: { data: Report }) {
  const maxMonth = Math.max(1, ...d.clients.monthly.map((m) => m.newCount + m.returningCount));
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={0} label="Clientes atendidos" value={String(d.clients.active)} sub={`${d.clients.returning} já eram clientes`} />
        <Kpi i={1} label="Clientes novos" value={String(d.clients.newClients)} sub="primeira visita no período" />
        <Kpi i={2} label="Taxa de retorno" value={d.clients.returnRate === null ? "—" : pct(d.clients.returnRate)} sub={d.clients.returnRate === null ? "histórico curto" : `de ${d.clients.returnBase} novos, quantos voltaram`} tone={d.clients.returnRate !== null ? (d.clients.returnRate >= 60 ? "good" : d.clients.returnRate < 40 ? "warn" : undefined) : undefined} />
        <Kpi i={3} label="Voltam a cada" value={d.clients.avgIntervalDays ? `${d.clients.avgIntervalDays} dias` : "—"} sub={`${String(d.clients.avgVisits).replace(".", ",")} visitas por cliente no período`} />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-zinc-900">Novos × recorrentes por mês</h2>
          <div className="flex h-48 items-end gap-3">
            {d.clients.monthly.map((m, i) => (
              <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <div className="flex w-full flex-1 flex-col justify-end">
                  <motion.div className="w-full rounded-t-md bg-sky-400" initial={{ height: 0 }} animate={{ height: `${(m.newCount / maxMonth) * 100}%` }} transition={{ delay: i * 0.06, duration: 0.6 }} title={`${m.newCount} novos`} />
                  <motion.div className="w-full bg-[var(--brand)]" initial={{ height: 0 }} animate={{ height: `${(m.returningCount / maxMonth) * 100}%` }} transition={{ delay: 0.1 + i * 0.06, duration: 0.6 }} title={`${m.returningCount} recorrentes`} />
                </div>
                <span className="text-[11px] text-zinc-500">{monthLabel(m.month)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sky-400" /> Novos</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--brand)]" /> Recorrentes</span>
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-zinc-900">De onde vêm os clientes</h2>
          <Donut items={d.clients.bySource.filter((s) => s.revenueCents > 0).map((s) => ({ label: sourceLabel(s.source) ?? "Não informado", cents: s.revenueCents, color: SOURCE_COLORS[s.source] ?? "#a1a1aa", count: s.clients }))} />
          <p className="mt-3 text-xs text-zinc-500">Valor = tudo que esses clientes já gastaram. O número ao lado do nome é a quantidade de clientes.</p>
        </Card>
      </div>
      <AudienceCard data={d} />
      <Card className="overflow-hidden">
        <div className="border-b border-zinc-100 px-6 py-4"><h2 className="font-semibold text-zinc-900">Quem mais gastou no período</h2></div>
        <ol className="divide-y divide-zinc-100">
          {d.clients.top.map((c, i) => (
            <li key={c.id}>
              <Link href={`/painel/clientes/${c.id}`} className="flex items-center gap-3 px-6 py-3 text-sm transition hover:bg-zinc-50">
                <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${i < 3 ? "bg-amber-100 text-amber-700" : "bg-zinc-100 text-zinc-500"}`}>{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold text-zinc-900">{c.name}</span>
                <span className="text-xs text-zinc-500">{c.visits} visitas</span>
                <span className="w-24 text-right font-bold text-zinc-900 tabular-nums">{formatMoney(c.spentCents)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

function TeamSection({ data: d, stationLabel }: { data: Report; stationLabel: string }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {d.team.map((t, i) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className="relative overflow-hidden p-6">
              <div className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full opacity-15 blur-2xl" style={{ backgroundColor: t.color }} />
              <div className="relative flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-2xl text-base font-bold text-white shadow" style={{ backgroundColor: t.color }}>{t.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-zinc-900">{t.name}</p>
                  <p className="text-xs text-zinc-500">{stationLabel} · {t.done} atendimentos</p>
                </div>
                {i === 0 && d.team.length > 1 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700">🏆 maior faturamento</span>}
              </div>
              <dl className="relative mt-5 grid grid-cols-3 gap-2 text-center text-sm">
                <Cell label="Faturou" value={formatMoney(t.revenueCents)} />
                <Cell label="Ticket médio" value={formatMoney(t.avgTicketCents)} />
                <Cell label="Clientes" value={String(t.uniqueClients)} />
              </dl>
              <div className="relative mt-4 space-y-2.5">
                <Meter label="Agenda ocupada" value={t.occupancy} color={t.color} />
                <Meter label="Clientes que voltaram com ele(a)" value={t.loyalty} color="#18a058" />
              </div>
              {t.noShows > 0 && <p className="relative mt-3 text-xs text-amber-700">{t.noShows} falta(s) de clientes no período</p>}
            </Card>
          </motion.div>
        ))}
      </div>
    </>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-zinc-50 px-2 py-2.5">
      <dt className="text-[11px] text-zinc-500">{label}</dt>
      <dd className="truncate font-bold text-zinc-900 tabular-nums">{value}</dd>
    </div>
  );
}

function Meter({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="text-zinc-500">{label}</span><span className="font-bold text-zinc-900">{pct(value)}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-100"><motion.div className="h-full rounded-full" style={{ backgroundColor: color }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, value)}%` }} transition={{ duration: 0.8 }} /></div>
    </div>
  );
}

function ServicesSection({ data: d }: { data: Report }) {
  const total = d.services.reduce((t, s) => t + s.revenueCents, 0);
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.2fr]">
      <Card className="p-6">
        <h2 className="mb-4 font-semibold text-zinc-900">Participação no faturamento</h2>
        <Donut items={d.services.map((s) => ({ label: s.name, cents: s.revenueCents, color: s.color, count: s.count }))} />
      </Card>
      <Card className="overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 border-b border-zinc-100 bg-zinc-50/60 px-6 py-2.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
          <span>Serviço</span><span className="text-right">Qtd</span><span className="w-20 text-right">Preço médio</span><span className="w-24 text-right">Faturou</span>
        </div>
        <ul className="divide-y divide-zinc-100">
          {d.services.map((s, i) => (
            <motion.li key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-6 py-3 text-sm">
              <span className="flex min-w-0 items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} /><span className="truncate font-medium text-zinc-900">{s.name}</span><span className="text-xs text-zinc-400">{pct(s.share)}</span></span>
              <span className="text-right text-zinc-600 tabular-nums">{s.count}</span>
              <span className="w-20 text-right text-zinc-600 tabular-nums">{formatMoney(s.avgPriceCents)}</span>
              <span className="w-24 text-right font-semibold text-zinc-900 tabular-nums">{formatMoney(s.revenueCents)}</span>
            </motion.li>
          ))}
          <li className="grid grid-cols-[1fr_auto] px-6 py-3 text-sm font-bold"><span>Total</span><span className="tabular-nums">{formatMoney(total)}</span></li>
        </ul>
      </Card>
    </div>
  );
}
