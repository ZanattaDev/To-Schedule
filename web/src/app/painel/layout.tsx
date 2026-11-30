import type { ReactNode } from "react";
import { requireMembership } from "@/lib/auth";
import { hasPermission, roleLabel } from "@/lib/permissions";
import { canCharge } from "@/lib/finance";
import { getSegment } from "@/lib/segments";
import { lighten, readableOn } from "@/lib/colors";
import { daysLeft, isPro } from "@/lib/plan";
import { hasModule } from "@/lib/modules";
import { LogoutButton } from "@/components/logout-button";
import { switchCompany } from "../actions/company";
import { PanelNav } from "./panel-nav";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { user, membership, company } = await requireMembership();
  const segment = getSegment(company.segment);
  const others = user.memberships.filter((m) => m.status === "ACTIVE" && m.companyId !== company.id);

  const planLabel = company.vip ? "Plano VIP" : isPro(company) ? (company.planUntil ? `Pro · teste ${daysLeft(company)}d` : "Plano Pro") : "Plano";
  const groups = [
    {
      title: "Dia a dia",
      items: [
        { href: "/painel", label: "Início", icon: "home", show: true },
        { href: "/painel/agenda", label: "Agenda", icon: "agenda", show: hasPermission(membership, "agenda") },
        { href: "/painel/clientes", label: "Clientes", icon: "clients", show: hasPermission(membership, "clientes") },
        { href: "/painel/assinaturas", label: "Assinaturas", icon: "subs", show: hasModule(company, "assinaturas") && canCharge(membership) },
        { href: "/painel/pacotes", label: "Pacotes", icon: "packages", show: hasModule(company, "pacotes") && canCharge(membership) },
        { href: "/painel/financeiro", label: "Financeiro", icon: "finance", show: hasPermission(membership, "financeiro") || canCharge(membership) || membership.isProvider },
        { href: "/painel/relatorios", label: "Relatórios", icon: "reports", show: hasPermission(membership, "relatorios") },
      ],
    },
    {
      title: "Configurar",
      items: [
        { href: "/painel/servicos", label: "Serviços", icon: "services", show: hasPermission(membership, "agenda") },
        { href: "/painel/agendamento-online", label: "Agendamento e página", icon: "online", show: hasPermission(membership, "empresa") },
        { href: "/painel/horarios", label: "Horários da equipe", icon: "hours", show: hasPermission(membership, "agenda") },
        { href: "/painel/equipe", label: "Equipe e acessos", icon: "team", show: hasPermission(membership, "equipe") },
        { href: "/painel/empresa", label: "Dados da empresa", icon: "company", show: hasPermission(membership, "empresa") },
      ],
    },
    {
      title: "Você",
      items: [
        { href: "/painel/financas", label: "Minhas finanças", icon: "wallet", show: true },
        { href: "/painel/plano", label: planLabel, icon: "plan", show: hasPermission(membership, "empresa") },
        { href: "/painel/seguranca", label: "Segurança", icon: "security", show: true },
      ],
    },
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => i.show).map((i) => ({ href: i.href, label: i.label, icon: i.icon })) }))
    .filter((g) => g.items.length > 0);

  const initials = user.name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

  const brand = (
    <div className="flex items-center gap-3">
      {company.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={company.logo} alt="" className="size-11 rounded-2xl bg-white object-contain shadow-sm ring-1 ring-black/5" />
      ) : (
        <span
          className="grid size-11 place-items-center rounded-2xl text-lg font-bold text-[var(--brand-ink)] shadow-[0_10px_22px_-12px_var(--brand)]"
          style={{ backgroundImage: "linear-gradient(135deg, var(--brand), var(--brand-2))" }}
        >
          {company.displayName[0]?.toUpperCase()}
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate font-semibold tracking-tight text-zinc-900">{company.displayName}</p>
        <p className="truncate text-xs text-zinc-500">
          {segment.emoji} {segment.label}
        </p>
      </div>
    </div>
  );

  return (
    <div
      className="panel-shell min-h-dvh"
      // A cor principal da empresa vira a cor de destaque de todo o painel
      style={{
        ["--brand" as string]: company.primaryColor,
        ["--brand-2" as string]: lighten(company.primaryColor, 0.35),
        ["--brand-ink" as string]: readableOn(company.primaryColor),
      }}
    >
      <div className="mx-auto flex max-w-[1600px] flex-col md:flex-row md:gap-2 md:p-3">
        <aside className="panel-side border-b border-zinc-200/70 p-4 md:sticky md:top-3 md:flex md:h-[calc(100dvh-24px)] md:w-64 md:shrink-0 md:flex-col md:rounded-3xl md:border md:p-4">
          {brand}
          <PanelNav groups={groups} />
          <div className="mt-3 border-t border-zinc-200/70 pt-3 text-sm md:mt-auto">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--brand)]/12 text-xs font-bold text-[var(--brand)]">{initials}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-zinc-900">{user.name}</p>
                <p className="text-xs text-zinc-500">{roleLabel(membership.role)}</p>
              </div>
              <LogoutButton />
            </div>
            {others.length > 0 && (
              <form action={switchCompany} className="mt-3 flex gap-2">
                <select name="companyId" className="h-8 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 text-xs">
                  {others.map((m) => (
                    <option key={m.companyId} value={m.companyId}>
                      {m.company.displayName}
                    </option>
                  ))}
                </select>
                <button className="h-8 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium hover:bg-zinc-50">Trocar</button>
              </form>
            )}
          </div>
        </aside>
        <main className="min-w-0 flex-1 overflow-x-clip p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
