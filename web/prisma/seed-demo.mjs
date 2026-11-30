// Dados de demonstração para a empresa de teste: node prisma/seed-demo.mjs
// Recria serviços, horários, clientes e agendamentos da "Barbearia do Zé" (não mexe em contas).
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";

// Com TURSO_DATABASE_URL, popula o banco da nuvem; sem, o arquivo local.
const tursoUrl = process.env.TURSO_DATABASE_URL;
const db = tursoUrl ? new PrismaClient({ adapter: new PrismaLibSQL({ url: tursoUrl, authToken: process.env.TURSO_AUTH_TOKEN }) }) : new PrismaClient();
const OFFSET = -3; // America/Sao_Paulo (sem horário de verão desde 2019)

const company = await db.company.findFirst({ where: { displayName: "Barbearia do Zé" } });
if (!company) throw new Error("Empresa de teste não encontrada");
const members = await db.membership.findMany({ where: { companyId: company.id, status: "ACTIVE" }, include: { user: true }, orderBy: { createdAt: "asc" } });

const colors = ["#6d5efc", "#e0821e", "#0fa39a", "#e0457b"];
await db.commissionPayout.deleteMany({ where: { companyId: company.id } });
await db.payment.deleteMany({ where: { companyId: company.id } });
await db.expense.deleteMany({ where: { companyId: company.id } });
await db.cashSession.deleteMany({ where: { companyId: company.id } });
await db.appointment.deleteMany({ where: { companyId: company.id } });
await db.service.deleteMany({ where: { companyId: company.id } });
await db.client.deleteMany({ where: { companyId: company.id } });
for (const [i, m] of members.entries()) {
  await db.workingHours.deleteMany({ where: { membershipId: m.id } });
  await db.timeBlock.deleteMany({ where: { membershipId: m.id } });
  await db.membership.update({ where: { id: m.id }, data: { isProvider: true, color: colors[i % colors.length], commissionPct: i === 0 ? 40 : 50 } });
  const days = i === 0 ? [1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6];
  await db.workingHours.createMany({
    data: days.flatMap((weekday) =>
      weekday === 6
        ? [{ membershipId: m.id, weekday, startMin: 8 * 60, endMin: 14 * 60 }]
        : [
            { membershipId: m.id, weekday, startMin: 9 * 60, endMin: 12 * 60 },
            { membershipId: m.id, weekday, startMin: 13 * 60 + (i ? 30 : 0), endMin: 19 * 60 + (i ? 30 : 0) },
          ],
    ),
  });
}

const services = [];
for (const [name, durationMin, price, color] of [
  ["Corte masculino", 30, 45, "#6d5efc"],
  ["Barba completa", 30, 35, "#e0821e"],
  ["Corte + barba", 60, 70, "#0fa39a"],
  ["Degradê navalhado", 45, 55, "#2f7fd1"],
  ["Pigmentação", 45, 60, "#e0457b"],
  ["Sobrancelha", 15, 15, "#18a058"],
]) {
  services.push(
    await db.service.create({
      data: { companyId: company.id, name, durationMin, priceCents: price * 100, color, providers: { create: members.map((m) => ({ membershipId: m.id })) } },
    }),
  );
}

