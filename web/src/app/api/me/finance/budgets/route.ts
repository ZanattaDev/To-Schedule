import { z } from "zod";
import { apiRoute, json, readBody, requireApiSession } from "@/lib/api";
import { assertPersonalAccess } from "@/lib/personal";
import { EXPENSE_CATS } from "@/lib/personal-shared";
import { db } from "@/lib/db";

const schema = z.object({
  category: z.enum(EXPENSE_CATS.map((c) => c.id) as [string, ...string[]]),
  // 0 remove o limite
  limitCents: z.number().int().min(0).max(100_000_000),
});

export const PUT = apiRoute(async (req) => {
  const session = await requireApiSession();
  const { spaceId } = await assertPersonalAccess(session.userId);
  const { category, limitCents } = await readBody(req, schema);
  if (limitCents === 0) await db.personalBudget.deleteMany({ where: { spaceId, category } });
  else {
    const existing = await db.personalBudget.findFirst({ where: { spaceId, category } });
    if (existing) await db.personalBudget.update({ where: { id: existing.id }, data: { limitCents } });
    // userId só registra quem criou; se essa pessoa já tinha um limite antigo dessa categoria em outra carteira, ele é removido
    else {
      await db.personalBudget.deleteMany({ where: { userId: session.userId, category } });
      await db.personalBudget.create({ data: { userId: session.userId, spaceId, category, limitCents } });
    }
  }
  return json({ ok: true });
});
