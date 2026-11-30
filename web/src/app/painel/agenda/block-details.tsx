"use client";

import { useState } from "react";
import { LockOpen } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { DAY_END } from "@/lib/agenda-shared";
import { formatDateLong, minutesToHHMM } from "@/lib/time";
import { Btn, Drawer } from "@/components/panel/kit";
import { TsAlert } from "@/components/auth/fields";
import type { AgendaData, Block } from "./types";

/** Tocar num bloqueio na agenda: ver e liberar o horário. */
export function BlockDetails({ block, data, onClose, onChanged }: {
  block: Block | null;
  data: AgendaData;
  onClose: () => void;
  onChanged: (msg: string) => void;
}) {
  return (
    <Drawer open={block !== null} onClose={onClose} title="Horário bloqueado" subtitle={block?.reason || "Sem motivo informado"}>
      {block && <Body key={block.id} block={block} data={data} onChanged={onChanged} />}
    </Drawer>
  );
}

function Body({ block, data, onChanged }: { block: Block; data: AgendaData; onChanged: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const provider = data.providers.find((p) => p.id === block.providerId);
  const many = block.endDate !== block.date;
  const whole = block.startMin === 0 && block.endMin >= DAY_END;

  async function release() {
    if (many && !window.confirm("Esse bloqueio vale para vários dias. Liberar todos?")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/agenda/blocks/${block.id}`, undefined, "DELETE");
      onChanged("Horário liberado");
    } catch (err) {
      setError((err as ApiClientError).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm">
        <p className="font-bold text-zinc-900">{provider?.name ?? "Profissional"}</p>
        <p className="mt-1 text-zinc-600 first-letter:uppercase">{formatDateLong(block.date)}{many && ` até ${formatDateLong(block.endDate)}`}</p>
        <p className="text-zinc-600">{whole ? "Dia inteiro" : `${minutesToHHMM(block.startMin)} – ${minutesToHHMM(block.endMin)}`}</p>
      </div>
      {error && <TsAlert tone="danger">{error}</TsAlert>}
      <Btn onClick={release} loading={busy} className="w-full"><LockOpen size={16} /> Liberar horário</Btn>
    </div>
  );
}
