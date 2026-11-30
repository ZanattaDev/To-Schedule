"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, Repeat, Ticket } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { MODULES, type ModuleId } from "@/lib/modules";
import { Card, Switch } from "@/components/panel/kit";

const ICONS: Record<ModuleId, typeof Repeat> = { assinaturas: Repeat, pacotes: Ticket };

/** Recursos extras que cada tipo de negócio usa ou não. */
export function ModulesCard({ initial, pro }: { initial: ModuleId[]; pro: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState<ModuleId[]>(initial);
  const [msg, setMsg] = useState("");

  async function toggle(id: ModuleId, v: boolean) {
    const next = v ? [...on, id] : on.filter((m) => m !== id);
    setOn(next);
    setMsg("");
    try {
      await api("/api/company/modules", { modules: next }, "PUT");
      setMsg("Salvo");
      router.refresh();
    } catch (e) {
      setOn(on);
      setMsg((e as ApiClientError).message);
    }
  }

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-zinc-900"><Layers size={17} className="text-[var(--brand)]" /> Recursos do seu negócio</h2>
        {msg && <span className="text-xs font-medium text-zinc-500">{msg}</span>}
      </div>
      {!pro && <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Assinaturas e pacotes fazem parte do plano Pro. Você pode deixar ligado; eles aparecem quando o Pro estiver ativo.</p>}
      <ul className="divide-y divide-zinc-100">
        {MODULES.map((m) => {
          const Icon = ICONS[m.id];
          return (
            <li key={m.id} className="flex items-center gap-4 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--brand)]/10 text-[var(--brand)]"><Icon size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-zinc-900">{m.label}</p>
                <p className="text-xs text-zinc-500">{m.description}</p>
              </div>
              <Switch checked={on.includes(m.id)} onChange={(v) => toggle(m.id, v)} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