const names = [
  "Lucas Martins", "Rafael Souza", "Bruno Almeida", "Diego Costa", "Thiago Lima", "Mateus Rocha", "Gabriel Pereira", "Felipe Ramos",
  "André Oliveira", "Vinícius Melo", "João Pedro Santos", "Caio Nunes", "Henrique Barros", "Gustavo Farias", "Leonardo Teixeira",
  "Eduardo Pinto", "Rodrigo Cardoso", "Marcelo Duarte", "Fernando Ribeiro", "Igor Mendes", "Pablo Azevedo", "Renan Moreira",
  "Samuel Freitas", "Otávio Castro", "Murilo Campos", "Daniel Viana", "Arthur Correia", "Enzo Carvalho", "Heitor Dias", "Nicolas Prado",
  "Davi Monteiro", "Bernardo Lopes", "Pietro Gomes", "Ricardo Neves", "Fábio Rezende",
];
const SOURCES = ["INDICACAO", "INSTAGRAM", "GOOGLE", "PASSANDO", "INDICACAO", "INSTAGRAM"];
const TAGS = [["Prefere tesoura"], ["Pontual"], ["Indica amigos"], ["Gosta de conversar"], [], [], ["Alergia a pomada"], ["Silencioso"], []];
const fmt0 = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
const today0 = fmt0.format(new Date());
const clients = [];
for (const [i, name] of names.entries()) {
  // alguns aniversariantes nos próximos dias (um hoje)
  const bdOffset = i === 3 ? 0 : i % 7 === 1 ? i : null;
  let birthDate = null;
  if (bdOffset !== null) {
    const d = new Date(Date.parse(`${today0}T12:00:00Z`) + bdOffset * 86_400_000);
    birthDate = `${1975 + (i * 7) % 30}-${d.toISOString().slice(5, 10)}`;
  } else if (i % 3 === 0) birthDate = `${1980 + (i % 25)}-${String(1 + (i % 12)).padStart(2, "0")}-${String(3 + (i % 25)).padStart(2, "0")}`;
  clients.push(
    await db.client.create({
      data: {
        companyId: company.id,
        name,
        phone: `489${String(91000000 + i * 104729).slice(0, 8)}`,
        birthDate,
        source: SOURCES[i % SOURCES.length],
        tags: JSON.stringify(TAGS[i % TAGS.length]),
        instagram: i % 4 === 0 ? name.toLowerCase().split(" ")[0] + ".barba" : null,
        marketingOptIn: i % 11 !== 5,
        notes: i === 0 ? "Corte 2 dedos em cima, máquina 1 nas laterais. Não gosta de gel." : null,
        createdAt: new Date(Date.now() - (240 - (i % 8) * 25) * 86_400_000),
      },
    }),
  );
}
// sumindo/sumidos não aparecem nos próximos dias (senão não estariam sumidos)
const regulars = clients.filter((_, i) => i % 7 !== 4 && i % 7 !== 5);

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
const today = fmt.format(new Date());
const at = (date, min) => new Date(Date.parse(`${date}T00:00:00Z`) + (min - OFFSET * 60) * 60_000);
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

let seed = 7;
const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
let count = 0;
// Movimento do dia a dia (8 meses para trás + a próxima semana), sem sobreposição por profissional
const allHours = await db.workingHours.findMany({ where: { membershipId: { in: members.map((m) => m.id) } }, orderBy: { startMin: "asc" } });
const taken = new Map(); // `${prov}|${date}` -> [[s,e]]
const nearData = [];
for (let d = -240; d <= 6; d++) {
  const date = addDays(today, d);
  const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
  for (const m of members) {
    const hours = allHours.filter((h) => h.membershipId === m.id && h.weekday === wd);
    for (const h of hours) {
      let t = h.startMin;
      while (t < h.endMin) {
        const s = services[Math.floor(rand() * services.length)];
        if (t + s.durationMin > h.endMin) break;
        if (rand() < (d === 0 ? 0.68 : d < -2 ? 0.5 : 0.55)) {
          const past = d < 0 || (d === 0 && t < 11 * 60);
          const status = past ? (rand() < 0.88 ? "DONE" : "NO_SHOW") : rand() < 0.45 ? "CONFIRMED" : rand() < 0.08 ? "CANCELED" : "SCHEDULED";
          nearData.push({
            companyId: company.id,
            providerId: m.id,
            serviceId: s.id,
            clientId: regulars[Math.floor(rand() * regulars.length)].id,
            startAt: at(date, t),
            endAt: at(date, t + s.durationMin),
            status: d < -2 && rand() < 0.04 ? "CANCELED" : status,
            priceCents: s.priceCents,
            createdById: members[0].id,
          });
          const key = `${m.id}|${date}`;
          taken.set(key, [...(taken.get(key) ?? []), [t, t + s.durationMin]]);
          count++;
          t += s.durationMin;
        } else t += 15 * (1 + Math.floor(rand() * 2));
      }
    }
  }
}

await db.appointment.createMany({ data: nearData });

