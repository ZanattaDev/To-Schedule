import { z } from "zod";
import { apiRoute, json, readBody, requireApiMembership } from "@/lib/api";
import { assertCharge, feeFor, openCashSession } from "@/lib/finance";
import { paymentLines } from "@/lib/finance-schema";
import { db } from "@/lib/db";

const schema = z.object({
  kind: z.enum(["PRODUCT", "OTHER"]),
  description: z.string().trim().min(2, "Descreva o que foi vendido").max(120),
  payments: paymentLines,
});

/** Venda avulsa no caixa (pomada, bebida, vale-presente...). */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCharge(membership);
  const body = await readBody(req, schema);
  const session = await openCashSession(company.id);
  await db.payment.createMany({
    data: body.payments.map((p) => ({
      companyId: company.id,
      kind: body.kind,
      description: body.description,
      method: p.method,
      amountCents: p.amountCents,
      feeCents: feeFor(p.method, p.amountCents, company),
      receivedById: membership.id,
      cashSessionId: session?.id ?? null,
    })),
  });
  return json({ ok: true }, 201);
});
