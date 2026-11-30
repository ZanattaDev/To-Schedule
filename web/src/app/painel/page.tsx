import Link from "next/link";
import { ArrowRight, Cake, CalendarPlus, CheckCircle2, Circle, Clock, HeartCrack, Lock, LockOpen, ShoppingBag, UserPlus, Wallet } from "lucide-react";
import { requireMembership } from "@/lib/auth";
import { aggregateClients, segmentOf } from "@/lib/crm";
import { birthdayIn } from "@/lib/crm-shared";
import { messages, waLink } from "@/lib/crm-messages";
import { db } from "@/lib/db";
import { canCharge, commissions, openCashSession, receivables } from "@/lib/finance";
import { hasPermission } from "@/lib/permissions";
import { addDays, formatDateLong, formatMoney, minutesToHHMM, toLocal, zonedToUtc } from "@/lib/time";
import { FadeIn, Progress, Spark } from "./home-bits";

function greeting(min: number) {
  return min < 12 * 60 ? "Bom dia" : min < 18 * 60 ? "Boa tarde" : "Boa noite";
}

export default async function PanelHome() {
  const { user, membership, company } = await requireMembership();
  const tz = company.timezone;
  const now = toLocal(new Date(), tz);
  const today = now.date;
  const dayStart = zonedToUtc(today, 0, tz);
  const dayEnd = zonedToUtc(addDays(today, 1), 0, tz);
  const monthStart = zonedToUtc(`${today.slice(0, 7)}-01`, 0, tz);

  const can = {
    agenda: hasPermission(membership, "agenda"),
    all: membership.role !== "PROFESSIONAL",
    money: hasPermission(membership, "financeiro"),
    charge: canCharge(membership),
    clients: hasPermission(membership, "clientes"),
    team: hasPermission(membership, "equipe"),
  };
  const mine = can.all ? {} : { providerId: membership.id };

  const [todayAppts, servicesCount, hoursCount, pending] = await Promise.all([
    can.agenda
      ? db.appointment.findMany({
          where: { companyId: company.id, startAt: { gte: dayStart, lt: dayEnd }, ...mine },
          include: { client: { select: { id: true, name: true } }, service: { select: { name: true, color: true } }, provider: { select: { color: true, user: { select: { name: true } } } } },
          orderBy: { startAt: "asc" },
        })
      : [],
    db.service.count({ where: { companyId: company.id, active: true } }),
    db.workingHours.count({ where: { membership: { companyId: company.id } } }),
    can.team ? db.membership.count({ where: { companyId: company.id, status: "PENDING" } }) : 0,
  ]);

  const live = todayAppts.filter((a) => a.status !== "CANCELED");
  const upcoming = live.filter((a) => a.endAt > new Date() && (a.status === "SCHEDULED" || a.status === "CONFIRMED")).slice(0, 6);
  const doneToday = live.filter((a) => a.status === "DONE").length;
  // dia encerrado: mostra o começo de amanhã
  const tomorrow =
    can.agenda && upcoming.length === 0
      ? await db.appointment.findMany({
          where: { companyId: company.id, startAt: { gte: dayEnd, lt: zonedToUtc(addDays(today, 2), 0, tz) }, status: { in: ["SCHEDULED", "CONFIRMED"] }, ...mine },
          include: { client: { select: { id: true, name: true } }, service: { select: { name: true, color: true } }, provider: { select: { color: true, user: { select: { name: true } } } } },
          orderBy: { startAt: "asc" },
          take: 6,
        })
      : [];
  const nextList = upcoming.length ? upcoming : tomorrow;
  const unconfirmed = upcoming.filter((a) => a.status === "SCHEDULED").length;

  // Dinheiro
  let money: null | { today: number; last7: number[]; month: number; prevMonth: number; receivable: number; receivableCount: number; cashOpen: boolean } = null;
  if (can.money || can.charge) {
    const sevenStart = zonedToUtc(addDays(today, -6), 0, tz);
    // mesmo pedaço do mês passado (1º até o dia de hoje), para comparar de forma justa
    const prevFirst = `${addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7)}-01`;
    const prevStart = zonedToUtc(prevFirst, 0, tz);
    const prevSame = zonedToUtc(addDays(prevFirst, Number(today.slice(8))), 0, tz);
    const [pays, month, prevMonth, recv, session] = await Promise.all([
      db.payment.findMany({ where: { companyId: company.id, voidedAt: null, paidAt: { gte: sevenStart, lt: dayEnd } }, select: { paidAt: true, amountCents: true } }),
      can.money ? db.payment.aggregate({ where: { companyId: company.id, voidedAt: null, paidAt: { gte: monthStart, lt: dayEnd } }, _sum: { amountCents: true } }) : null,
      can.money ? db.payment.aggregate({ where: { companyId: company.id, voidedAt: null, paidAt: { gte: prevStart, lt: prevSame } }, _sum: { amountCents: true } }) : null,
      receivables(company.id, dayEnd),
      openCashSession(company.id),
    ]);
    const last7 = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      return pays.filter((p) => toLocal(p.paidAt, tz).date === d).reduce((t, p) => t + p.amountCents, 0);
    });
    money = {
      today: last7[6],
      last7,
      month: month?._sum.amountCents ?? 0,
      prevMonth: prevMonth?._sum.amountCents ?? 0,
      receivable: recv.reduce((t, r) => t + r.dueCents, 0),
      receivableCount: recv.length,
      cashOpen: Boolean(session),
    };
  }

  // Comissão do profissional no mês
  const myCommission = membership.isProvider && !can.money ? (await commissions(company.id, company, monthStart, dayEnd, membership.id))[0] : null;

  // Clientes: aniversariantes de hoje e em risco
  let clients: null | { birthdays: { id: string; name: string; phone: string | null; optIn: boolean }[]; atRisk: number } = null;
  if (can.clients) {
    const [list, agg] = await Promise.all([
      db.client.findMany({ where: { companyId: company.id, erasedAt: null }, select: { id: true, name: true, phone: true, birthDate: true, marketingOptIn: true, createdAt: true } }),
      aggregateClients(company.id),
    ]);
    clients = {
      birthdays: list.filter((c) => birthdayIn(c.birthDate, today, 0) === 0).map((c) => ({ id: c.id, name: c.name, phone: c.phone, optIn: c.marketingOptIn })),
      atRisk: list.filter((c) => {
        const s = segmentOf(agg.get(c.id), c.createdAt);
        return s === "AT_RISK" || s === "LOST";
      }).length,
    };
  }

  const setup = [
    { done: servicesCount > 0, label: "Cadastrar os serviços", href: "/painel/servicos" },
    { done: hoursCount > 0, label: "Definir o horário da equipe", href: "/painel/horarios" },
    { done: Boolean(company.logo), label: "Colocar a logo do espaço", href: "/painel/empresa" },
  ];
  const setupLeft = setup.filter((s) => !s.done).length;
  const delta = money && money.prevMonth ? Math.round(((money.month - money.prevMonth) / money.prevMonth) * 100) : null;

  return (
    <div className="max-w-6xl space-y-5">
      <FadeIn className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-zinc-500 first-letter:uppercase">{formatDateLong(today)}</p>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">{greeting(now.minutes)}, {user.name.split(" ")[0]} 👋</h1>
          {can.agenda && (
            <p className="mt-1 text-sm text-zinc-500">
              {live.length === 0 ? "Nenhum atendimento hoje ainda." : `${live.length} atendimento${live.length > 1 ? "s" : ""} hoje · ${doneToday} concluído${doneToday === 1 ? "" : "s"}`}
              {unconfirmed > 0 && <> · <span className="font-medium text-amber-600">{unconfirmed} sem confirmar</span></>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {can.agenda && <QuickLink href="/painel/agenda" icon={CalendarPlus} primary>Agendar</QuickLink>}
          {can.agenda && (can.all || membership.isProvider) && <QuickLink href="/painel/agenda?bloquear=1" icon={Lock}>Bloquear horário</QuickLink>}
          {can.clients && <QuickLink href="/painel/clientes" icon={UserPlus}>Clientes</QuickLink>}
          {can.charge && <QuickLink href="/painel/financeiro?aba=caixa" icon={ShoppingBag}>Caixa</QuickLink>}
        </div>
      </FadeIn>

      {setupLeft > 0 && can.team && (
        <FadeIn i={1}>
          <div className="rounded-2xl bg-gradient-to-r from-[var(--brand)] to-[var(--brand-2)] p-5 text-white shadow-[0_18px_40px_-20px_var(--brand)]">
            <p className="font-bold">Falta pouco para deixar tudo pronto</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-3">
              {setup.map((s) => (
                <li key={s.label}>
                  <Link href={s.href} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${s.done ? "bg-white/10 text-white/70 line-through" : "bg-white text-zinc-900 hover:-translate-y-px"}`}>
                    {s.done ? <CheckCircle2 size={16} /> : <Circle size={16} className="text-[var(--brand)]" />} {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </FadeIn>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Próximos */}
        {can.agenda && (
          <FadeIn i={2}>
            <Panel title={upcoming.length || !tomorrow.length ? "Próximos atendimentos" : "Amanhã começa com"} href="/painel/agenda" cta="Abrir agenda">
              {nextList.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-400">Nada mais por hoje. {live.length > 0 && "Dia cumprido! 🎉"}</p>
              ) : (
                <ul className="space-y-2">
                  {nextList.map((a, i) => {
                    const s = toLocal(a.startAt, tz).minutes;
                    const e = toLocal(a.endAt, tz).minutes;
                    const nowIn = upcoming.length > 0 && s <= now.minutes && now.minutes < e;
                    return (
                      <li key={a.id} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${nowIn ? "bg-[var(--brand)]/8 ring-1 ring-[var(--brand)]/25" : i === 0 ? "bg-zinc-50" : ""}`}>
                        <div className="w-14 text-center">
                          <p className="text-sm font-bold text-zinc-900 tabular-nums">{minutesToHHMM(s)}</p>
                          {nowIn ? <p className="text-[10px] font-bold text-[var(--brand)]">AGORA</p> : <p className="text-[10px] text-zinc-400">{e - s} min</p>}
                        </div>
                        <span className="h-9 w-1 rounded-full" style={{ backgroundColor: a.service.color }} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-zinc-900">{a.client.name}</p>
                          <p className="truncate text-xs text-zinc-500">{a.service.name}{can.all && ` · com ${a.provider.user.name.split(" ")[0]}`}</p>
                        </div>
                        {a.status === "CONFIRMED" ? (
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">Confirmado</span>
                        ) : (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">A confirmar</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </FadeIn>
        )}

        <div className="space-y-5">
          {money && (
            <FadeIn i={3}>
              <Panel title="Dinheiro" href="/painel/financeiro" cta={can.money ? "Financeiro" : "Caixa"}>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-zinc-500">Recebido hoje</p>
                    <p className="text-3xl font-bold tracking-tight text-zinc-900 tabular-nums">{formatMoney(money.today)}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${money.cashOpen ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500"}`}>
                    {money.cashOpen ? <LockOpen size={12} /> : <Lock size={12} />} Caixa {money.cashOpen ? "aberto" : "fechado"}
                  </span>
                </div>
                {money.last7.some((v) => v > 0) ? (
                  <>
                    <div className="mt-3"><Spark values={money.last7} /></div>
                    <p className="text-[11px] text-zinc-400">últimos 7 dias</p>
                  </>
                ) : (
                  <p className="mt-3 rounded-xl bg-zinc-50 px-3 py-2.5 text-xs text-zinc-500">O gráfico dos últimos 7 dias aparece com os primeiros recebimentos.</p>
                )}
                {can.money && (
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2.5 text-sm">
                    <span className="text-zinc-600">No mês</span>
                    <span className="font-bold text-zinc-900 tabular-nums">
                      {formatMoney(money.month)}
                      {delta !== null && <span className={`ml-2 text-xs ${delta >= 0 ? "text-emerald-600" : "text-red-600"}`}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}%</span>}
                    </span>
                  </div>
                )}
                {money.receivable > 0 && (
                  <Link href="/painel/financeiro?aba=caixa" className="mt-2 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800 transition hover:bg-amber-100">
                    <span className="flex items-center gap-1.5"><Wallet size={14} /> {money.receivableCount} a receber</span>
                    <strong className="tabular-nums">{formatMoney(money.receivable)}</strong>
                  </Link>
                )}
              </Panel>
            </FadeIn>
          )}

          {myCommission && (
            <FadeIn i={3}>
              <Panel title="Minha comissão no mês" href="/painel/financeiro?aba=comissoes" cta="Detalhes">
                <p className="text-3xl font-bold tracking-tight text-zinc-900 tabular-nums">{formatMoney(myCommission.commissionCents)}</p>
                <p className="text-xs text-zinc-500">{myCommission.count} atendimentos · {myCommission.pct}% de {formatMoney(myCommission.baseCents)}</p>
              </Panel>
            </FadeIn>
          )}

          {clients && (
            <FadeIn i={4}>
              <Panel title="Clientes" href="/painel/clientes" cta="Ver todos">
                {clients.birthdays.length > 0 && (
                  <div className="mb-3 rounded-xl bg-pink-50 p-3">
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-pink-800"><Cake size={15} /> Aniversário hoje</p>
                    <ul className="space-y-1.5">
                      {clients.birthdays.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                          <Link href={`/painel/clientes/${c.id}`} className="truncate font-medium text-zinc-900 hover:underline">{c.name}</Link>
                          {c.phone && c.optIn && (
                            <a href={waLink(c.phone, messages.birthday(c.name, company.displayName))} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-lg bg-[#25d366] px-2.5 py-1 text-xs font-semibold text-white">Parabéns 🎉</a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <Link href="/painel/clientes" className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2.5 text-sm transition hover:bg-zinc-100">
                  <span className="flex items-center gap-1.5 text-zinc-700"><HeartCrack size={14} className="text-amber-600" /> Em risco ou sumidos</span>
                  <strong className="text-zinc-900">{clients.atRisk}</strong>
                </Link>
              </Panel>
            </FadeIn>
          )}

          {can.team && (
            <FadeIn i={5}>
              <Panel title="Equipe" href="/painel/equipe" cta="Gerenciar">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-zinc-600">Código de convite</span>
                  <span className="rounded-lg bg-zinc-100 px-2.5 py-1 font-mono font-bold tracking-widest text-zinc-900">{company.inviteCode}</span>
                </div>
                {pending > 0 && (
                  <Link href="/painel/equipe" className="mt-2 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-semibold text-amber-800">
                    {pending} pedido{pending > 1 ? "s" : ""} de acesso esperando <ArrowRight size={14} />
                  </Link>
                )}
              </Panel>
            </FadeIn>
          )}
        </div>
      </div>

      {can.agenda && live.length > 0 && (
        <FadeIn i={6}>
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-5">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 font-semibold text-zinc-900"><Clock size={15} /> Progresso do dia</span>
              <span className="text-zinc-500">{doneToday} de {live.length}</span>
            </div>
            <Progress value={(doneToday / live.length) * 100} color="#18a058" />
          </div>
        </FadeIn>
      )}
    </div>
  );
}

function Panel({ title, href, cta, children }: { title: string; href: string; cta: string; children: React.ReactNode }) {
  return (
    <section className="h-full rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_1px_2px_#0000000a]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold text-zinc-900">{title}</h2>
        <Link href={href} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline">{cta} <ArrowRight size={12} /></Link>
      </div>
      {children}
    </section>
  );
}

function QuickLink({ href, icon: Icon, children, primary }: { href: string; icon: typeof Clock; children: React.ReactNode; primary?: boolean }) {
  return (
    <Link href={href} className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition hover:-translate-y-px ${primary ? "bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2)] text-[var(--brand-ink)] shadow-[0_10px_24px_-12px_var(--brand)]" : "border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"}`}>
      <Icon size={16} /> {children}
    </Link>
  );
}
