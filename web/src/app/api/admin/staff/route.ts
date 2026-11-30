import { z } from "zod";
import { apiRoute, ApiError, json, limit, readBody } from "@/lib/api";
import { logAdmin, requireApiAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

/** Equipe do painel (admins e moderadores). */
export const GET = apiRoute(async () => {
  const me = await requireApiAdmin();
  const staff = await db.user.findMany({
    where: { OR: [{ isSuperAdmin: true }, { isModerator: true }] },
    select: { id: true, name: true, email: true, isSuperAdmin: true, totpEnabled: true, disabledAt: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return json({
    meId: me.id,
    canManage: me.role === "ADMIN",
    staff: staff.map((s) => ({ id: s.id, name: s.name, email: s.email, role: s.isSuperAdmin ? "ADMIN" : "MODERATOR", twoFactor: s.totpEnabled, disabled: Boolean(s.disabledAt), since: s.createdAt.toISOString() })),
  });
});

const schema = z.object({
  email: z.email("E-mail inválido").trim().toLowerCase().max(200),
  // NONE tira a pessoa da equipe
  role: z.enum(["ADMIN", "MODERATOR", "NONE"]),
  // confirmar com a própria senha: dar acesso de admin é a ação mais sensível do sistema
  password: z.string().min(1, "Confirme com a sua senha").max(200),
});

export const POST = apiRoute(async (req) => {
  const me = await requireApiAdmin({ role: "ADMIN" });
  await limit("admin-staff", me.id, 10, 15 * 60_000);
  const { email, role, password } = await readBody(req, schema);

  const self = await db.user.findUniqueOrThrow({ where: { id: me.id }, omit: { passwordHash: false } });
  if (!(await verifyPassword(password, self.passwordHash))) throw new ApiError(401, "Senha incorreta", { fields: { password: "Senha incorreta" } });

  const target = await db.user.findUnique({ where: { email }, select: { id: true, name: true, isSuperAdmin: true, disabledAt: true } });
  if (!target) throw new ApiError(404, "Não existe conta com esse e-mail. A pessoa precisa se cadastrar no site primeiro.", { fields: { email: "Conta não encontrada" } });
  if (target.disabledAt) throw new ApiError(422, "Essa conta está desativada");
  if (target.id === me.id && role !== "ADMIN") throw new ApiError(422, "Você não pode tirar o seu próprio acesso de admin");
  if (target.isSuperAdmin && role !== "ADMIN") {
    const admins = await db.user.count({ where: { isSuperAdmin: true, disabledAt: null } });
    if (admins <= 1) throw new ApiError(422, "Precisa sobrar pelo menos um admin");
  }

  await db.user.update({ where: { id: target.id }, data: { isSuperAdmin: role === "ADMIN", isModerator: role === "MODERATOR" } });
  // quem perde o acesso é desconectado, para valer na hora
  if (role === "NONE") await db.session.deleteMany({ where: { userId: target.id } });
  await logAdmin(me.id, `staff_${role.toLowerCase()}`, `${target.name} <${email}>`);
  const label = { ADMIN: "agora é admin", MODERATOR: "agora é moderador(a)", NONE: "saiu da equipe" }[role];
  return json({ ok: true, message: `${target.name.split(" ")[0]} ${label}` });
});
