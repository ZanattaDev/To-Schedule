"use client";

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { apiGet } from "@/lib/client-api";
import { formatPhone } from "@/lib/documents";

export type PickedClient = { id: string; name: string; phone: string | null };

/** Busca de cliente por nome ou telefone. */
export function ClientPicker({ value, onChange }: { value: PickedClient | null; onChange: (c: PickedClient | null) => void }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<PickedClient[]>([]);

  useEffect(() => {
    if (value) return;
    let alive = true;
    const t = setTimeout(() => {
      apiGet<{ clients: PickedClient[] }>(`/api/clients?q=${encodeURIComponent(q)}`)
        .then((r) => alive && setList(r.clients))
        .catch(() => {});
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, value]);

  if (value) {
    return (
      <div className="flex h-11 items-center justify-between gap-2 rounded-xl border border-[var(--brand)]/40 bg-[var(--brand)]/[.05] px-3 text-sm">
        <span className="truncate font-semibold text-zinc-900">{value.name}{value.phone && <span className="ml-2 font-normal text-zinc-500">{formatPhone(value.phone)}</span>}</span>
        <button type="button" onClick={() => onChange(null)} className="text-zinc-400 hover:text-zinc-700" aria-label="Trocar cliente"><X size={16} /></button>
      </div>
    );
  }
  return (
    <div>
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou telefone do cliente" className="h-11 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10" />
      </div>
      {list.length > 0 && (
        <ul className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-1">
          {list.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onChange(c)} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-zinc-50">
                <span className="truncate font-medium text-zinc-900">{c.name}</span>
                {c.phone && <span className="shrink-0 text-xs text-zinc-500">{formatPhone(c.phone)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q && list.length === 0 && <p className="mt-2 text-xs text-zinc-500">Nenhum cliente encontrado. Cadastre em Clientes.</p>}
    </div>
  );
}

/** Forma de pagamento em botões. */
export function MethodPicker({ value, onChange }: { value: string; onChange: (m: "PIX" | "CASH" | "DEBIT" | "CREDIT") => void }) {
  const opts = [
    { id: "PIX", label: "PIX" },
    { id: "CASH", label: "Dinheiro" },
    { id: "DEBIT", label: "Débito" },
    { id: "CREDIT", label: "Crédito" },
  ] as const;
  return (
    <div className="grid grid-cols-4 gap-2">
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`h-10 rounded-xl border text-xs font-semibold transition ${value === o.id ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
