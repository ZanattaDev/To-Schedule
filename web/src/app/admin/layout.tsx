import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { requireAdminPage } from "@/lib/admin";
import { LogoutButton } from "@/components/logout-button";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { title: "Admin — To Schedule", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { admin, needs2fa } = await requireAdminPage();
  return (
    <div className="min-h-dvh bg-[#f4f3f9]">
      <div className="mx-auto flex max-w-[1500px] flex-col md:flex-row">
        <aside className="relative overflow-hidden bg-[#110e1d] p-5 text-white md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0">
          <div className="pointer-events-none absolute -top-24 -left-16 size-64 rounded-full bg-[#0e9f8e]/40 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 bottom-0 size-56 rounded-full bg-[#34c3ae]/25 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-[#0e9f8e] to-[#34c3ae] text-sm font-black shadow-[0_10px_24px_-10px_#0e9f8e]">TS</span>
              <div>
                <p className="font-bold tracking-tight">To Schedule</p>
                <p className="text-[11px] font-semibold tracking-widest text-[#b9adff] uppercase">Central {admin.role === "ADMIN" ? "admin" : "moderação"}</p>
              </div>
            </div>
            <AdminNav />
            <div className="mt-6 border-t border-white/10 pt-4 text-sm">
              <p className="flex items-center gap-1.5 truncate font-semibold">{admin.name}<span className={`rounded px-1.5 text-[10px] font-bold ${admin.role === "ADMIN" ? "bg-[#0e9f8e]" : "bg-[#0fa39a]"}`}>{admin.role === "ADMIN" ? "ADMIN" : "MOD"}</span></p>
              <p className="truncate text-xs text-white/50">{admin.email}</p>
              <div className="mt-3 flex items-center gap-3 text-xs">
                <Link href="/painel" className="text-white/60 hover:text-white">Ir para o painel</Link>
                <LogoutButton className="!text-white/60 hover:!text-white" />
              </div>
            </div>
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-4 sm:p-8">
          {needs2fa ? (
            <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-amber-100 text-amber-600"><ShieldAlert size={26} /></span>
              <h1 className="mt-4 text-xl font-bold text-zinc-900">Ligue a verificação em duas etapas</h1>
              <p className="mt-2 text-sm text-zinc-500">O painel admin dá acesso a todas as empresas. Por segurança, ele só abre para quem tem o 2FA ligado.</p>
              <Link href="/painel/seguranca" className="mt-6 inline-flex h-11 items-center rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white">Ligar agora</Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
