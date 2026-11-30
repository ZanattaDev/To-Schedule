import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarCheck2, LayoutDashboard } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";

/** "Minhas finanças" sozinho: para quem não tem negócio e só quer controlar o próprio dinheiro. */
export default async function StandaloneFinanceLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const hasCompany = user.memberships.some((m) => m.status === "ACTIVE");
  return (
    <div className="panel-shell min-h-dvh" style={{ ["--brand" as string]: "#0e9f8e", ["--brand-2" as string]: "#34c3ae", ["--brand-ink" as string]: "#ffffff" }}>
      <header className="sticky top-0 z-20 border-b border-zinc-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href="/financas" className="flex items-center gap-2.5 font-semibold tracking-tight text-zinc-900">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#0e9f8e] to-[#34c3ae] text-white shadow-[0_8px_18px_-10px_#0e9f8e]"><CalendarCheck2 size={18} /></span>
            To Schedule <span className="hidden text-sm font-normal text-zinc-500 sm:inline">· Finanças</span>
          </Link>
          <div className="flex items-center gap-4">
            {hasCompany ? (
              <Link href="/painel" className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"><LayoutDashboard size={15} /> Painel da empresa</Link>
            ) : (
              <Link href="/onboarding" className="hidden text-sm font-medium text-zinc-600 hover:text-zinc-900 sm:inline">Tenho um negócio</Link>
            )}
            <span className="hidden text-sm text-zinc-500 md:inline">{user.name.split(" ")[0]}</span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl overflow-x-clip p-4 sm:p-8">{children}</main>
    </div>
  );
}
