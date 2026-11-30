import { requireUser } from "@/lib/auth";
import { spaceInfo } from "@/lib/personal-space";
import { PersonalClient } from "./personal-client";

export default async function PersonalFinancePage() {
  const user = await requireUser();
  const space = await spaceInfo(user.id);
  return <PersonalClient firstName={user.name.split(" ")[0]} hasCompany sharedWith={space.members.filter((m) => !m.me).map((m) => m.name.split(" ")[0])} />;
}
