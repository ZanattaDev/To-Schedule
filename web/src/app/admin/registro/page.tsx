"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { apiGet } from "@/lib/client-api";
import { Card } from "@/components/panel/kit";

type Ev = { id: string; action: string; detail: string | null; by: string; at: string };
const LABEL: Record<string, string> = {
  company_vip: "👑 Tornou VIP", company_unvip: "Tirou VIP", company_pro_until: "✨ Definiu Pro até", company_pro_forever: "✨ Pro sem prazo", company_extend: "⏳ Estendeu o Pro",
  company_free: "Voltou para Grátis", company_suspend: "⛔ Suspendeu empresa", company_unsuspend: "▶️ Reativou empresa",
  staff_admin: "🛡️ Adicionou admin", staff_moderator: "🛠️ Adicionou moderador", staff_none: "Removeu da equipe",
  user_vip: "👑 Pessoa VIP", user_unvip: "Tirou VIP da pessoa", user_unlock: "🔓 Desbloqueou conta", user_logout_all: "Desconectou aparelhos", user_disable: "⛔ Desativou conta", user_enable: "▶️ Reativou conta",
};

export default function AdminLog() {
  const [events, setEvents] = useState<Ev[] | null>(null);
  useEffect(() => {
    apiGet<{ events: Ev[] }>("/api/admin/log").then((r) => setEvents(r.events));
  }, []);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">Registro</h1>
        <p className="text-sm text-zinc-500">Tudo o que foi feito no painel admin, por quem e quando.</p>
      </div>
      <Card className="overflow-hidden">
        {!events ? <div className="h-40 animate-pulse" /> : events.length === 0 ? <p className="p-10 text-center text-sm text-zinc-400">Nenhuma ação ainda.</p> : (
          <ul className="divide-y divide-zinc-100">
            {events.map((e, i) => (
              <motion.li key={e.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="w-48 shrink-0 font-semibold text-zinc-900">{LABEL[e.action] ?? e.action}</span>
                <span className="min-w-0 flex-1 truncate text-zinc-600">{e.detail}</span>
                <span className="shrink-0 text-xs text-zinc-400">{e.by} · {new Date(e.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
              </motion.li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
