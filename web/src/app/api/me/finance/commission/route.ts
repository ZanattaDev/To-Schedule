import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiSession } from "@/lib/api";
import { assertPersonalAccess, personalMonth } from "@/lib/personal";
import { db } from "@/lib/db";

const schema = z.object({ source: z.string().regex(/^COMMISSION:[a-z0-9]+:\d{4}-\d{2}$/) });

/** Lança a comissão do mês (calculada pelo sistema da empresa) como entrada pessoal. Uma vez só por mês/empresa. */
export const POST = apiRoute(async (req) => {
  const session = await requireApiSession();
  const ctx = await assertPersonalAccess(session.userId);
  const { source } = await readBody(req, schema);
  const ym = source.split(":")[2];
  const data = await personalMonth(ctx, ym);
  const c = data.commissions.find((x) => x.source === source);
  if (!c) throw new ApiError(404, "Comissão não encontrada");
  if (c.added) throw new ApiError(409, "Essa comissão já foi lançada");
  const last = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).toISOString().slice(0, 10);
  const date = data.today.startsWith(ym) ? data.today : last;
  await db.personalTransaction.create({
    data: { userId: session.userId, spaceId: ctx.spaceId, type: "INCOME", category: "COMISSAO", amountCents: c.amountCents, description: `Comissão ${c.companyName} (${c.count} atend.)`, date, paid: date <= data.today, source },
  });
  return json({ ok: true }, 201);
});
