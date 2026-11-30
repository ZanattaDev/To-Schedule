import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

// Campos sensíveis ficam fora de toda consulta, a menos que sejam pedidos com `omit: { campo: false }`.
const omit = { user: { passwordHash: true, totpSecret: true, recoveryCodes: true } } as const;

// Em produção (Vercel) o banco é o Turso (SQLite na nuvem); no Mac, o arquivo local de DATABASE_URL.
function createClient() {
  const url = process.env.TURSO_DATABASE_URL;
  if (url) {
    const adapter = new PrismaLibSQL({ url, authToken: process.env.TURSO_AUTH_TOKEN });
    return new PrismaClient({ adapter, omit });
  }
  return new PrismaClient({ omit });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
