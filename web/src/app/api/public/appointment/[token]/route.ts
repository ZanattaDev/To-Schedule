import { z } from "zod";
import { apiRoute, ApiError, json, limitByIp, readBody } from "@/lib/api";
import { hashToken } from "@/lib/booking";
import { db } from "@/lib/db";
import { toLocal } from "@/lib/time";

async function load(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) throw new ApiError(404, "Agendamento não encontrado");
  const appt = await db.appointment.findUnique({
    where: { publicTokenHash: hashToken(token) },
    include: {
      company: { select: { displayName: true, slug: true, phone: true, timezone: true, primaryColor: true, logo: true, bookingCancelHours: true, address: true, addressNumber: true, city: true } },
      service: { select: { name: true, durationMin: true } },
      provider: { select: { user: { select: { name: true } } } },
      client: { select: { name: true } },
      review: { select: { rating: true, comment: true } },
      payments: { where: { voidedAt: null }, select: { id: true } },
    },
  });
  if (!appt) throw new ApiError(404, "Agendamento não encontrado");
  return appt;
}

const canCancel = (a: Awaited<ReturnType<typeof load>>) =>
  (a.status === "SCHEDULED" || a.status === "CONFIRMED") && a.payments.length === 0 && a.startAt.getTime() - Date.now() >= a.company.bookingCancelHours * 3_600_000;

/** "Meu agendamento": o cliente vê o horário pelo link que recebeu. */
export const GET = apiRoute(async (_req, { params }) => {
  const { token } = await params;
  await limitByIp("public-appt", 120, 15 * 60_000);
  const a = await load(token);
  const local = toLocal(a.startAt, a.company.timezone);
  return json({
    company: { name: a.company.displayName, slug: a.company.slug, phone: a.company.phone, color: a.company.primaryColor, logo: a.company.logo, address: [a.company.address, a.company.addressNumber, a.company.city].filter(Boolean).join(", ") || null, cancelHours: a.company.bookingCancelHours },
    client: a.client.name.split(" ")[0],
    service: a.service.name,
    durationMin: a.service.durationMin,
    provider: a.provider.user.name.split(" ")[0],
    date: local.date,
    startMin: local.minutes,
    priceCents: a.priceCents,
    status: a.status,
    canCancel: canCancel(a),
    canReview: a.status === "DONE" && !a.review,
    review: a.review,
  });
});

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("review"), rating: z.number().int().min(1).max(5), comment: z.string().trim().max(400).optional() }),
]);

export const POST = apiRoute(async (req, { params }) => {
  const { token } = await params;
  await limitByIp("public-appt-cancel", 20, 60 * 60_000);
  const body = await readBody(req, schema);
  const a = await load(token);
  if (body.action === "review") {
    if (a.status !== "DONE") throw new ApiError(422, "Você avalia depois do atendimento");
    if (a.review) throw new ApiError(409, "Você já avaliou esse atendimento. Obrigado!");
    const parts = a.client.name.trim().split(/\s+/);
    const author = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
    await db.review.create({ data: { companyId: a.companyId, appointmentId: a.id, rating: body.rating, comment: body.comment || null, author } });
    return json({ ok: true });
  }
  if (a.payments.length) throw new ApiError(422, "Esse horário já tem pagamento. Fale com o estabelecimento para cancelar.");
  if (!canCancel(a)) throw new ApiError(422, `Cancelamento online só até ${a.company.bookingCancelHours}h antes. Fale com o estabelecimento.`);
  await db.appointment.update({ where: { id: a.id }, data: { status: "CANCELED", notes: [a.notes, "Cancelado pelo cliente (online)"].filter(Boolean).join(" · ") } });
  return json({ ok: true });
});
