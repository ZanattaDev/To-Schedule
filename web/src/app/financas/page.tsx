import { requireUser } from "@/lib/auth";
import { spaceInfo } from "@/lib/personal-space";
import { PersonalClient } from "../painel/financas/personal-client";

export const metadata = { title: "Minhas finanças — To Schedule" };

export default async function StandaloneFinancePage() {
  const user = await requireUser();
  const space = await spaceInfo(user.id);
  return (
    <PersonalClient
      firstName={user.name.split(" ")[0]}
      hasCompany={user.memberships.some((m) => m.status === "ACTIVE")}
      sharedWith={space.members.filter((m) => !m.me).map((m) => m.name.split(" ")[0])}
    />
  );
}
