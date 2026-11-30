"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Building2, LayoutDashboard, ScrollText, ShieldCheck, Users } from "lucide-react";

const ITEMS = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard },
  { href: "/admin/empresas", label: "Empresas", icon: Building2 },
  { href: "/admin/pessoas", label: "Pessoas", icon: Users },
  { href: "/admin/registro", label: "Registro", icon: ScrollText },
  { href: "/admin/equipe", label: "Equipe do painel", icon: ShieldCheck },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="mt-8 flex gap-1 overflow-x-auto md:flex-col">
      {ITEMS.map((i) => {
        const on = path === i.href;
        return (
          <Link key={i.href} href={i.href} className={`relative flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${on ? "text-white" : "text-white/60 hover:bg-white/5 hover:text-white"}`}>
            {on && <motion.span layoutId="admin-nav" className="absolute inset-0 rounded-xl bg-white/12 ring-1 ring-white/15" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <i.icon size={17} className="relative" />
            <span className="relative">{i.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
