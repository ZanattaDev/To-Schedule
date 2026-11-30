"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CalendarCheck, Cake, Crown, HeartCrack, MessageCircle, Plus, Search, Sparkles, UserRound, Users } from "lucide-react";
import { apiGet } from "@/lib/client-api";
import { SEGMENTS, relativeDays, type ClientRow, type Segment } from "@/lib/crm-shared";
import { messages, waLink } from "@/lib/crm-messages";
import { formatPhone } from "@/lib/documents";
import { formatMoney } from "@/lib/time";
import { Btn, Card, Empty, PageHeader, PSelect } from "@/components/panel/kit";
import { ClientDrawer } from "@/components/panel/client-form";

type Row = ClientRow & { birthdayInDays: number | null };
type ListResponse = {
  today: string;
  total: number;
  page: number;
  pageSize: number;
  clients: Row[];
  summary: { total: number; active90: number; segments: Record<Segment, number>; birthdays: number; upcomingBirthdays: number; atRiskTicketCents: number };
};

type Filter = Segment | "ALL" | "BIRTHDAY";
const TABS: { id: Filter; label: string }[] = [
  { id: "ALL", label: "Todos" },
  { id: "VIP", label: "VIP" },
  { id: "ACTIVE", label: "Ativos" },
  { id: "NEW", label: "Novos" },
  { id: "AT_RISK", label: "Em risco" },
  { id: "LOST", label: "Sumidos" },
  { id: "BIRTHDAY", label: "Aniversários" },
];

const AVATAR = ["#0e9f8e", "#e0457b", "#e0821e", "#0fa39a", "#2f7fd1", "#38bdf8", "#18a058"];
export const avatarColor = (id: string) => AVATAR[[...id].reduce((t, c) => t + c.charCodeAt(0), 0) % AVATAR.length];
export const initialsOf = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

