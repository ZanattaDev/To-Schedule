import "server-only";
import { notFound } from "next/navigation";
import { ApiError, requireApiSession } from "./api";
import { logAuthEvent } from "./audit";
import { db } from "./db";
import { getSessionUserId } from "./session";

// Em produção o admin PRECISA de 2FA. No Mac dá para desligar com ADMIN_REQUIRE_2FA=false no .env.
const require2fa = () => process.env.ADMIN_REQUIRE_2FA !== "false";

export type StaffRole = "ADMIN" | "MODERATOR";

async function loadAdmin(userId: string | null) {
  if (!userId) return null;
  const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, isSuperAdmin: true, isModerator: true, totpEnabled: true, disabledAt: true } });
  if (!u || u.disabledAt || !(u.isSuperAdmin || u.isModerator)) return null;
  return { ...u, role: (u.isSuperAdmin ? "ADMIN" : "MODERATOR") as StaffRole };
}

/** Páginas /admin: quem não é admin recebe 404 (a área nem "existe" para os outros). */
export async function requireAdminPage() {
  const admin = await loadAdmin(await getSessionUserId());
  if (!admin) notFound();
  return { admin, needs2fa: require2fa() && !admin.totpEnabled };
}

/**
 * Rotas /api/admin: 404 para quem não é da equipe; 403 se faltar o 2FA.
 * `role: "ADMIN"` restringe a ação a admins (moderador recebe 403).
 */
export async function requireApiAdmin(opts: { role?: StaffRole } = {}) {
  const session = await requireApiSession();
  const admin = await loadAdmin(session.userId);
  if (!admin) throw new ApiError(404, "Não encontrado");
  if (require2fa() && !admin.totpEnabled) throw new ApiError(403, "Ligue a verificação em duas etapas para usar o painel admin");
  if (opts.role === "ADMIN" && admin.role !== "ADMIN") throw new ApiError(403, "Só um admin pode fazer isso (você é moderador)");
  return admin;
}

/** O que cada papel pode fazer (a tela usa para esconder botões; a API confere de novo). */
export const MODERATOR_COMPANY_ACTIONS = ["extend"] as const;
export const MODERATOR_USER_ACTIONS = ["unlock", "logout_all"] as const;

/** Toda ação do admin fica registrada (quem, o quê, em quem). */
export const logAdmin = (adminId: string, action: string, detail: string) => logAuthEvent(`admin:${action}`, adminId, detail.slice(0, 300));