// Histórico de 8 meses com perfis diferentes: fiéis, regulares, sumindo, sumidos e novos
const histData = [];
for (const [i, c] of clients.entries()) {
  const profile = i % 7; // 0,1 fiel · 2,3 regular · 4 sumindo · 5 sumido · 6 novo
  const every = profile <= 1 ? 14 + (i % 3) * 3 : profile <= 3 ? 28 + (i % 4) * 4 : profile === 4 ? 24 : profile === 5 ? 30 : 0;
  const stopAgo = profile === 4 ? 50 + (i % 3) * 8 : profile === 5 ? 120 + (i % 4) * 15 : 3;
  const startAgo = profile === 6 ? 12 + (i % 10) : 235 - (i % 5) * 10;
  const fav = members[i % members.length];
  const favSvc = services[i % 3 === 0 ? 2 : i % 3 === 1 ? 0 : 3];
  for (let ago = startAgo; ago >= stopAgo; ago -= profile === 6 ? 999 : every + ((i + ago) % 5) - 2) {
    const date = addDays(today, -ago);
    const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (wd === 0 || wd === 1) continue;
    const prov = rand() < 0.85 ? fav : members[(i + 1) % members.length];
    const svc = rand() < 0.7 ? favSvc : services[Math.floor(rand() * services.length)];
    const key = `${prov.id}|${date}`;
    const list = taken.get(key) ?? [];
    const free = (st) => !list.some(([a, b]) => st < b && a < st + svc.durationMin);
    // só dentro do expediente do profissional naquele dia
    const work = allHours.filter((h) => h.membershipId === prov.id && h.weekday === wd);
    if (!work.length) continue;
    const inWork = (st) => work.some((h) => st >= h.startMin && st + svc.durationMin <= h.endMin);
    let slot = -1;
    for (let tries = 0; tries < 60; tries++) {
      const h = work[Math.floor(rand() * work.length)];
      const st = h.startMin + Math.floor(rand() * Math.max(1, (h.endMin - h.startMin - svc.durationMin) / 15 + 1)) * 15;
      if (inWork(st) && free(st)) { slot = st; break; }
    }
    if (slot < 0) continue;
    taken.set(key, [...list, [slot, slot + svc.durationMin]]);
    histData.push({
      companyId: company.id, providerId: prov.id, serviceId: svc.id, clientId: c.id,
      startAt: at(date, slot), endAt: at(date, slot + svc.durationMin),
      status: rand() < 0.94 ? "DONE" : rand() < 0.5 ? "NO_SHOW" : "CANCELED",
      priceCents: svc.priceCents, createdById: members[0].id,
      notes: rand() < 0.06 ? "Pediu para deixar a nuca mais baixa" : null,
    });
  }
}
await db.appointment.createMany({ data: histData });
await db.clientNote.create({ data: { clientId: clients[0].id, authorId: members[0].id, text: "Vai casar em março, quer fazer o dia do noivo aqui com os padrinhos." } });

// almoço estendido do segundo profissional amanhã
if (members[1]) {
  await db.timeBlock.create({ data: { membershipId: members[1].id, startAt: at(addDays(today, 1), 15 * 60), endAt: at(addDays(today, 1), 16 * 60 + 30), reason: "Dentista" } });
}

// ---------- Financeiro ----------
const fees = { DEBIT: company.feeDebitBp, CREDIT: company.feeCreditBp, PIX: company.feePixBp, CASH: 0 };
const pickMethod = () => { const r = rand(); return r < 0.45 ? "PIX" : r < 0.6 ? "CASH" : r < 0.8 ? "DEBIT" : "CREDIT"; };
const session = await db.cashSession.create({ data: { companyId: company.id, openedById: members[0].id, openingCents: 10000, openedAt: at(today, 8 * 60 + 40) } });
const done = await db.appointment.findMany({ where: { companyId: company.id, status: "DONE" }, orderBy: { startAt: "asc" } });
const payData = [];
const todayStart = at(today, 0);
let unpaidToday = 0;
for (const a of done) {
  // deixa 2 atendimentos de hoje "a receber" para mostrar no caixa
  if (a.startAt >= todayStart && unpaidToday < 2) { unpaidToday++; continue; }
  const discount = rand() < 0.08 ? 500 : 0;
  if (discount) await db.appointment.update({ where: { id: a.id }, data: { discountCents: discount } });
  const total = a.priceCents - discount;
  const m = pickMethod();
  payData.push({ companyId: company.id, appointmentId: a.id, kind: "SERVICE", method: m, amountCents: total, feeCents: Math.round((total * fees[m]) / 10000), receivedById: members[0].id, paidAt: a.endAt, cashSessionId: a.startAt >= todayStart ? session.id : null });
}
// vendas de produto
const PRODUCTS = [["Pomada modeladora", 3500], ["Óleo para barba", 4500], ["Shampoo antiqueda", 5900], ["Cerveja long neck", 1200], ["Balm pós-barba", 3900]];
for (let d = -200; d <= 0; d++) {
  if (rand() < 0.35) {
    const [name, price] = PRODUCTS[Math.floor(rand() * PRODUCTS.length)];
    const m = pickMethod();
    payData.push({ companyId: company.id, kind: "PRODUCT", description: name, method: m, amountCents: price, feeCents: Math.round((price * fees[m]) / 10000), receivedById: members[0].id, paidAt: at(addDays(today, d), 11 * 60 + Math.floor(rand() * 400)), cashSessionId: d === 0 ? session.id : null });
  }
}
await db.payment.createMany({ data: payData.filter((p) => p.paidAt <= new Date()) });

