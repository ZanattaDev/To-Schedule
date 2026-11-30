import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { rateLimit } from "./rate-limit";
import { db } from "./db";
import { getActiveCompanyId, getSession, requestMeta } from "./session";

const MAX_BODY = 32 * 1024;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Só aceita chamadas do próprio site (CSRF), em JSON e com corpo pequeno. */
function checkRequest(req: NextRequest, maxBody = MAX_BODY) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw new ApiError(403, "Origem não permitida");
  // Leitura (GET) não muda nada; o navegador nem manda Origin nela.
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) throw new ApiError(403, "Origem não permitida");
  const hasBody = Number(req.headers.get("content-length") ?? 0) > 0 || req.headers.has("transfer-encoding");
  if (hasBody && !req.headers.get("content-type")?.startsWith("application/json")) {
    throw new ApiError(415, "Envie JSON");
  }
  if (Number(req.headers.get("content-length") ?? 0) > maxBody) throw new ApiError(413, "Requisição grande demais");
}

export async function readBody<S extends z.ZodType>(req: NextRequest, schema: S, maxBody = MAX_BODY): Promise<z.infer<S>> {
  const text = await req.text();
  if (text.length > maxBody) throw new ApiError(413, "Requisição grande demais");
  let raw: unknown;
  try {
    raw = JSON.parse(text || "{}");
  } catch {
    throw new ApiError(400, "JSON inválido");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      fields[key] ??= issue.message;
    }
    throw new ApiError(422, "Confira os campos destacados", { fields });
  }
  return parsed.data;
}

export async function limit(scope: string, key: string | null, max: number, windowMs: number) {
  const result = rateLimit(`${scope}:${key ?? "anon"}`, max, windowMs);
  if (!result.ok) {
    const minutes = Math.max(1, Math.ceil(result.retryAfter / 60));
    throw new ApiError(429, `Muitas tentativas. Tente de novo em ${minutes} min.`, {
      retryAfter: result.retryAfter,
    });
  }
}

export async function limitByIp(scope: string, max: number, windowMs: number) {
  const { ip } = await requestMeta();
  await limit(scope, ip, max, windowMs);
}

export async function requireApiSession() {
  const session = await getSession();
  if (!session) throw new ApiError(401, "Sessão expirada. Entre de novo.");
  const u = await db.user.findUnique({ where: { id: session.userId }, select: { disabledAt: true } });
  if (!u || u.disabledAt) throw new ApiError(401, "Sessão expirada. Entre de novo.");
  return session;
}

/** Usuário logado + vínculo ativo com a empresa selecionada (para as rotas de dados da empresa). */
export async function requireApiMembership() {
  const session = await requireApiSession();
  const active = await db.membership.findMany({
    where: { userId: session.userId, status: "ACTIVE" },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });
  if (active.length === 0) throw new ApiError(403, "Você ainda não faz parte de uma empresa");
  const selected = await getActiveCompanyId();
  const membership = active.find((m) => m.companyId === selected) ?? active[0];
  if (membership.company.suspendedAt) throw new ApiError(403, "Esta empresa está suspensa. Fale com o suporte do To Schedule.");
  return { session, membership, company: membership.company };
}

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: NextRequest, ctx: Ctx) => Promise<Response>;

/** Envolve um route handler com as checagens e o tratamento de erro padrão. */
/** `maxBody` maior só para rotas de upload (ex.: fotos). */
export function apiRoute(handler: Handler, opts: { maxBody?: number } = {}): Handler {
  return async (req, ctx) => {
    try {
      checkRequest(req, opts.maxBody);
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        const res = json({ error: err.message, ...err.extra }, err.status);
        if (err.status === 429 && typeof err.extra.retryAfter === "number") {
          res.headers.set("Retry-After", String(err.extra.retryAfter));
        }
        return res;
      }
      console.error(err);
      return json({ error: "Erro inesperado. Tente de novo." }, 500);
    }
  };
}
