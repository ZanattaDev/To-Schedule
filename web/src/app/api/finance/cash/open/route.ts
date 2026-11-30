import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertCharge, openCashSession } from "@/lib/finance";
import { db } from "@/lib/db";

const schema = z.object({ openingCents: z.number().int().min(0).max(10_000_000) });

export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCharge(membership);
  const { openingCents } = await readBody(req, schema);
  if (await openCashSession(company.id)) throw new ApiError(409, "O caixa já está aberto");
  await db.cashSession.create({ data: { companyId: company.id, openedById: membership.id, openingCents } });
  return json({ ok: true }, 201);
});