// despesas dos últimos 8 meses + contas do mês
const expData = [];
const month0 = today.slice(0, 7);
for (let k = 7; k >= 0; k--) {
  const base = new Date(Date.UTC(+month0.slice(0, 4), +month0.slice(5, 7) - 1 - k, 1));
  const ym = base.toISOString().slice(0, 7);
  const day = (n) => `${ym}-${String(n).padStart(2, "0")}`;
  const current = k === 0;
  const paidIf = (d) => (!current || d <= today ? new Date(`${d}T15:00:00Z`) : null);
  const add = (description, category, amountCents, d) => expData.push({ companyId: company.id, description, category, amountCents, date: d, paidAt: paidIf(d), createdById: members[0].id });
  add("Aluguel do salão", "ALUGUEL", 280000, day(5));
  add("Energia elétrica", "CONTAS", 38000 + Math.floor(rand() * 9000), day(10));
  add("Água", "CONTAS", 9000 + Math.floor(rand() * 3000), day(12));
  add("Internet fibra", "CONTAS", 12990, current ? addDays(today, 3) : day(15));
  add("Lâminas, pomadas e toalhas", "PRODUTOS", 45000 + Math.floor(rand() * 25000), day(8));
  add("Reposição de produtos para revenda", "PRODUTOS", 30000 + Math.floor(rand() * 20000), day(20));
  if (k % 2 === 0) add("Impulsionamento Instagram", "MARKETING", 15000, day(18));
  if (k === 3) add("Conserto da cadeira 2", "MANUTENCAO", 42000, day(22));
  add("Simples Nacional (DAS)", "IMPOSTOS", 32000 + Math.floor(rand() * 8000), current ? addDays(today, 6) : day(20));
}
await db.expense.createMany({ data: expData });

// comissão do mês passado já paga
const prevMonthFirst = new Date(Date.UTC(+month0.slice(0, 4), +month0.slice(5, 7) - 2, 1)).toISOString().slice(0, 10);
const prevMonthLast = addDays(`${month0}-01`, -1);
for (const m of members) {
  const appts = await db.appointment.findMany({ where: { providerId: m.id, status: "DONE", startAt: { gte: at(prevMonthFirst, 0), lt: at(`${month0}-01`, 0) } } });
  const pct = (await db.membership.findUnique({ where: { id: m.id } })).commissionPct;
  const amount = Math.round(appts.reduce((t, a) => t + a.priceCents - a.discountCents, 0) * pct / 100);
  if (!amount) continue;
  const exp = await db.expense.create({ data: { companyId: company.id, description: `Comissão ${m.user.name.split(" ")[0]} (${prevMonthFirst.slice(8)}/${prevMonthFirst.slice(5, 7)} a ${prevMonthLast.slice(8)}/${prevMonthLast.slice(5, 7)})`, category: "COMISSOES", amountCents: amount, date: `${month0}-02`, paidAt: new Date(`${month0}-02T15:00:00Z`), createdById: members[0].id } });
  await db.commissionPayout.create({ data: { companyId: company.id, membershipId: m.id, fromDate: prevMonthFirst, toDate: prevMonthLast, amountCents: amount, expenseId: exp.id, paidAt: new Date(`${month0}-02T15:00:00Z`) } });
}

