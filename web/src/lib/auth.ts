import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "./db";
import { getActiveCompanyId, getSessionUserId } from "./session";
import { hasPermission, type Permission } from "./permissions";

export const getCurrentUser = cache(async () => {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return db.user.findUnique({
    where: { id: userId },
    include: { memberships: { include: { company: true }, orderBy: { createdAt: "asc" } } },
  });
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user || user.disabledAt) redirect("/login");
  return user;
}

/** Usuário logado + vínculo ativo com a empresa selecionada. */
export async function requireMembership(permission?: Permission) {
  const user = await requireUser();
  const active = user.memberships.filter((m) => m.status === "ACTIVE");
  if (active.length === 0) {
    // conta só de finanças pessoais: vai direto para lá
    const personal = await db.personalSpaceMember.findUnique({ where: { userId: user.id }, select: { id: true } });
    const pending = user.memberships.some((m) => m.status === "PENDING");
    redirect(personal && !pending ? "/financas" : "/onboarding");
  }
  const selectedId = await getActiveCompanyId();
  const membership = active.find((m) => m.companyId === selectedId) ?? active[0];
  if (membership.company.suspendedAt) redirect("/suspensa");
  if (permission && !hasPermission(membership, permission)) redirect("/painel");
  return { user, membership, company: membership.company };
}
