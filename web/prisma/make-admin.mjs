// Marca (ou desmarca) uma conta como ADMIN da plataforma. Só por aqui, nunca pela tela.
// Uso: node prisma/make-admin.mjs voce@email.com        (tira: --remove)
// Para o site publicado, rode com as variáveis do Turso (veja o README).
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";

const [email, flag] = process.argv.slice(2);
if (!email) throw new Error("Uso: node prisma/make-admin.mjs email [--remove]");
const url = process.env.TURSO_DATABASE_URL;
const db = url ? new PrismaClient({ adapter: new PrismaLibSQL({ url, authToken: process.env.TURSO_AUTH_TOKEN }) }) : new PrismaClient();
const make = flag !== "--remove";
const { count } = await db.user.updateMany({ where: { email: email.trim().toLowerCase() }, data: { isSuperAdmin: make } });
console.log(count ? `${email}: ${make ? "agora é ADMIN" : "não é mais admin"}${make ? " (no site publicado, ligue a verificação em duas etapas antes de abrir /admin)" : ""}` : `Conta ${email} não encontrada (crie a conta no site primeiro)`);
await db.$disconnect();
