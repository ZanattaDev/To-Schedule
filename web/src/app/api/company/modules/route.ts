import { z } from "zod";
import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { db } from "@/lib/db";
import { MODULES } from "@/lib/modules";
import { hasPermission } from "@/lib/permissions";

const schema = z.object({ modules: z.array(z.enum(MODULES.map((m) => m.id) as [string, ...string[]])).max(10) });

/** Liga/desliga módulos extras (assinaturas, pacotes). Só quem cuida dos dados da empresa. */
export const PUT = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  if (!hasPermission(membership, "empresa")) throw new ApiError(403, "Sem acesso aos dados da empresa");
  const { modules } = await readBody(req, schema);
  await db.company.update({ where: { id: company.id }, data: { modules: [...new Set(modules)].join(",") } });
  return json({ ok: true });
});
