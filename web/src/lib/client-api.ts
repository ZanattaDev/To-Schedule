export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: Record<string, unknown>,
  ) {
    super(message);
  }
  get fields() {
    return (this.data.fields as Record<string, string> | undefined) ?? {};
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Chamada JSON para as rotas /api do próprio site. */
export async function api<T = Record<string, unknown>>(path: string, body: unknown = {}, method: Method = "POST"): Promise<T> {
  let res: Response;
  const withBody = method !== "GET" && method !== "DELETE";
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: withBody ? { "Content-Type": "application/json" } : undefined,
      body: withBody ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError("Sem conexão. Confira sua internet.", 0, {});
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiClientError(String(data.error ?? "Algo deu errado"), res.status, data);
  return data as T;
}

/** Só aceita caminhos internos, para evitar redirecionamento aberto. */
export function safeNext(next: string | null | undefined, fallback = "/painel") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

export const apiGet = <T = Record<string, unknown>>(path: string) => api<T>(path, undefined, "GET");
