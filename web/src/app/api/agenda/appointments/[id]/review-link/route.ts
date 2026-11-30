import { apiRoute, ApiError, json, requireApiMembership } from "@/lib/api";
import { assertCanTouchProvider } from "@/lib/agenda";
import { hashToken, newToken } from "@/lib/booking";
import { db } from "@/lib/db";

/** Gera o link para o cliente avaliar o atendimento (vai pelo WhatsApp). */
export const POST = apiRoute(async (_req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  const appt = await db.appointment.findFirst({ where: { id, companyId: company.id }, include: { review: { select: { id: true } } } });
  if (!appt) throw new ApiError(404, "Atendimento não encontrado");
  assertCanTouchProvider(membership, appt.providerId);
  if (appt.status !== "DONE") throw new ApiError(422, "Conclua o atendimento antes de pedir avaliação");
  if (appt.review) throw new ApiError(409, "Esse cliente já avaliou");
  const token = newToken();
  await db.appointment.update({ where: { id: appt.id }, data: { publicTokenHash: hashToken(token) } });
  return json({ path: `/agendar/meu/${token}` });
});
