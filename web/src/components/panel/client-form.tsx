"use client";

import { useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { api, ApiClientError } from "@/lib/client-api";
import { SOURCES } from "@/lib/crm-shared";
import { formatPhone } from "@/lib/documents";
import { TsAlert } from "@/components/auth/fields";
import { Btn, Drawer, Label, PInput, Switch } from "./kit";

export type ClientFormValues = {
  name: string;
  phone: string;
  email: string;
  birthDate: string;
  gender: string | null;
  instagram: string;
  source: string | null;
  notes: string;
  tags: string[];
  marketingOptIn: boolean;
};

export const emptyClient: ClientFormValues = { name: "", phone: "", email: "", birthDate: "", gender: null, instagram: "", source: null, notes: "", tags: [], marketingOptIn: true };

const TAG_SUGGESTIONS = ["Prefere tesoura", "Pontual", "Alergia", "Indica amigos", "Gosta de conversar", "Silencioso"];

/** Gaveta de cadastro/edição de cliente (usada na lista e na ficha). */
export function ClientDrawer({ open, onClose, clientId, initial, onSaved }: {
  open: boolean;
  onClose: () => void;
  clientId?: string;
  initial?: ClientFormValues;
  onSaved: (id: string) => void;
}) {
  return (
    <Drawer open={open} onClose={onClose} title={clientId ? "Editar cliente" : "Novo cliente"} subtitle="Quanto mais completo, melhor o atendimento.">
      {open && <Form clientId={clientId} initial={initial ?? emptyClient} onClose={onClose} onSaved={onSaved} />}
    </Drawer>
  );
}

function Form({ clientId, initial, onClose, onSaved }: { clientId?: string; initial: ClientFormValues; onClose: () => void; onSaved: (id: string) => void }) {
  const [v, setV] = useState<ClientFormValues>({ ...initial, phone: initial.phone ? formatPhone(initial.phone) : "" });
  const [tag, setTag] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [existingId, setExistingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof ClientFormValues>(k: K, value: ClientFormValues[K]) => {
    setV((x) => ({ ...x, [k]: value }));
    setFields((f) => ({ ...f, [k]: "" }));
  };

  function addTag(t: string) {
    const clean = t.trim().slice(0, 30);
    if (clean && !v.tags.includes(clean) && v.tags.length < 12) set("tags", [...v.tags, clean]);
    setTag("");
  }
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tag);
    } else if (e.key === "Backspace" && !tag && v.tags.length) set("tags", v.tags.slice(0, -1));
  };

  async function save() {
    setError("");
    setExistingId(null);
    setSaving(true);
    try {
      const body = { ...v, tags: tag.trim() ? [...v.tags, tag.trim()] : v.tags };
      if (clientId) {
        await api(`/api/clients/${clientId}`, body, "PATCH");
        onSaved(clientId);
      } else {
        const r = await api<{ client: { id: string } }>("/api/clients", body);
        onSaved(r.client.id);
      }
    } catch (err) {
      const e = err as ApiClientError;
      setError(e.message);
      setFields(e.fields ?? {});
      if (typeof e.data.existingId === "string") setExistingId(e.data.existingId);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-5">
      {error && (
        <TsAlert tone="danger">
          {error}
          {existingId && <> · <a href={`/painel/clientes/${existingId}`} className="font-semibold underline">Abrir ficha</a></>}
        </TsAlert>
      )}
      <label className="block">
        <Label error={fields.name}>Nome</Label>
        <PInput value={v.name} onChange={(e) => set("name", e.target.value)} autoFocus maxLength={120} invalid={!!fields.name} placeholder="Nome e sobrenome" />
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <Label error={fields.phone}>WhatsApp</Label>
          <PInput value={v.phone} onChange={(e) => set("phone", formatPhone(e.target.value))} inputMode="tel" placeholder="(00) 00000-0000" invalid={!!fields.phone} />
        </label>
        <label className="block">
          <Label error={fields.birthDate} hint="para parabéns">Aniversário</Label>
          <PInput type="date" value={v.birthDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set("birthDate", e.target.value)} invalid={!!fields.birthDate} />
        </label>
        <label className="block">
          <Label error={fields.email} hint="opcional">E-mail</Label>
          <PInput type="email" value={v.email} onChange={(e) => set("email", e.target.value)} maxLength={200} invalid={!!fields.email} />
        </label>
        <label className="block">
          <Label hint="opcional">Instagram</Label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-zinc-400">@</span>
            <PInput value={v.instagram} onChange={(e) => set("instagram", e.target.value.replace(/^@/, ""))} maxLength={60} className="pl-7" />
          </div>
        </label>
      </div>

      <div>
        <Label hint="para conhecer seu público">Gênero</Label>
        <div className="flex flex-wrap gap-2">
          {([["F", "Feminino"], ["M", "Masculino"], ["O", "Outro / prefere não dizer"]] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => set("gender", v.gender === id ? null : id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${v.gender === id ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label>Como conheceu</Label>
        <div className="flex flex-wrap gap-2">
          {SOURCES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => set("source", v.source === s.id ? null : s.id)}
              className={`h-9 rounded-full border px-3 text-sm font-medium transition ${v.source === s.id ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 text-zinc-700 hover:border-zinc-300"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label hint="Enter para adicionar">Etiquetas</Label>
        <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2 py-1.5 focus-within:border-[var(--brand)] focus-within:ring-4 focus-within:ring-[var(--brand)]/10">
          {v.tags.map((t) => (
            <span key={t} className="inline-flex h-7 items-center gap-1 rounded-lg bg-[var(--brand)]/10 pr-1 pl-2.5 text-xs font-semibold text-[var(--brand)]">
              {t}
              <button type="button" onClick={() => set("tags", v.tags.filter((x) => x !== t))} aria-label={`Remover ${t}`} className="grid size-5 place-items-center rounded hover:bg-[var(--brand)]/15"><X size={11} /></button>
            </span>
          ))}
          <input value={tag} onChange={(e) => setTag(e.target.value)} onKeyDown={onTagKey} onBlur={() => tag && addTag(tag)} maxLength={30} placeholder={v.tags.length ? "" : "Ex.: Prefere tesoura"} className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none" />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {TAG_SUGGESTIONS.filter((t) => !v.tags.includes(t)).slice(0, 4).map((t) => (
            <button key={t} type="button" onClick={() => addTag(t)} className="h-7 rounded-lg border border-dashed border-zinc-300 px-2 text-xs text-zinc-500 hover:border-[var(--brand)] hover:text-[var(--brand)]">+ {t}</button>
          ))}
        </div>
      </div>

      <label className="block">
        <Label hint="só a equipe vê">Observações fixas</Label>
        <textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} maxLength={1000} rows={3} className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10" placeholder="Ex.: corte 2 dedos em cima, máquina 1 dos lados" />
      </label>

      <label className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3 text-sm">
        <span>
          <span className="font-semibold text-zinc-900">Aceita receber mensagens</span>
          <span className="block text-xs text-zinc-500">Lembretes, aniversário e promoções (LGPD). Sem isso, o sistema não sugere mensagens.</span>
        </span>
        <Switch checked={v.marketingOptIn} onChange={(x) => set("marketingOptIn", x)} />
      </label>

      <div className="sticky bottom-0 -mx-6 flex gap-2 border-t border-zinc-100 bg-white/90 px-6 pt-4 backdrop-blur">
        <Btn type="submit" loading={saving} className="flex-1">{clientId ? "Salvar alterações" : "Cadastrar cliente"}</Btn>
        <Btn type="button" variant="secondary" onClick={onClose}>Cancelar</Btn>
      </div>
    </form>
  );
}