export function SegmentBadge({ segment }: { segment: Segment }) {
  const s = SEGMENTS[segment];
  return <span className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold ring-1 ring-inset ${s.tone}`}>{segment === "VIP" && <Crown size={11} />}{s.label}</span>;
}

export function ClientsClient({ companyName }: { companyName: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("recent");
  const [data, setData] = useState<ListResponse | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      const params = new URLSearchParams({ sort, page: String(page), ...(q ? { q } : {}), ...(filter !== "ALL" ? { segment: filter } : {}) });
      apiGet<ListResponse>(`/api/clients/list?${params}`)
        .then((r) => {
          if (!alive) return;
          setData(r);
          setRows((prev) => (page === 0 ? r.clients : [...prev, ...r.clients]));
        })
        .finally(() => alive && setLoading(false));
    }, q ? 200 : 0);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [filter, q, sort, page]);

  // volta para a primeira página quando muda o filtro
  useEffect(() => setPage(0), [filter, q, sort]);

  const s = data?.summary;
  const banner = useMemo(() => {
    if (filter === "AT_RISK" || filter === "LOST")
      return { icon: HeartCrack, title: "Hora de reconquistar", text: "Clientes que passaram do tempo de voltar. Uma mensagem simples costuma trazer de volta. Clique no WhatsApp ao lado de cada um.", tone: "from-amber-50 to-rose-50 text-amber-900" };
    if (filter === "BIRTHDAY")
      return { icon: Cake, title: "Aniversariantes dos próximos 30 dias", text: "Mandar parabéns (e um mimo) é o jeito mais barato de fidelizar.", tone: "from-pink-50 to-teal-50 text-pink-900" };
    if (filter === "VIP")
      return { icon: Crown, title: "Seus melhores clientes", text: "Vêm sempre e gastam mais. Trate como da casa: prioridade de horário e atenção.", tone: "from-teal-50 to-sky-50 text-teal-900" };
    return null;
  }, [filter]);

  return (
    <div className="max-w-6xl">
      <PageHeader icon={<Users />} title="Clientes" subtitle="Quem vem, quanto gasta e quem precisa de um empurrãozinho para voltar." action={<Btn onClick={() => setCreating(true)}><Plus size={16} /> Novo cliente</Btn>} />

      {/* Indicadores */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={0} icon={Users} label="Clientes" value={s ? String(s.total) : "–"} sub={s ? `${s.active90} vieram nos últimos 90 dias` : ""} onClick={() => setFilter("ALL")} />
        <Kpi i={1} icon={Crown} label="VIPs" value={s ? String(s.segments.VIP) : "–"} sub="5+ visitas e frequentes" onClick={() => setFilter("VIP")} accent="#0e9f8e" />
        <Kpi i={2} icon={HeartCrack} label="Em risco + sumidos" value={s ? String(s.segments.AT_RISK + s.segments.LOST) : "–"} sub={s ? `${formatMoney(s.atRiskTicketCents)} por visita em jogo` : ""} onClick={() => setFilter("AT_RISK")} accent="#d48806" />
        <Kpi i={3} icon={Cake} label="Aniversários" value={s ? String(s.upcomingBirthdays) : "–"} sub={s ? `${s.birthdays} neste mês` : ""} onClick={() => setFilter("BIRTHDAY")} accent="#e0457b" />
      </div>

      {/* Segmentos */}
      <div className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1">
        {TABS.map((t) => {
          const count = t.id === "ALL" ? s?.total : t.id === "BIRTHDAY" ? s?.upcomingBirthdays : s?.segments[t.id as Segment];
          const on = filter === t.id;
          return (
            <button key={t.id} onClick={() => setFilter(t.id)} className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition ${on ? "text-[var(--brand-ink)]" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"}`}>
              {on && <motion.span layoutId="seg-pill" className="absolute inset-0 rounded-xl bg-[var(--brand)] shadow-[0_8px_18px_-10px_var(--brand)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{t.label}</span>
              {count !== undefined && <span className={`relative rounded-md px-1.5 text-[11px] tabular-nums ${on ? "bg-white/20" : "bg-zinc-100 text-zinc-500"}`}>{count}</span>}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {banner && (
          <motion.div key={filter} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`mb-4 flex gap-3 rounded-2xl bg-gradient-to-r p-4 ${banner.tone}`}>
            <banner.icon size={20} className="mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-bold">{banner.title}</p>
              <p className="text-sm opacity-80">{banner.text}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Busca e ordenação */}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, telefone ou etiqueta" className="h-11 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm outline-none transition hover:border-zinc-300 focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10" />
        </div>
        {filter !== "BIRTHDAY" && (
          <PSelect value={sort} onChange={(e) => setSort(e.target.value)} className="!w-auto" aria-label="Ordenar">
            <option value="recent">Visita mais recente</option>
            <option value="absent">Mais tempo sem vir</option>
            <option value="spent">Quem mais gastou</option>
            <option value="visits">Mais visitas</option>
            <option value="name">Nome (A–Z)</option>
          </PSelect>
        )}
      </div>

      {/* Lista */}
      {loading && page === 0 && rows.length === 0 ? (
        <Card className="divide-y divide-zinc-100">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="flex items-center gap-3 p-4"><div className="size-10 animate-pulse rounded-full bg-zinc-100" /><div className="h-4 w-48 animate-pulse rounded bg-zinc-100" /></div>)}</Card>
      ) : rows.length === 0 ? (
        <Empty icon={q ? <Search size={24} /> : <Sparkles size={24} />} title={q ? "Ninguém encontrado" : s?.total ? "Ninguém nesse grupo" : "Nenhum cliente ainda"} text={q ? "Tente outro nome ou telefone." : s?.total ? "Ótimo sinal (ou ainda não há histórico suficiente)." : "Os clientes aparecem aqui quando você agenda ou cadastra."} action={!s?.total && <Btn onClick={() => setCreating(true)}><Plus size={16} /> Novo cliente</Btn>} />
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_1fr_.7fr_1fr_1.1fr_auto] gap-4 border-b border-zinc-100 bg-zinc-50/60 px-5 py-2.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase md:grid">
            <span>Cliente</span><span>Situação</span><span className="text-right">Visitas</span><span className="text-right">Gastou</span><span>{filter === "BIRTHDAY" ? "Aniversário" : "Última visita"}</span><span className="w-9" />
          </div>
          <ul className="divide-y divide-zinc-100">
            {rows.map((r, i) => {
              const msg = filter === "BIRTHDAY" || r.birthdayInDays === 0 ? messages.birthday(r.name, companyName) : r.segment === "AT_RISK" || r.segment === "LOST" ? messages.missYou(r.name, companyName) : messages.hello(r.name, companyName);
              return (
                <motion.li key={r.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min((i % 30) * 0.02, 0.3) }}>
                  <div role="link" tabIndex={0} onClick={() => router.push(`/painel/clientes/${r.id}`)} onKeyDown={(e) => e.key === "Enter" && router.push(`/painel/clientes/${r.id}`)} className="group grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition hover:bg-zinc-50 md:grid-cols-[minmax(0,2.2fr)_1fr_.7fr_1fr_1.1fr_auto] md:px-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold text-white shadow-sm transition group-hover:scale-105" style={{ backgroundColor: avatarColor(r.id) }}>{initialsOf(r.name)}</span>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-zinc-900">
                          {r.name}
                          {r.birthdayInDays !== null && <span title={r.birthdayInDays === 0 ? "Aniversário hoje!" : `Aniversário em ${r.birthdayInDays} dias`} className={r.birthdayInDays === 0 ? "animate-bounce" : ""}>🎂</span>}
                          {r.nextAppointment && <span title="Tem horário marcado"><CalendarCheck size={13} className="text-emerald-500" /></span>}
                        </p>
                        <p className="truncate text-xs text-zinc-500">
                          {r.phone ? formatPhone(r.phone) : "Sem telefone"}
                          {r.tags.length > 0 && <span className="ml-1.5 text-[var(--brand)]">· {r.tags.slice(0, 2).join(" · ")}</span>}
                        </p>
                      </div>
                    </div>
                    <div className="md:hidden"><SegmentBadge segment={r.segment} /></div>
                    <div className="hidden md:block"><SegmentBadge segment={r.segment} /></div>
                    <p className="col-span-2 text-xs text-zinc-500 md:col-span-1 md:text-right md:text-sm md:font-semibold md:text-zinc-900 tabular-nums">
                      <span className="md:hidden">{r.visits} visitas · {formatMoney(r.spentCents)} · {filter === "BIRTHDAY" && r.birthdayInDays !== null ? (r.birthdayInDays === 0 ? "aniversário hoje" : r.birthdayInDays === 1 ? "aniversário amanhã" : `aniversário em ${r.birthdayInDays} dias`) : `última visita ${relativeDays(r.daysSinceLast)}`}</span>
                      <span className="hidden md:inline">{r.visits}</span>
                    </p>
                    <p className="hidden text-right text-sm font-semibold text-zinc-900 tabular-nums md:block">{formatMoney(r.spentCents)}</p>
                    <p className="hidden text-sm text-zinc-600 md:block">
                      {filter === "BIRTHDAY" && r.birthdayInDays !== null ? (r.birthdayInDays === 0 ? <strong className="text-pink-600">Hoje! 🎉</strong> : r.birthdayInDays === 1 ? "amanhã" : `em ${r.birthdayInDays} dias`) : relativeDays(r.daysSinceLast)}
                    </p>
                    <div className="hidden md:block">
                      {r.phone && r.marketingOptIn ? (
                        <a href={waLink(r.phone, msg)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} aria-label={`WhatsApp de ${r.name}`} className="grid size-9 place-items-center rounded-xl text-zinc-400 transition hover:bg-[#25d366]/10 hover:text-[#1da851]">
                          <MessageCircle size={17} />
                        </a>
                      ) : (
                        <span title={r.phone ? "Não aceita mensagens (LGPD)" : "Sem telefone"} className="grid size-9 place-items-center text-zinc-200"><MessageCircle size={17} /></span>
                      )}
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </ul>
          {data && rows.length < data.total && (
            <div className="border-t border-zinc-100 p-3 text-center">
              <Btn variant="ghost" loading={loading} onClick={() => setPage((p) => p + 1)}>Carregar mais ({data.total - rows.length})</Btn>
            </div>
          )}
        </Card>
      )}

      <ClientDrawer open={creating} onClose={() => setCreating(false)} onSaved={(id) => router.push(`/painel/clientes/${id}`)} />
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub, i, onClick, accent = "#18181b" }: { icon: typeof UserRound; label: string; value: string; sub: string; i: number; onClick: () => void; accent?: string }) {
  return (
    <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} onClick={onClick} className="group text-left">
      <Card className="h-full p-4 transition group-hover:-translate-y-0.5 group-hover:shadow-lg">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
          <span className="grid size-7 place-items-center rounded-lg" style={{ backgroundColor: `${accent}14`, color: accent }}><Icon size={14} /></span>
          {label}
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 tabular-nums">{value}</p>
        <p className="mt-0.5 truncate text-xs text-zinc-500">{sub}</p>
      </Card>
    </motion.button>
  );
}
