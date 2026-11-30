import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertCharge, feeFor, openCashSession } from "@/lib/finance";
import { paymentLines } from "@/lib/finance-schema";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/time";

const schema = z.object({
  appointmentId: z.string().max(40),
  discountCents: z.number().int().min(0).max(10_000_000).default(0),
  payments: paymentLines,
});

/** Fecha a comanda: registra o(s) pagamento(s) e marca o atendimento como concluído. */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCharge(membership);
  const body = await readBody(req, schema);

  const result = await db.$transaction(async (tx) => {
    const appt = await tx.appointment.findFirst({
      where: { id: body.appointmentId, companyId: company.id },
      include: { payments: { where: { voidedAt: null }, select: { amountCents: true } } },
    });
    if (!appt) throw new ApiError(404, "Atendimento não encontrado");
    if (appt.status === "CANCELED" || appt.status === "NO_SHOW") throw new ApiError(422, "Reabra o atendimento antes de cobrar");
    if (appt.coverKind) throw new ApiError(409, "Esse atendimento foi pago pela assinatura/pacote");

    const paid = appt.payments.reduce((t, p) => t + p.amountCents, 0);
    // desconto só antes do primeiro pagamento (depois mudaria o que já foi cobrado)
    const discount = paid > 0 ? appt.discountCents : body.discountCents;
    if (discount > appt.priceCents) throw new ApiError(422, "Desconto maior que o valor do serviço");
    const remaining = appt.priceCents - discount - paid;
    if (remaining <= 0) throw new ApiError(409, "Esse atendimento já está pago");
    const sum = body.payments.reduce((t, p) => t + p.amountCents, 0);
    if (sum !== remaining) throw new ApiError(422, `A soma dos pagamentos precisa dar ${formatMoney(remaining)}`);

    const session = await openCashSession(company.id);
    for (const p of body.payments) {
      await tx.payment.create({
        data: {
          companyId: company.id,
          appointmentId: appt.id,
          kind: "SERVICE",
          method: p.method,
          amountCents: p.amountCents,
          feeCents: feeFor(p.method, p.amountCents, company),
          receivedById: membership.id,
          cashSessionId: session?.id ?? null,
        },
      });
    }
    await tx.appointment.update({ where: { id: appt.id }, data: { status: "DONE", discountCents: discount } });
    return { totalCents: appt.priceCents - discount };
  });
  return json({ ok: true, ...result }, 201);
});
