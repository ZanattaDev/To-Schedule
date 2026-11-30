"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { BarChart3, Receipt, Settings2, Users, Wallet } from "lucide-react";
import { PageHeader } from "@/components/panel/kit";
import { Overview } from "./overview";
import { CashTab } from "./cash-tab";
import { ExpensesTab } from "./expenses-tab";
import { CommissionsTab } from "./commissions-tab";
import { SettingsTab } from "./settings-tab";

export function FinanceClient({ full, canCharge, isProvider, stationLabel, initialTab }: { full: boolean; canCharge: boolean; isProvider: boolean; stationLabel: string; initialTab: string }) {
  const tabs = [
    { id: "geral", label: "Visão geral", icon: BarChart3, show: full },
    { id: "caixa", label: "Caixa", icon: Wallet, show: canCharge },
    { id: "despesas", label: "Despesas", icon: Receipt, show: full },
    { id: "comissoes", label: full ? "Comissões" : "Minhas comissões", icon: Users, show: full || isProvider },
    { id: "config", label: "Taxas e comissões", icon: Settings2, show: full },
  ].filter((t) => t.show);
  const [tab, setTab] = useState(tabs.some((t) => t.id === initialTab) ? initialTab : tabs[0]?.id);

  function go(id: string) {
    setTab(id);
    window.history.replaceState(null, "", `/painel/financeiro?aba=${id}`);
  }

  return (
    <div className="max-w-6xl">
      <PageHeader icon={<Wallet />} title="Financeiro" subtitle="Quanto entrou, quanto saiu e quanto sobrou." />
      <div className="-mx-1 mb-6 flex gap-1 overflow-x-auto px-1 pb-1">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => go(t.id)} className={`relative inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${tab === t.id ? "text-[var(--brand-ink)]" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"}`}>
            {tab === t.id && <motion.span layoutId="fin-tab" className="absolute inset-0 rounded-xl bg-[var(--brand)] shadow-[0_8px_18px_-10px_var(--brand)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <t.icon size={16} className="relative" />
            <span className="relative">{t.label}</span>
          </button>
        ))}
      </div>
      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        {tab === "geral" && <Overview stationLabel={stationLabel} onGo={go} />}
        {tab === "caixa" && <CashTab />}
        {tab === "despesas" && <ExpensesTab />}
        {tab === "comissoes" && <CommissionsTab />}
        {tab === "config" && <SettingsTab />}
      </motion.div>
    </div>
  );
}
