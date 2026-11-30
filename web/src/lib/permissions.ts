export type Role = "OWNER" | "RECEPTION" | "PROFESSIONAL";

export const ROLES: { id: Role; label: string }[] = [
  { id: "OWNER", label: "Dono" },
  { id: "RECEPTION", label: "Secretária / Recepção" },
  { id: "PROFESSIONAL", label: "Profissional" },
];

export const PERMISSIONS = [
  { id: "agenda", label: "Agenda" },
  { id: "clientes", label: "Clientes (CRM)" },
  { id: "financeiro", label: "Financeiro" },
  { id: "dashboard", label: "Dashboard" },
  { id: "relatorios", label: "Relatórios" },
  { id: "equipe", label: "Equipe e acessos" },
  { id: "empresa", label: "Dados da empresa" },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["id"];

export const DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  OWNER: PERMISSIONS.map((p) => p.id),
  RECEPTION: ["agenda", "clientes"],
  PROFESSIONAL: ["agenda"],
};

export function roleLabel(role: string) {
  return ROLES.find((r) => r.id === role)?.label ?? role;
}

export function parsePermissions(value: string): Permission[] {
  const valid = new Set<string>(PERMISSIONS.map((p) => p.id));
  return value.split(",").filter((p): p is Permission => valid.has(p));
}

export function hasPermission(
  membership: { role: string; permissions: string },
  permission: Permission,
) {
  return membership.role === "OWNER" || parsePermissions(membership.permissions).includes(permission);
}
