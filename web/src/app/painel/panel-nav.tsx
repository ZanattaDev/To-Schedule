"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, Building2, Globe, Repeat, Ticket, CalendarDays, Clock3, Crown, Home, PiggyBank, Scissors, ShieldCheck, Users, UsersRound, Wallet,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  home: Home, agenda: CalendarDays, clients: Users, finance: Wallet, reports: BarChart3,
  services: Scissors, hours: Clock3, team: UsersRound, company: Building2,
  wallet: PiggyBank, plan: Crown, security: ShieldCheck, subs: Repeat, packages: Ticket, online: Globe,
};

type Item = { href: string; label: string; icon: string };
type Group = { title: string; items: Item[] };

export function PanelNav({ groups }: { groups: Group[] }) {
  const pathname = usePathname();
  return (
    <nav className="-mx-1 mt-4 flex gap-1 overflow-x-auto pb-1 md:mx-0 md:mt-6 md:flex-col md:gap-5 md:overflow-y-auto md:pb-0">
      {groups.map((g) => (
        <div key={g.title} className="flex gap-1 md:flex-col md:gap-0.5">
          <p className="hidden px-3 pb-1 text-[10.5px] font-bold tracking-[.08em] text-zinc-400 uppercase md:block">{g.title}</p>
          {g.items.map((item) => {
            const active = pathname === item.href || (item.href !== "/painel" && pathname.startsWith(`${item.href}/`));
            const Icon = ICONS[item.icon] ?? Home;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm whitespace-nowrap transition ${
                  active
                    ? "bg-[var(--brand)]/10 font-semibold text-zinc-900"
                    : "text-zinc-600 hover:bg-zinc-900/[.04] hover:text-zinc-900"
                }`}
              >
                {active && <span className="absolute top-2 bottom-2 left-0 hidden w-[3px] rounded-full bg-[var(--brand)] md:block" />}
                <Icon size={17} className={active ? "text-[var(--brand)]" : "text-zinc-400 transition group-hover:text-zinc-600"} />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
