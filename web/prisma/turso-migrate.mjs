// Aplica as migrações do Prisma (SQL) no Turso, em ordem, uma única vez cada.
// Uso: TURSO_DATABASE_URL=... TURSO_AUTH_TOKEN=... node prisma/turso-migrate.mjs
import { createClient } from "@libsql/client";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const url = process.env.TURSO_DATABASE_URL;
if (!url) throw new Error("Defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN");
const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

await db.execute("CREATE TABLE IF NOT EXISTS _app_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
const done = new Set((await db.execute("SELECT name FROM _app_migrations")).rows.map((r) => r.name));
const dir = join(import.meta.dirname, "migrations");
for (const name of readdirSync(dir).filter((n) => /^\d+_/.test(n)).sort()) {
  if (done.has(name)) continue;
  const sql = readFileSync(join(dir, name, "migration.sql"), "utf8");
  await db.executeMultiple(sql);
  await db.execute({ sql: "INSERT INTO _app_migrations (name, applied_at) VALUES (?, ?)", args: [name, new Date().toISOString()] });
  console.log(`aplicada: ${name}`);
}
console.log("Turso em dia.");
