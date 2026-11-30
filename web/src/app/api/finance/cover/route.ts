import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { assertCharge } from "@/lib/finance";
import { coverOptions } from "@/lib/covers";
import { db } from "@/lib/db";

async function loadAppt(companyId: string, id: string) {
  const appt = await db.appointment.findFirst({
    where: { id, companyId },
    select: { id: true, clientId: true, serviceId: true, startAt: true, status: true, coverKind: true, payments: { where: { voidedAt: null }, select: { id: true } } },
  });
  if (!appt) throw new ApiError(404, "Atendimento não encontrado");
  return appt;
}

/** Assinaturas e pacotes do cliente que podem pagar este atendimento. */
export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCharge(membership);
  const appt = await loadAppt(company.id, (req.nextUrl.searchParams.get("appointmentId") ?? "").slice(0, 40));
  if (appt.payments.length || appt.coverKind) return json({ options: [] });
  return json({ options: await coverOptions(company, appt) });
});

const schema = z.object({ appointmentId: z.string().max(40), kind: z.enum(["SUBSCRIPTION", "PACKAGE"]), id: z.string().max(40) });

/** Conclui o atendimento usando a assinatura ou uma sessão do pacote (não entra dinheiro agora). */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCharge(membership);
  const body = await readBody(req, schema);
  const appt = await loadAppt(company.id, body.appointmentId);
  if (appt.status === "CANCELED" || appt.status === "NO_SHOW") throw new ApiError(422, "Reabra o atendimento antes");
  if (appt.payments.length) throw new ApiError(409, "Esse atendimento já tem pagamento");
  if (appt.coverKind) throw new ApiError(409, "Esse atendimento já foi pago pela assinatura/pacote");
  const opt = (await coverOptions(company, appt)).find((o) => o.kind === body.kind && o.id === body.id);
  if (!opt) throw new ApiError(422, "Assinatura/pacote não cobre esse atendimento");
  if (!opt.available) throw new ApiError(422, opt.detail);

  const updated = await db.appointment.updateMany({
    where: { id: appt.id, coverKind: null },
    data: { status: "DONE", coverKind: body.kind, coverId: body.id, discountCents: (await db.appointment.findUniqueOrThrow({ where: { id: appt.id }, select: { priceCents: true } })).priceCents },
  });
  if (!updated.count) throw new ApiError(409, "Atendimento alterado por outra pessoa, tente de novo");
  return json({ ok: true, title: opt.title });
});
