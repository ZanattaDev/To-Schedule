import { requireMembership } from "@/lib/auth";
import { canCharge } from "@/lib/finance";
import { hasPermission } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { getSegment } from "@/lib/segments";
import { FinanceClient } from "./finance-client";

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { membership, company } = await requireMembership();
  const full = hasPermission(membership, "financeiro");
  const charge = canCharge(membership);
  // profissional sem financeiro só vê as próprias comissões
  if (!full && !charge && !membership.isProvider) redirect("/painel");
  const { aba } = await searchParams;
  return (
    <FinanceClient
      full={full}
      canCharge={charge}
      isProvider={membership.isProvider}
      stationLabel={getSegment(company.segment).stationLabel}
      initialTab={aba ?? (full ? "geral" : charge ? "caixa" : "comissoes")}
    />
  );
}
