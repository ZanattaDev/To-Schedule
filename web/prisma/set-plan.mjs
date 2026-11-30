// Define o plano de uma empresa (até existir cobrança online).
// Uso: node prisma/set-plan.mjs "Barbearia do Zé" PRO   (ou FREE)
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";

const [name, plan] = process.argv.slice(2);
if (!name || !["PRO", "FREE"].includes(plan)) throw new Error('Uso: node prisma/set-plan.mjs "Nome exibido" PRO|FREE');
const url = process.env.TURSO_DATABASE_URL;
const db = url ? new PrismaClient({ adapter: new PrismaLibSQL({ url, authToken: process.env.TURSO_AUTH_TOKEN }) }) : new PrismaClient();
const { count } = await db.company.updateMany({ where: { displayName: name }, data: { plan, planSince: plan === "PRO" ? new Date() : null, planUntil: null } });
console.log(count ? `${name}: plano ${plan}` : `Empresa "${name}" não encontrada`);
await db.$disconnect();
