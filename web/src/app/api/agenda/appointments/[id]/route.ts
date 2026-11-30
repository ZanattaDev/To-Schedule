import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { agendaScope, assertCanTouchProvider, assertSlotAvailable, FREEING, getProvider, STATUSES } from "@/lib/agenda";
import { db } from "@/lib/db";
import { isDateStr, toLocal, zonedToUtc } from "@/lib/time";

const schema = z.object({
  status: z.enum(STATUSES).optional(),
  notes: z.string().trim().max(500).optional(),
  // remarcar
  date: z.string().refine(isDateStr, "Data inválida").optional(),
  startMin: z.number().int().min(0).max(24 * 60 - 5).optional(),
  providerId: z.string().max(40).optional(),
  outsideHours: z.boolean().optional(),
});

export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  const { all } = agendaScope(membership);
  const body = await readBody(req, schema);

  const appt = await db.appointment.findFirst({ where: { id, companyId: company.id }, include: { service: true } });
  if (!appt) throw new ApiError(404, "Agendamento não encontrado");
  assertCanTouchProvider(membership, appt.providerId);

  const data: { status?: string; notes?: string | null; startAt?: Date; endAt?: Date; providerId?: string; coverKind?: null; coverId?: null; discountCents?: number } = {};
  if (body.status) data.status = body.status;
  // saiu de "concluído": devolve o uso da assinatura / a sessão do pacote
  if (appt.coverKind && body.status && body.status !== "DONE") Object.assign(data, { coverKind: null, coverId: null, discountCents: 0 });
  if (body.notes !== undefined) data.notes = body.notes || null;

  const reschedule = body.date !== undefined || body.startMin !== undefined || body.providerId !== undefined;
  if (reschedule) {
    const tz = company.timezone;
    const current = toLocal(appt.startAt, tz);
    const date = body.date ?? current.date;
    const startMin = body.startMin ?? current.minutes;
    const providerId = body.providerId ?? appt.providerId;
    const duration = Math.round((appt.endAt.getTime() - appt.startAt.getTime()) / 60_000);
    assertCanTouchProvider(membership, providerId);
    if (providerId !== appt.providerId) {
      await getProvider(company.id, providerId);
      const does = await db.serviceProvider.findUnique({ where: { serviceId_membershipId: { serviceId: appt.serviceId, membershipId: providerId } } });
      if (!does) throw new ApiError(422, "Esse profissional não faz esse serviço");
    }
    await assertSlotAvailable({ providerId, date, startMin, duration, tz, outsideHours: Boolean(body.outsideHours && all), ignoreAppointmentId: appt.id });
    data.startAt = zonedToUtc(date, startMin, tz);
    data.endAt = new Date(data.startAt.getTime() + duration * 60_000);
    data.providerId = providerId;
    // remarcado volta a "agendado" se estava cancelado
    if (!body.status && FREEING.includes(appt.status as never)) data.status = "SCHEDULED";
  }

  // Reabrir um cancelado ocupa o horário de novo: confere conflito.
  if (!reschedule && data.status && FREEING.includes(appt.status as never) && !FREEING.includes(data.status as never)) {
    const clash = await db.appointment.count({
      where: { providerId: appt.providerId, id: { not: appt.id }, status: { notIn: FREEING }, startAt: { lt: appt.endAt }, endAt: { gt: appt.startAt } },
    });
    if (clash) throw new ApiError(409, "Esse horário já foi ocupado por outro cliente");
  }

  await db.appointment.update({ where: { id: appt.id }, data });
  return json({ ok: true });
});
