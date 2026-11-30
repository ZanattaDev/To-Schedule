import { z } from "zod";
import { apiRoute, ApiError, json, readBody } from "@/lib/api";
import { logAdmin, MODERATOR_COMPANY_ACTIONS, requireApiAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { isDateStr } from "@/lib/time";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("vip") }),
  z.object({ action: z.literal("unvip") }),
  z.object({ action: z.literal("pro_until"), until: z.string().refine(isDateStr, "Data inválida") }),
  z.object({ action: z.literal("pro_forever") }),
  z.object({ action: z.literal("extend"), days: z.number().int().min(1).max(365) }),
  z.object({ action: z.literal("free") }),
  z.object({ action: z.literal("suspend"), reason: z.string().trim().min(3, "Diga o motivo").max(200) }),
  z.object({ action: z.literal("unsuspend") }),
]);

const LABEL: Record<string, string> = {
  vip: "virou VIP", unvip: "deixou de ser VIP", pro_until: "Pro até", pro_forever: "Pro sem prazo", extend: "Pro estendido",
  free: "voltou para Grátis", suspend: "suspensa", unsuspend: "reativada",
};

export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const admin = await requireApiAdmin();
  const body = await readBody(req, schema);
  if (admin.role !== "ADMIN" && !(MODERATOR_COMPANY_ACTIONS as readonly string[]).includes(body.action)) {
    throw new ApiError(403, "Só um admin pode fazer isso (moderador pode estender o teste)");
  }
  const c = await db.company.findUnique({ where: { id } });
  if (!c) throw new ApiError(404, "Empresa não encontrada");
  const now = new Date();

  let data: Parameters<typeof db.company.update>[0]["data"];
  let extra = "";
  switch (body.action) {
    case "vip":
      data = { vip: true };
      break;
    case "unvip":
      data = { vip: false };
      break;
    case "pro_until": {
      const until = new Date(`${body.until}T23:59:59-03:00`);
      if (until <= now) throw new ApiError(422, "Escolha uma data no futuro");
      data = { plan: "PRO", planSince: c.planSince ?? now, planUntil: until };
      extra = body.until;
      break;
    }
    case "pro_forever":
      data = { plan: "PRO", planSince: c.planSince ?? now, planUntil: null };
      break;
    case "extend": {
      // soma a partir do fim atual (ou de hoje, se já venceu)
      const base = c.planUntil && c.planUntil > now ? c.planUntil : now;
      data = { plan: "PRO", planSince: c.planSince ?? now, planUntil: new Date(base.getTime() + body.days * 86_400_000) };
      extra = `+${body.days}d`;
      break;
    }
    case "free":
      data = { plan: "FREE", planUntil: null, vip: false };
      break;
    case "suspend":
      data = { suspendedAt: now, suspendReason: body.reason };
      extra = body.reason;
      break;
    case "unsuspend":
      data = { suspendedAt: null, suspendReason: null };
      break;
  }
  await db.company.update({ where: { id }, data });
  await logAdmin(admin.id, `company_${body.action}`, `${c.displayName} (${c.id}) ${extra}`.trim());
  return json({ ok: true, message: `${c.displayName}: ${LABEL[body.action]}${extra && body.action !== "suspend" ? ` ${extra}` : ""}` });
});
