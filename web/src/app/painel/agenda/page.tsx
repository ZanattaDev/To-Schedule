import { requireMembership } from "@/lib/auth";
import { db } from "@/lib/db";
import { todayIn } from "@/lib/time";
import { AgendaClient } from "./agenda-client";

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ cliente?: string; bloquear?: string }> }) {
  const { company } = await requireMembership("agenda");
  const { cliente, bloquear } = await searchParams;
  // Vindo da ficha do cliente: abre o agendamento já com ele escolhido
  const preset = cliente
    ? await db.client.findFirst({ where: { id: cliente.slice(0, 40), companyId: company.id, erasedAt: null }, select: { id: true, name: true, phone: true } })
    : null;
  return <AgendaClient initialDate={todayIn(company.timezone)} presetClient={preset} startBlocking={bloquear === "1"} />;
}
