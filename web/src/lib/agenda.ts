import "server-only";
import { db } from "./db";
import { ApiError } from "./api";
import { hasPermission } from "./permissions";
import { addDays, toLocal, weekdayOf, zonedToUtc, type DateStr } from "./time";

export const STATUSES = ["SCHEDULED", "CONFIRMED", "DONE", "NO_SHOW", "CANCELED"] as const;
export type Status = (typeof STATUSES)[number];
/** Estes status liberam o horário. */
export const FREEING: Status[] = ["CANCELED"];

export const SLOT_STEP = 15;
export const MAX_DURATION = 8 * 60;

type Member = { id: string; role: string; permissions: string; companyId: string };

/** Profissional vê e mexe só na própria agenda; dono e recepção, na de todos. */
export function agendaScope(m: Member) {
  if (!hasPermission(m, "agenda")) throw new ApiError(403, "Sem acesso à agenda");
  return { all: m.role !== "PROFESSIONAL" };
}

export function assertCanTouchProvider(m: Member, providerId: string) {
  if (!agendaScope(m).all && providerId !== m.id) {
    throw new ApiError(403, "Você só pode mexer na sua própria agenda");
  }
}

export const canManageServices = (m: Member) => hasPermission(m, "empresa");
export const canManageHours = (m: Member, targetId: string) => targetId === m.id || hasPermission(m, "equipe");

export async function getProvider(companyId: string, providerId: string) {
  const p = await db.membership.findFirst({
    where: { id: providerId, companyId, status: "ACTIVE", isProvider: true },
    include: { user: { select: { name: true } } },
  });
  if (!p) throw new ApiError(404, "Profissional não encontrado");
  return p;
}

type Interval = [number, number];

/** Intervalos de trabalho (minutos locais) do profissional na data. */
export async function workingIntervals(providerId: string, date: DateStr): Promise<Interval[]> {
  const rows = await db.workingHours.findMany({
    where: { membershipId: providerId, weekday: weekdayOf(date) },
    orderBy: { startMin: "asc" },
  });
  return rows.map((r) => [r.startMin, r.endMin]);
}

/** Ocupações (agendamentos e bloqueios) do profissional na data, em minutos locais. */
export async function busyIntervals(providerId: string, date: DateStr, tz: string, ignoreAppointmentId?: string) {
  const from = zonedToUtc(date, 0, tz);
  const to = zonedToUtc(addDays(date, 1), 0, tz);
  const [appts, blocks] = await Promise.all([
    db.appointment.findMany({
      where: {
        providerId,
        status: { notIn: FREEING },
        startAt: { lt: to },
        endAt: { gt: from },
        ...(ignoreAppointmentId ? { id: { not: ignoreAppointmentId } } : {}),
      },
      select: { startAt: true, endAt: true },
    }),
    db.timeBlock.findMany({
      where: { membershipId: providerId, startAt: { lt: to }, endAt: { gt: from } },
      select: { startAt: true, endAt: true },
    }),
  ]);
  const toMin = (d: Date, edge: "start" | "end") => {
    if (d <= from) return 0;
    if (d >= to) return 24 * 60;
    return toLocal(d, tz).minutes || (edge === "end" ? 24 * 60 : 0);
  };
  return [...appts, ...blocks].map((x): Interval => [toMin(x.startAt, "start"), toMin(x.endAt, "end")]);
}

const overlaps = (a: Interval, b: Interval) => a[0] < b[1] && b[0] < a[1];

/** Bloqueios do profissional que encostam no período. */
export const blocksOver = (providerId: string, startAt: Date, endAt: Date) => ({ membershipId: providerId, startAt: { lt: endAt }, endAt: { gt: startAt } });

/**
 * Rechecagem dentro da transação (com a contagem de `blocksOver`): se alguém bloqueou
 * o horário enquanto o pedido era processado, não marca.
 */
export function assertNotBlocked(count: number) {
  if (count > 0) throw new ApiError(409, "Esse horário está bloqueado. Escolha outro.", { conflict: true });
}

/** Horários livres de `duration` minutos, de 15 em 15. */
export async function freeSlots(providerId: string, date: DateStr, duration: number, tz: string, ignoreId?: string) {
  const [work, busy] = await Promise.all([workingIntervals(providerId, date), busyIntervals(providerId, date, tz, ignoreId)]);
  const now = toLocal(new Date(), tz);
  const minStart = date < now.date ? Infinity : date === now.date ? now.minutes : -1;
  const slots: number[] = [];
  for (const [ws, we] of work) {
    const first = Math.ceil(ws / SLOT_STEP) * SLOT_STEP;
    for (let s = first; s + duration <= we; s += SLOT_STEP) {
      if (s < minStart) continue;
      if (busy.some((b) => overlaps([s, s + duration], b))) continue;
      slots.push(s);
    }
  }
  return slots;
}

/**
 * Confere se dá para marcar. `outsideHours` deixa o dono/recepção fazer "encaixe"
 * fora do expediente, mas nunca em cima de outro horário ocupado.
 */
export async function assertSlotAvailable(opts: {
  providerId: string;
  date: DateStr;
  startMin: number;
  duration: number;
  tz: string;
  outsideHours: boolean;
  ignoreAppointmentId?: string;
}) {
  const range: Interval = [opts.startMin, opts.startMin + opts.duration];
  if (range[1] > 24 * 60) throw new ApiError(422, "O atendimento passaria da meia-noite");
  const busy = await busyIntervals(opts.providerId, opts.date, opts.tz, opts.ignoreAppointmentId);
  if (busy.some((b) => overlaps(range, b))) {
    throw new ApiError(409, "Esse horário já está ocupado. Escolha outro.", { conflict: true });
  }
  if (!opts.outsideHours) {
    const work = await workingIntervals(opts.providerId, opts.date);
    if (!work.some(([s, e]) => range[0] >= s && range[1] <= e)) {
      throw new ApiError(422, "Fora do expediente desse profissional", { outsideHours: true });
    }
  }
}
