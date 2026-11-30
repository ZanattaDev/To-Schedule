import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/session";
import { Landing } from "@/components/landing/landing";

export const metadata: Metadata = {
  title: "To Schedule — agenda e gestão para barbearias, salões e clínicas",
  description: "Agenda, clientes, caixa, comissões e relatórios num lugar só. 30 dias de Pro grátis.",
};

export default async function Home() {
  if (await getSessionUserId()) redirect("/painel");
  return <Landing />;
}
