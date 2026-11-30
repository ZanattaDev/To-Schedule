"use client";

import { useActionState, useState } from "react";
import { SEGMENTS } from "@/lib/segments";
import type { FormState } from "@/app/actions/types";
import { Field, FormMessage, Input, SubmitButton } from "./ui";
import { MaskedInput } from "./masked-input";
import { AddressFields } from "./address-fields";
import { ColorPicker, PALETTE } from "./panel/kit";
import { lighten, readableOn } from "@/lib/colors";

type Values = Record<string, string | null | undefined>;

export function CompanyForm({
  action,
  initial = {},
  submitLabel,
  showBranding = false,
  logo,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  initial?: Values;
  submitLabel: string;
  showBranding?: boolean;
  logo?: string | null;
}) {
  const [state, formAction] = useActionState(action, null);
  const v: Values = state?.values ?? initial;
  const err = state?.fieldErrors ?? {};

  const [segment, setSegment] = useState(v.segment ?? "");
  const [documentType, setDocumentType] = useState(v.documentType ?? "CNPJ");
  const [color, setColor] = useState(v.primaryColor ?? SEGMENTS[0].defaultColor);
  const [colorTouched, setColorTouched] = useState(Boolean(v.primaryColor));

  function pickSegment(id: string) {
    setSegment(id);
    if (!colorTouched) setColor(SEGMENTS.find((s) => s.id === id)!.defaultColor);
  }

  return (
    <form action={formAction} className="space-y-8">
      <FormMessage error={state?.error} success={state?.success} />

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">Tipo de negócio</h2>
        <input type="hidden" name="segment" value={segment} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SEGMENTS.map((s) => (
            <button
              type="button"
              key={s.id}
              onClick={() => pickSegment(s.id)}
              className={`rounded-xl border p-4 text-left transition ${
                segment === s.id ? "border-zinc-900 ring-2 ring-zinc-900/10" : "border-zinc-200 hover:border-zinc-400"
              }`}
            >
              <span className="text-2xl">{s.emoji}</span>
              <span className="mt-2 block font-semibold text-zinc-900">{s.label}</span>
              <span className="mt-0.5 block text-xs text-zinc-500">{s.description}</span>
            </button>
          ))}
        </div>
        {err.segment && <p className="mt-2 text-xs text-red-600">{err.segment}</p>}
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Dados da empresa</h2>
        <div className="flex gap-2">
          {(["CNPJ", "CPF"] as const).map((t) => (
            <label
              key={t}
              className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-center text-sm font-medium ${
                documentType === t ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-300 text-zinc-700"
              }`}
            >
              <input
                type="radio"
                name="documentType"
                value={t}
                checked={documentType === t}
                onChange={() => setDocumentType(t)}
                className="sr-only"
              />
              {t === "CNPJ" ? "Pessoa jurídica (CNPJ)" : "Pessoa física (CPF)"}
            </label>
          ))}
        </div>
        <Field label={documentType} error={err.document}>
          <MaskedInput
            key={documentType}
            mask={documentType === "CPF" ? "cpf" : "cnpj"}
            name="document"
            required
            defaultValue={v.documentType === documentType ? (v.document ?? "") : ""}
            placeholder={documentType === "CPF" ? "000.000.000-00" : "00.000.000/0000-00"}
          />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label={documentType === "CPF" ? "Nome completo" : "Razão social"}
            error={err.legalName}
          >
            <Input name="legalName" required defaultValue={v.legalName ?? ""} />
          </Field>
          <Field label="Nome exibido" error={err.displayName} hint="Como seus clientes conhecem o espaço">
            <Input name="displayName" required defaultValue={v.displayName ?? ""} placeholder="Ex.: Barbearia do Zé" />
          </Field>
          <Field label="Telefone / WhatsApp" error={err.phone}>
            <MaskedInput mask="phone" name="phone" defaultValue={v.phone ?? ""} placeholder="(00) 00000-0000" />
          </Field>
          <Field label="E-mail da empresa" error={err.email}>
            <Input name="email" type="email" defaultValue={v.email ?? ""} />
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Endereço</h2>
        <AddressFields v={v} err={err} />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Identidade visual</h2>
        <div>
          <p className="mb-1.5 text-sm font-medium text-zinc-700">Cor principal</p>
          <p className="mb-3 text-xs text-zinc-500">Vira a cor dos botões, do menu e dos destaques do painel inteiro.</p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1fr_220px]">
            <ColorPicker
              name="primaryColor"
              value={color}
              palette={[...new Set([...SEGMENTS.map((s) => s.defaultColor), ...PALETTE])]}
              onChange={(c) => {
                setColor(c);
                setColorTouched(true);
              }}
            />
            {/* prévia ao vivo */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3" aria-hidden>
              <p className="mb-2 text-[10px] font-semibold tracking-wide text-zinc-400 uppercase">Prévia</p>
              <div className="space-y-2">
                <div className="flex h-8 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold transition-colors" style={{ backgroundColor: color, color: readableOn(color) }}>📅 Agenda</div>
                <div className="flex h-9 items-center justify-center rounded-lg text-xs font-semibold shadow transition-colors" style={{ background: `linear-gradient(135deg, ${color}, ${lighten(color, 0.35)})`, color: readableOn(color) }}>+ Agendar</div>
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-600">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200"><span className="block h-full w-2/3 rounded-full transition-colors" style={{ backgroundColor: color }} /></span>
                  67%
                </div>
              </div>
            </div>
          </div>
          {err.primaryColor && <p className="mt-1 text-xs text-red-600">{err.primaryColor}</p>}
        </div>
        {showBranding && (
          <Field label="Logo" error={err.logo} hint="PNG, JPG, WEBP ou SVG até 500 KB">
            <div className="flex items-center gap-4">
              {logo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="Logo atual" className="size-14 rounded-lg border border-zinc-200 object-contain" />
              )}
              <Input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" />
            </div>
            {logo && (
              <label className="mt-2 flex items-center gap-2 text-sm text-zinc-600">
                <input type="checkbox" name="removeLogo" /> Remover logo
              </label>
            )}
          </Field>
        )}
      </section>

      <SubmitButton className="w-full sm:w-auto">{submitLabel}</SubmitButton>
    </form>
  );
}
