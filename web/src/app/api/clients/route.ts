import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { agendaScope } from "@/lib/agenda";
import { db } from "@/lib/db";
import { onlyDigits } from "@/lib/documents";
import { assertCrm, phoneTaken } from "@/lib/crm";
import { clientSchema } from "@/lib/client-schema";

/** Busca rápida de clientes por nome ou telefone (autocompletar do agendamento). */
export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  agendaScope(membership);
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  const digits = onlyDigits(q);
  const clients = await db.client.findMany({
    where: {
      companyId: company.id,
      erasedAt: null,
      ...(q ? { OR: [{ name: { contains: q } }, ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : [])] } : {}),
    },
    select: { id: true, name: true, phone: true, _count: { select: { appointments: true } } },
    orderBy: { name: "asc" },
    take: 8,
  });
  return json({ clients: clients.map(({ _count, ...c }) => ({ ...c, visits: _count.appointments })) });
});

/** Cadastro pela tela de clientes (CRM). Na agenda o cliente novo é criado junto do agendamento. */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertCrm(membership);
  const data = await readBody(req, clientSchema);
  const dup = await phoneTaken(company.id, data.phone);
  if (dup) throw new ApiError(409, `Já existe um cliente com esse telefone: ${dup.name}`, { fields: { phone: "Telefone já cadastrado" }, existingId: dup.id });
  const client = await db.client.create({ data: { ...data, companyId: company.id } });
  return json({ ok: true, client: { id: client.id, name: client.name, phone: client.phone } }, 201);
});
