import { requireMembership } from "@/lib/auth";
import { ClientsClient } from "./clients-client";

export default async function ClientsPage() {
  const { company } = await requireMembership("clientes");
  return <ClientsClient companyName={company.displayName} />;
}
