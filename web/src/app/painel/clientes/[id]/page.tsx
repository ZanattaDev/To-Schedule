import { requireMembership } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { ClientProfile } from "./profile-client";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { membership, company } = await requireMembership("clientes");
  return <ClientProfile id={id} companyName={company.displayName} canBook={hasPermission(membership, "agenda")} />;
}
