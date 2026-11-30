import { NextResponse } from "next/server";
import { apiRoute, ApiError, requireApiMembership } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { aggregateClients, metricsOf } from "@/lib/crm";
import { SEGMENTS, sourceLabel } from "@/lib/crm-shared";
import { readPeriod } from "@/lib/finance";
import { categoryOf, methodLabel } from "@/lib/finance-shared";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { assertReports, buildReport } from "@/lib/reports";
import { minutesToHHMM, toLocal } from "@/lib/time";

const STATUS: Record<string, string> = { SCHEDULED: "Agendado", CONFIRMED: "Confirmado", DONE: "Concluído", NO_SHOW: "Faltou", CANCELED: "Cancelado" };
const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const date = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** CSV para Excel em português: separador ";" e BOM. Neutraliza fórmulas (=, +, -, @) vindas de dados digitados. */
function csv(rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
}

export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertReports(membership);
  const tz = company.timezone;
  const { from, to, start, end } = readPeriod(req.nextUrl.searchParams, tz);
  const type = req.nextUrl.searchParams.get("tipo") ?? "";
  let rows: (string | number | null)[][];

  if (type === "atendimentos") {
    const list = await db.appointment.findMany({
      where: { companyId: company.id, startAt: { gte: start, lt: end } },
      include: {
        client: { select: { name: true } },
        service: { select: { name: true } },
        provider: { select: { user: { select: { name: true } } } },
        payments: { where: { voidedAt: null }, select: { amountCents: true, method: true } },
      },
      orderBy: { startAt: "asc" },
    });
    rows = [["Data", "Hora", "Cliente", "Serviço", "Profissional", "Status", "Valor", "Desconto", "Pago", "Formas"]];
    for (const a of list) {
      const l = toLocal(a.startAt, tz);
      rows.push([date(l.date), minutesToHHMM(l.minutes), a.client.name, a.service.name, a.provider.user.name, STATUS[a.status], money(a.priceCents), money(a.discountCents), money(a.payments.reduce((t, p) => t + p.amountCents, 0)), [...new Set(a.payments.map((p) => methodLabel(p.method)))].join(" + ")]);
    }
  } else if (type === "financeiro") {
    if (!hasPermission(membership, "financeiro")) throw new ApiError(403, "Sem acesso ao financeiro");
    const [payments, expenses] = await Promise.all([
      db.payment.findMany({ where: { companyId: company.id, paidAt: { gte: start, lt: end } }, include: { appointment: { select: { client: { select: { name: true } }, service: { select: { name: true } } } } }, orderBy: { paidAt: "asc" } }),
      db.expense.findMany({ where: { companyId: company.id, date: { gte: from, lte: to } }, orderBy: { date: "asc" } }),
    ]);
    rows = [["Data", "Tipo", "Descrição", "Categoria/Forma", "Valor", "Taxa", "Situação"]];
    for (const p of payments) {
      const l = toLocal(p.paidAt, tz);
      rows.push([date(l.date), "Entrada", p.appointment ? `${p.appointment.service.name} · ${p.appointment.client.name}` : p.description, methodLabel(p.method), money(p.amountCents), money(p.feeCents), p.voidedAt ? `Estornado: ${p.voidReason}` : "OK"]);
    }
    for (const e of expenses) rows.push([date(e.date), "Saída", e.description, categoryOf(e.category).label, `-${money(e.amountCents)}`, "", e.paidAt ? "Paga" : "A pagar"]);
  } else if (type === "clientes") {
    // dados pessoais: só quem tem acesso ao CRM, e fica registrado
    if (!hasPermission(membership, "clientes")) throw new ApiError(403, "Sem acesso aos clientes");
    const [clients, agg] = await Promise.all([
      db.client.findMany({ where: { companyId: company.id, erasedAt: null }, orderBy: { name: "asc" } }),
      aggregateClients(company.id),
    ]);
    rows = [["Nome", "WhatsApp", "E-mail", "Aniversário", "Origem", "Situação", "Visitas", "Total gasto", "Ticket médio", "Última visita", "Aceita mensagens"]];
    for (const c of clients) {
      const m = metricsOf(agg.get(c.id), c.createdAt, tz);
      rows.push([c.name, c.phone, c.email, c.birthDate ? date(c.birthDate) : "", sourceLabel(c.source) ?? "", SEGMENTS[m.segment].label, m.visits, money(m.spentCents), money(m.avgTicketCents), m.lastVisit ? date(m.lastVisit) : "", c.marketingOptIn ? "Sim" : "Não"]);
    }
  } else if (type === "equipe" || type === "servicos") {
    const r = await buildReport(company, from, to);
    rows =
      type === "equipe"
        ? [["Profissional", "Atendimentos", "Faltas", "Faturamento", "Ticket médio", "Clientes únicos", "Ocupação %", "Fidelização %"], ...r.team.map((t) => [t.name, t.done, t.noShows, money(t.revenueCents), money(t.avgTicketCents), t.uniqueClients, String(t.occupancy).replace(".", ","), String(t.loyalty).replace(".", ",")])]
        : [["Serviço", "Quantidade", "Faturamento", "Participação %", "Preço médio"], ...r.services.map((s) => [s.name, s.count, money(s.revenueCents), String(s.share).replace(".", ","), money(s.avgPriceCents)])];
  } else {
    throw new ApiError(400, "Tipo de exportação inválido");
  }

  await logAuthEvent("export", membership.userId, `${type} ${from}..${to} (${rows.length - 1} linhas)`);
  return new NextResponse(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}-${from}-a-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
