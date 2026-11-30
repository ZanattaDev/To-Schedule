import { apiRoute, json } from "@/lib/api";
import { requireApiAdmin } from "@/lib/admin";

/** Quem está usando o painel e com qual papel (a tela esconde o que o moderador não pode). */
export const GET = apiRoute(async () => {
  const a = await requireApiAdmin();
  return json({ id: a.id, name: a.name, role: a.role });
});
