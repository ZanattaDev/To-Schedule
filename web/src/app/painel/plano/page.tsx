import { PageHeader } from "@/components/panel/kit";
import { Check, Crown, Minus, Sparkles } from "lucide-react";
import { requireMembership } from "@/lib/auth";
import { db } from "@/lib/db";
import { daysLeft, isPro } from "@/lib/plan";
import { FadeIn } from "../home-bits";

const FEATURES: { label: string; free: boolean; pro: boolean }[] = [
  { label: "Agenda, serviços e horários da equipe", free: true, pro: true },
  { label: "Clientes (CRM) e WhatsApp pronto", free: true, pro: true },
  { label: "Caixa, comissões e financeiro da empresa", free: true, pro: true },
  { label: "Relatórios e exportação", free: true, pro: true },
  { label: "Minhas finanças (controle pessoal) para cada pessoa", free: true, pro: true },
  { label: "Agendamento online: o cliente marca sozinho pelo link", free: false, pro: true },
  { label: "Assinaturas (clube) e pacotes de sessões", free: false, pro: true },
];

export default async function PlanPage() {
  const { company } = await requireMembership("empresa");
  const pro = isPro(company);
  const left = daysLeft(company);
  const trial = pro && left !== null;
  const team = await db.membership.count({ where: { companyId: company.id, status: "ACTIVE" } });

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader icon={<Crown />} title="Plano" subtitle={`O que a ${company.displayName} tem hoje.`} />

      <FadeIn i={1}>
        <div className={`relative overflow-hidden rounded-3xl p-7 ${pro ? "bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2)] text-[var(--brand-ink)] shadow-xl" : "border border-zinc-200 bg-white"}`}>
          {pro && <Crown className="absolute -top-4 -right-4 size-36 opacity-15" />}
          <p className="text-sm font-semibold opacity-80">Plano atual</p>
          <p className="mt-1 flex items-center gap-2 text-3xl font-bold tracking-tight">{company.vip ? <>VIP 👑</> : pro ? <>Pro <Sparkles size={24} />{trial && <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-sm font-semibold">teste grátis</span>}</> : company.plan === "PRO" ? "Teste encerrado" : "Grátis"}</p>
          <p className="mt-2 max-w-lg text-sm opacity-90">
            {company.vip
              ? `Plano de cortesia, sem prazo. Agendamento online, assinaturas e pacotes liberados para as ${team} pessoas da equipe.`
              : trial
              ? `Faltam ${left} ${left === 1 ? "dia" : "dias"} do teste grátis (até ${company.planUntil!.toLocaleDateString("pt-BR")}). Durante o teste, agendamento online, assinaturas e pacotes estão liberados.`
              : pro
              ? `Ativo${company.planSince ? ` desde ${company.planSince.toLocaleDateString("pt-BR")}` : ""}. Agendamento online, assinaturas e pacotes liberados para as ${team} pessoas da equipe.`
              : "Tudo para tocar o negócio. No Pro, seus clientes marcam sozinhos pelo link e você vende assinaturas e pacotes."}
          </p>
        </div>
      </FadeIn>

      <FadeIn i={2}>
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <div className="grid grid-cols-[1fr_90px_90px] border-b border-zinc-100 bg-zinc-50 px-5 py-3 text-xs font-bold tracking-wide text-zinc-500 uppercase">
            <span>Recurso</span><span className="text-center">Grátis</span><span className="text-center text-[var(--brand)]">Pro</span>
          </div>
          {FEATURES.map((f) => (
            <div key={f.label} className={`grid grid-cols-[1fr_90px_90px] items-center px-5 py-3.5 text-sm ${f.free ? "" : "bg-[var(--brand)]/5 font-semibold"}`}>
              <span className="text-zinc-800">{f.label}</span>
              <span className="flex justify-center">{f.free ? <Check size={18} className="text-emerald-500" /> : <Minus size={18} className="text-zinc-300" />}</span>
              <span className="flex justify-center"><Check size={18} className="text-[var(--brand)]" strokeWidth={3} /></span>
            </div>
          ))}
        </div>
      </FadeIn>

      {!pro && (
        <FadeIn i={3}>
          <p className="rounded-2xl bg-zinc-50 p-5 text-sm text-zinc-600">Para ativar o Pro, fale com a equipe To Schedule. A cobrança online entra numa próxima etapa.</p>
        </FadeIn>
      )}
    </div>
  );
}
