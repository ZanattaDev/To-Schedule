import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { assertFinance } from "@/lib/finance";
import { db } from "@/lib/db";

const schema = z.object({ reason: z.string().trim().min(3, "Diga o motivo do estorno").max(200) });

/** Estorno: o pagamento não conta mais, mas fica registrado (quem, quando e por quê). */
export const POST = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  const { reason } = await readBody(req, schema);
  const p = await db.payment.findFirst({ where: { id, companyId: company.id } });
  if (!p) throw new ApiError(404, "Pagamento não encontrado");
  if (p.voidedAt) throw new ApiError(409, "Já estornado");
  await db.payment.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason } });
  await logAuthEvent("payment_voided", membership.userId, `${id} · ${reason}`);
  return json({ ok: true });
});
