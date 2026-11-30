import { z } from "zod";
import { apiRoute, ApiError, json, readBody } from "@/lib/api";
import { logAdmin, MODERATOR_USER_ACTIONS, requireApiAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

const schema = z.object({ action: z.enum(["vip", "unvip", "unlock", "logout_all", "disable", "enable", "seats_plus", "seats_minus"]) });
const LABEL = { vip: "agora é VIP", unvip: "deixou de ser VIP", unlock: "desbloqueada", logout_all: "desconectada de todos os aparelhos", disable: "desativada", enable: "reativada", seats_plus: "ganhou +1 vaga na carteira", seats_minus: "perdeu 1 vaga na carteira" };

export const PATCH = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const admin = await requireApiAdmin();
  const { action } = await readBody(req, schema);
  if (admin.role !== "ADMIN" && !(MODERATOR_USER_ACTIONS as readonly string[]).includes(action)) {
    throw new ApiError(403, "Só um admin pode fazer isso (moderador pode desbloquear e desconectar)");
  }
  const u = await db.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, isSuperAdmin: true, isModerator: true } });
  if (!u) throw new ApiError(404, "Pessoa não encontrada");
  if ((action === "disable" || action === "logout_all") && (u.id === admin.id || u.isSuperAdmin || u.isModerator)) {
    throw new ApiError(422, "Não dá para fazer isso com uma conta de admin");
  }

  if (action === "vip" || action === "unvip") await db.user.update({ where: { id }, data: { vip: action === "vip" } });
  if (action === "unlock") await db.user.update({ where: { id }, data: { lockedUntil: null, failedLogins: 0 } });
  if (action === "logout_all") await db.session.deleteMany({ where: { userId: id } });
  if (action === "disable") await db.$transaction([db.user.update({ where: { id }, data: { disabledAt: new Date() } }), db.session.deleteMany({ where: { userId: id } })]);
  if (action === "enable") await db.user.update({ where: { id }, data: { disabledAt: null } });
  if (action === "seats_plus" || action === "seats_minus") {
    // vagas extras pagas na carteira de "Minhas finanças" (além das 2 grátis)
    const m = await db.personalSpaceMember.findUnique({ where: { userId: id }, include: { space: true } });
    if (!m) throw new ApiError(404, "Essa pessoa ainda não usou Minhas finanças");
    const next = Math.max(0, Math.min(20, m.space.extraSeats + (action === "seats_plus" ? 1 : -1)));
    await db.personalSpace.update({ where: { id: m.spaceId }, data: { extraSeats: next } });
  }

  await logAdmin(admin.id, `user_${action}`, `${u.name} <${u.email}>`);
  return json({ ok: true, message: `${u.name.split(" ")[0]}: ${LABEL[action]}` });
});
