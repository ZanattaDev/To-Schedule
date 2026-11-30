import "server-only";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";

const COST = 12;
// Hash fixo usado quando o e-mail não existe, para o tempo de resposta ser igual.
const DUMMY_HASH = bcrypt.hashSync("to-schedule-dummy-password", COST);

export const hashPassword = (password: string) => bcrypt.hash(password, COST);

export async function verifyPassword(password: string, hash: string | null | undefined) {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return ok && Boolean(hash);
}

const COMMON = new Set([
  "12345678", "123456789", "1234567890", "password", "senha123", "senha1234", "qwerty123",
  "abc12345", "11111111", "00000000", "12341234", "iloveyou", "brasil123", "mudar123",
]);

/** Regras locais; retorna a mensagem de erro ou null. */
export function passwordProblem(password: string, context: string[] = []) {
  if (password.length < 10) return "Use pelo menos 10 caracteres";
  // bcrypt só considera os primeiros 72 bytes
  if (Buffer.byteLength(password) > 72) return "Use no máximo 72 caracteres";
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) return "Misture letras e números";
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return "Essa senha é muito comum";
  for (const c of context) {
    const piece = c.toLowerCase().split("@")[0];
    if (piece.length >= 4 && lower.includes(piece)) return "Não use seu nome ou e-mail na senha";
  }
  return null;
}

/**
 * Quantas vezes a senha apareceu em vazamentos (Have I Been Pwned, k-anonymity:
 * só os 5 primeiros caracteres do SHA-1 saem do servidor). Falha aberta: em erro, 0.
 */
export async function pwnedCount(password: string) {
  const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`, {
      headers: { "Add-Padding": "true", "User-Agent": "to-schedule" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!res.ok) return 0;
    const suffix = sha1.slice(5);
    for (const line of (await res.text()).split("\n")) {
      const [s, n] = line.trim().split(":");
      if (s === suffix) return Number(n) || 0;
    }
  } catch {}
  return 0;
}

export async function validateNewPassword(password: string, context: string[] = []) {
  const problem = passwordProblem(password, context);
  if (problem) return problem;
  if ((await pwnedCount(password)) > 0) {
    return "Essa senha já apareceu em vazamentos de dados. Escolha outra.";
  }
  return null;
}
