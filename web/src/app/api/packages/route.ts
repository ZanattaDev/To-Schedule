import { apiRoute, ApiError, json, readBody, requireApiMembership } from "@/lib/api";
import { addMonths, assertModule, packageUses } from "@/lib/covers";
import { sellPackageSchema } from "@/lib/covers-schema";
import { db } from "@/lib/db";
import { feeFor, openCashSession } from "@/lib/finance";
import { todayIn } from "@/lib/time";

/** Pacotes vendidos, com sessões usadas. */
export const GET = apiRoute(async () => {
  const { membership, company } = await requireApiMembership();
  assertModule(membership, company, "pacotes");
  const today = todayIn(company.timezone);
  const [pkgs, services] = await Promise.all([
    db.clientPackage.findMany({
      where: { companyId: company.id },
      include: { client: { select: { id: true, name: true, phone: true } }, service: { select: { id: true, name: true, color: true } } },
      orderBy: { soldAt: "desc" },
      take: 500,
    }),
    db.service.findMany({ where: { companyId: company.id, active: true }, select: { id: true, name: true, color: true, priceCents: true }, orderBy: { name: "asc" } }),
  ]);
  const uses = await packageUses(pkgs.map((p) => p.id));
  const rows = pkgs.map((p) => {
    const used = uses.get(p.id) ?? 0;
    const status = p.canceledAt ? "CANCELED" : used >= p.sessions ? "FINISHED" : p.expiresOn && p.expiresOn < today ? "EXPIRED" : "ACTIVE";
    return { id: p.id, client: p.client, service: p.service, sessions: p.sessions, used, priceCents: p.priceCents, soldAt: p.soldAt, expiresOn: p.expiresOn, status };
  });
  const active = rows.filter((r) => r.status === "ACTIVE");
  return json({
    today,
    services,
    packages: rows,
    stats: {
      active: active.length,
      sessionsLeft: active.reduce((t, r) => t + r.sessions - r.used, 0),
      // valor ainda "devido" em sessões já pagas
      prepaidLeftCents: active.reduce((t, r) => t + Math.round((r.priceCents * (r.sessions - r.used)) / r.sessions), 0),
    },
  });
});

/** Vende um pacote e registra o pagamento. */
export const POST = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertModule(membership, company, "pacotes");
  const body = await readBody(req, sellPackageSchema);
  const [client, service] = await Promise.all([
    db.client.findFirst({ where: { id: body.clientId, companyId: company.id, erasedAt: null }, select: { id: true, name: true } }),
    db.service.findFirst({ where: { id: body.serviceId, companyId: company.id }, select: { id: true, name: true } }),
  ]);
  if (!client) throw new ApiError(404, "Cliente não encontrado");
  if (!service) throw new ApiError(404, "Serviço não encontrado");
  const today = todayIn(company.timezone);
  const session = await openCashSession(company.id);
  const pkg = await db.$transaction(async (tx) => {
    const p = await tx.clientPackage.create({
      data: {
        companyId: company.id,
        clientId: client.id,
        serviceId: service.id,
        sessions: body.sessions,
        priceCents: body.priceCents,
        expiresOn: body.validityMonths ? addMonths(today, body.validityMonths) : null,
      },
    });
    await tx.payment.create({
      data: {
        companyId: company.id,
        kind: "PACKAGE",
        description: `Pacote ${body.sessions}x ${service.name} · ${client.name}`,
        method: body.method,
        amountCents: body.priceCents,
        feeCents: feeFor(body.method, body.priceCents, company),
        receivedById: membership.id,
        cashSessionId: session?.id ?? null,
      },
    });
    return p;
  });
  return json({ id: pkg.id }, 201);
});
