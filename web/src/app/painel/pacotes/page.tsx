import { notFound } from "next/navigation";
import { requireMembership } from "@/lib/auth";
import { canCharge } from "@/lib/finance";
import { hasModule } from "@/lib/modules";
import { PackagesClient } from "./packages-client";

export default async function PackagesPage() {
  const { membership, company } = await requireMembership();
  if (!hasModule(company, "pacotes") || !canCharge(membership)) notFound();
  return <PackagesClient />;
}
