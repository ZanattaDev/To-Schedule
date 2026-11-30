import { randomUUID } from "node:crypto";
import { apiRoute, json, readBody, requireApiSession } from "@/lib/api";
import { assertPersonalAccess } from "@/lib/personal";
import { txSchema } from "@/lib/personal-schema";
import { db } from "@/lib/db";

function addMonthsKeepDay(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

export const POST = apiRoute(async (req) => {
  const session = await requireApiSession();
  const { spaceId } = await assertPersonalAccess(session.userId);
  const { repeatMonths, ...data } = await readBody(req, txSchema);
  const n = repeatMonths ?? 1;
  const groupId = n > 1 ? randomUUID() : null;
  // repetidos: o primeiro com o status escolhido; os futuros ficam "previstos"
  await db.personalTransaction.createMany({
    data: Array.from({ length: n }, (_, i) => ({ ...data, userId: session.userId, spaceId, date: addMonthsKeepDay(data.date, i), paid: i === 0 ? data.paid : false, groupId })),
  });
  return json({ ok: true, created: n }, 201);
});
