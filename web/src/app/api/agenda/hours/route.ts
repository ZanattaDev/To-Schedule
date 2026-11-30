import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { canManageHours } from "@/lib/agenda";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";

/** Equipe com expediente, cor e serviços de cada um. */
export const GET = apiRoute(async () => {
  const { membership, company } = await requireApiMembership();
  const seeAll = hasPermission(membership, "equipe");
  const members = await db.membership.findMany({
    where: { companyId: company.id, status: "ACTIVE", ...(seeAll ? {} : { id: membership.id }) },
    include: { user: { select: { name: true } }, workingHours: { orderBy: [{ weekday: "asc" }, { startMin: "asc" }] } },
    orderBy: { createdAt: "asc" },
  });
  return json({
    meId: membership.id,
    members: members.map((m) => ({
      id: m.id,
      name: m.user.name,
      role: m.role,
      isProvider: m.isProvider,
      color: m.color,
      hours: m.workingHours.map((h) => ({ weekday: h.weekday, startMin: h.startMin, endMin: h.endMin })),
    })),
  });
});

const interval = z
  .object({ weekday: z.number().int().min(0).max(6), startMin: z.number().int().min(0).max(1440), endMin: z.number().int().min(0).max(1440) })
  .refine((h) => h.endMin > h.startMin, "O fim precisa ser depois do início");

const schema = z.object({
  membershipId: z.string().max(40),
  isProvider: z.boolean(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  hours: z.array(interval).max(50),
});

export const PUT = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  const body = await readBody(req, schema);
  if (!canManageHours(membership, body.membershipId)) throw new ApiError(403, "Sem permissão para mudar esse horário");
  const target = await db.membership.findFirst({ where: { id: body.membershipId, companyId: company.id, status: "ACTIVE" } });
  if (!target) throw new ApiError(404, "Pessoa não encontrada");

  // Intervalos do mesmo dia não podem se sobrepor.
  for (let d = 0; d < 7; d++) {
    const day = body.hours.filter((h) => h.weekday === d).sort((a, b) => a.startMin - b.startMin);
    for (let i = 1; i < day.length; i++) {
      if (day[i].startMin < day[i - 1].endMin) throw new ApiError(422, "Há horários sobrepostos no mesmo dia");
    }
  }

  await db.$transaction([
    db.membership.update({ where: { id: target.id }, data: { isProvider: body.isProvider, color: body.color } }),
    db.workingHours.deleteMany({ where: { membershipId: target.id } }),
    db.workingHours.createMany({ data: body.hours.map((h) => ({ ...h, membershipId: target.id })) }),
  ]);
  return json({ ok: true });
});
