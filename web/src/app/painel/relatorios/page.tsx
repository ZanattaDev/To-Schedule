import { requireMembership } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getSegment } from "@/lib/segments";
import { ReportsClient } from "./reports-client";

export default async function ReportsPage() {
  const { membership, company } = await requireMembership("relatorios");
  return (
    <ReportsClient
      stationLabel={getSegment(company.segment).stationLabel}
      canExportFinance={hasPermission(membership, "financeiro")}
      canExportClients={hasPermission(membership, "clientes")}
    />
  );
}
