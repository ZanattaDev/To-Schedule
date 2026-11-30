import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getSegment } from "@/lib/segments";
import { AuthShell } from "@/components/auth-shell";
import { LogoutButton } from "@/components/logout-button";

export default async function OnboardingPage() {
  const user = await requireUser();
  if (user.memberships.some((m) => m.status === "ACTIVE")) redirect("/painel");
  const pending = user.memberships.filter((m) => m.status === "PENDING");
  const rejected = user.memberships.filter((m) => m.status === "REJECTED");

  return (
    <AuthShell title={`Olá, ${user.name.split(" ")[0]}!`} subtitle="Como você vai usar o To Schedule?" wide>
      {pending.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Aguardando aprovação</p>
          {pending.map((m) => (
            <p key={m.id}>
              Seu pedido para entrar em <strong>{m.company.displayName}</strong> foi enviado. Assim que o
              responsável aprovar, você terá acesso ao painel.
            </p>
          ))}
        </div>
      )}
      {rejected.length > 0 && pending.length === 0 && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Seu pedido para {rejected.map((m) => m.company.displayName).join(", ")} foi recusado. Fale com o
          responsável ou tente outro código.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/onboarding/empresa"
          className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-transparent hover:shadow-[0_24px_50px_-24px_#0e9f8e]"
        >
          <span className="absolute top-4 right-4 rounded-full bg-gradient-to-r from-[#0e9f8e] to-[#34c3ae] px-2.5 py-1 text-[10px] font-bold text-white">30 DIAS DE PRO</span>
          <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-[#0e9f8e] to-[#34c3ae] text-2xl shadow-[0_12px_24px_-12px_#0e9f8e] transition group-hover:scale-110">🏪</span>
          <h2 className="mt-4 text-lg font-bold tracking-tight text-zinc-900">Cadastrar minha empresa</h2>
          <p className="mt-1 text-sm text-zinc-500">Sou dono(a) de uma barbearia, salão ou clínica e quero organizar o meu negócio.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#0e9f8e]">Começar <span className="transition group-hover:translate-x-1">→</span></span>
        </Link>
        <Link
          href="/onboarding/entrar"
          className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-transparent hover:shadow-[0_24px_50px_-24px_#0fa39a]"
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-[#0fa39a] to-[#5fd3c9] text-2xl shadow-[0_12px_24px_-12px_#0fa39a] transition group-hover:scale-110">🤝</span>
          <h2 className="mt-4 text-lg font-bold tracking-tight text-zinc-900">Entrar em uma empresa</h2>
          <p className="mt-1 text-sm text-zinc-500">Trabalho num espaço que já usa o To Schedule e tenho o código de convite.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#0fa39a]">Tenho o código <span className="transition group-hover:translate-x-1">→</span></span>
        </Link>
      </div>

      <Link
        href="/financas"
        className="group mt-4 flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-5 transition duration-300 hover:-translate-y-0.5 hover:border-transparent hover:shadow-[0_24px_50px_-24px_#ff9f7f]"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#ff9f7f] to-[#ffc3a8] text-2xl shadow-[0_12px_24px_-12px_#ff9f7f] transition group-hover:scale-110">🐷</span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold tracking-tight text-zinc-900">Só quero controlar minhas finanças</span>
          <span className="block text-sm text-zinc-500">Sem negócio: anote o que ganha e o que gasta, com metas e limites. Grátis, e dá para dividir com mais 1 pessoa.</span>
        </span>
        <span className="text-sm font-semibold text-[#e0764f] transition group-hover:translate-x-1">→</span>
      </Link>

      {pending.length > 0 && (
        <p className="mt-4 text-xs text-zinc-500">
          Segmento: {pending.map((m) => getSegment(m.company.segment).label).join(", ")}
        </p>
      )}

      <div className="mt-8 text-center">
            <LogoutButton />
          </div>
    </AuthShell>
  );
}
