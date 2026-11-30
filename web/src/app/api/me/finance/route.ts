import { apiRoute, json, requireApiSession } from "@/lib/api";
import { assertPersonalAccess, personalMonth } from "@/lib/personal";

/** Minhas finanças do mês. Só o próprio usuário: a consulta é sempre filtrada pelo userId da sessão. */
export const GET = apiRoute(async (req) => {
  const session = await requireApiSession();
  const ctx = await assertPersonalAccess(session.userId);
  const q = req.nextUrl.searchParams.get("month") ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(q) ? q : new Date().toISOString().slice(0, 7);
  return json(await personalMonth(ctx, month));
});
