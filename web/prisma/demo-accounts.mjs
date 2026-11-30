// Cria (ou atualiza) as contas de teste e a Barbearia do Zé com SENHAS FORTES aleatórias.
// As senhas vão para CONTAS-TESTE.local.md (fora do git e do deploy), nunca para o terminal.
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import bcrypt from "bcryptjs";
import { randomBytes, randomInt } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const url = process.env.TURSO_DATABASE_URL;
const db = url ? new PrismaClient({ adapter: new PrismaLibSQL({ url, authToken: process.env.TURSO_AUTH_TOKEN }) }) : new PrismaClient();
const site = process.env.APP_URL ?? "http://localhost:3000";

const pass = () => `Agenda-${randomBytes(6).toString("base64url")}-${randomInt(10, 99)}`;
const accounts = [
  { email: "dono@teste.local", name: "Carlos Dono", phone: "48999998888", role: "OWNER", label: "Dono (vê tudo)" },
  { email: "func@teste.local", name: "Rayssa Barbeira", phone: "48988887777", role: "PROFESSIONAL", label: "Profissional (acesso limitado)" },
];
const ALL = "agenda,clientes,financeiro,dashboard,relatorios,equipe,empresa";

let company = await db.company.findFirst({ where: { displayName: "Barbearia do Zé" } });
if (!company) {
  company = await db.company.create({
    data: { segment: "BARBEARIA", documentType: "CNPJ", document: "11222333000181", legalName: "Barbearia Teste LTDA", displayName: "Barbearia do Zé", primaryColor: "#1f2937", inviteCode: "ZE" + randomBytes(3).toString("hex").toUpperCase().slice(0, 4) },
  });
}

const lines = [`# Contas de teste — ${site}`, "", "Arquivo local (não vai para o git nem para a Vercel). Para gerar senhas novas, rode o script de novo.", ""];
for (const a of accounts) {
  const password = pass();
  const user = await db.user.upsert({
    where: { email: a.email },
    update: { passwordHash: await bcrypt.hash(password, 12), failedLogins: 0, lockedUntil: null, totpEnabled: false, totpSecret: null },
    create: { email: a.email, name: a.name, phone: a.phone, passwordHash: await bcrypt.hash(password, 12) },
  });
  await db.session.deleteMany({ where: { userId: user.id } });
  await db.membership.upsert({
    where: { userId_companyId: { userId: user.id, companyId: company.id } },
    update: { status: "ACTIVE", role: a.role },
    create: { userId: user.id, companyId: company.id, role: a.role, status: "ACTIVE", permissions: a.role === "OWNER" ? ALL : "agenda", isProvider: true },
  });
  lines.push(`- **${a.label}** — e-mail \`${a.email}\` · senha \`${password}\``);
}
lines.push("", `Código de convite da barbearia: \`${company.inviteCode}\``);
const file = join(import.meta.dirname, "..", "CONTAS-TESTE.local.md");
writeFileSync(file, lines.join("\n") + "\n");
console.log(`Contas prontas. Senhas salvas em ${file}`);
await db.$disconnect();
