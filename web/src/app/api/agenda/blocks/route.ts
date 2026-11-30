import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertCanTouchProvider, getProvider } from "@/lib/agenda";
import { db } from "@/lib/db";
import { isDateStr, zonedToUtc } from "@/lib/time";

const schema = z.object({
  providerId: z.string().max(40),
  date: z.string().refine(isDateStr, "Data inválida"),
  startMin: z.number().int().min(0).max(24 * 60),
  endDate: z.string().refine(isDateStr, "Data inválida").optional(),
  endMin: z.number().int().min(0).max(24 * 60),
  reason: z.string().trim().max(120).optional(),
});

export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  const body = await readBody(req, schema);
  assertCanTouchProvider(membership, body.providerId);
  await getProvider(company.id, body.providerId);
  const startAt = zonedToUtc(body.date, body.startMin, company.timezone);
  const endAt = zonedToUtc(body.endDate ?? body.date, body.endMin, company.timezone);
  if (endAt <= startAt) throw new ApiError(422, "O fim precisa ser depois do início");
  if (endAt.getTime() - startAt.getTime() > 60 * 24 * 60 * 60_000) throw new ApiError(422, "Bloqueio de no máximo 60 dias");
  const block = await db.timeBlock.create({
    data: { membershipId: body.providerId, startAt, endAt, reason: body.reason || null },
  });
  return json({ ok: true, id: block.id }, 201);
});