// ---------- Plano Pro + Minhas finanças de cada pessoa (dados privados de cada um) ----------
await db.company.update({ where: { id: company.id }, data: { plan: "PRO", planSince: new Date(`${month0}-01T12:00:00Z`) } });
for (const [mi, m] of members.entries()) {
  const userId = m.userId;
  await db.personalTransaction.deleteMany({ where: { userId } });
  await db.personalBudget.deleteMany({ where: { userId } });
  await db.personalGoal.deleteMany({ where: { userId } });
  const pt = [];
  const k = mi === 0 ? 1.4 : 1; // o dono ganha e gasta um pouco mais
  for (let back = 5; back >= 0; back--) {
    const ym = new Date(Date.UTC(+month0.slice(0, 4), +month0.slice(5, 7) - 1 - back, 1)).toISOString().slice(0, 7);
    const day = (n) => `${ym}-${String(n).padStart(2, "0")}`;
    const current = back === 0;
    const isPaid = (d) => !current || d <= today;
    const add = (type, category, description, cents, d) => pt.push({ userId, type, category, description, amountCents: Math.round(cents), date: d, paid: isPaid(d) });
    if (!current) add("INCOME", "COMISSAO", "Comissão Barbearia do Zé", (330000 + rand() * 90000) * k, day(5));
    add("INCOME", "GORJETA", "Gorjetas da semana", 8000 + rand() * 6000, day(9));
    add("INCOME", "GORJETA", "Gorjetas da semana", 7000 + rand() * 6000, day(23));
    if (rand() < 0.5) add("INCOME", "EXTRA", "Corte em domicílio", 12000, day(17));
    add("EXPENSE", "MORADIA", "Aluguel", 120000 * k, day(6));
    add("EXPENSE", "CONTAS", "Energia", 13000 + rand() * 5000, day(12));
    add("EXPENSE", "CONTAS", "Internet", 9990, day(15));
    add("EXPENSE", "ASSINATURAS", "Streaming", 5590, day(16));
    add("EXPENSE", "TRANSPORTE", "Combustível", 18000 + rand() * 8000, day(8));
    add("EXPENSE", "CARTAO", "Fatura do cartão", 35000 + rand() * 25000, day(20));
    for (const d of [3, 11, 18, 26]) add("EXPENSE", "MERCADO", "Mercado", 18000 + rand() * 12000, day(d));
    for (const d of [7, 14, 21]) add("EXPENSE", "ALIMENTACAO", "Almoço / lanche", 4000 + rand() * 5000, day(d));
    if (rand() < 0.7) add("EXPENSE", "LAZER", "Saída com os amigos", 12000 + rand() * 15000, day(13));
    if (rand() < 0.4) add("EXPENSE", "SAUDE", "Farmácia", 6000 + rand() * 5000, day(19));
    if (rand() < 0.3) add("EXPENSE", "COMPRAS", "Roupa", 15000 + rand() * 10000, day(24));
  }
  await db.personalTransaction.createMany({ data: pt });
  await db.personalBudget.createMany({ data: [
    { userId, category: "LAZER", limitCents: 25000 },
    { userId, category: "ALIMENTACAO", limitCents: 15000 },
    { userId, category: "MERCADO", limitCents: 90000 },
  ] });
  await db.personalGoal.createMany({ data: [
    { userId, name: "Reserva de emergência", emoji: "🛟", color: "#18a058", targetCents: 600000, savedCents: 90000 },
    { userId, name: mi === 0 ? "Cadeira nova" : "Máquina de corte nova", emoji: "💈", color: "#e0821e", targetCents: mi === 0 ? 350000 : 150000, savedCents: mi === 0 ? 40000 : 65000, deadline: addDays(today, 60) },
  ] });
}
console.log("minhas finanças: dados pessoais de exemplo criados (plano Pro)");
console.log(`financeiro: ${payData.length} recebimentos, ${expData.length} despesas, caixa aberto`);

console.log(`ok: ${services.length} serviços, ${clients.length} clientes, ${count + histData.length} agendamentos para ${members.map((m) => m.user.name).join(", ")}`);
await db.$disconnect();
