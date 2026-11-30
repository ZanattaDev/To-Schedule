import { notFound } from "next/navigation";
import { requireMembership } from "@/lib/auth";
import { canCharge } from "@/lib/finance";
import { hasModule } from "@/lib/modules";
import { SubscriptionsClient } from "./subscriptions-client";

export default async function SubscriptionsPage() {
  const { membership, company } = await requireMembership();
  if (!hasModule(company, "assinaturas") || !canCharge(membership)) notFound();
  return <SubscriptionsClient />;
}
