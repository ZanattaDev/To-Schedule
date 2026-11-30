"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Loader2, MapPin } from "lucide-react";
import { apiGet, ApiClientError } from "@/lib/client-api";
import { Field, Input } from "./ui";

type Values = Record<string, string | null | undefined>;
type Found = { street: string; district: string; city: string; state: string };

const fmtCep = (v: string) => v.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");

/** Endereço com busca automática pelo CEP (ViaCEP/BrasilAPI via /api/cep). */
export function AddressFields({ v, err }: { v: Values; err: Record<string, string> }) {
  const [cep, setCep] = useState(fmtCep(v.zipCode ?? ""));
  const [street, setStreet] = useState(v.address ?? "");
  const [number, setNumber] = useState(v.addressNumber ?? "");
  const [district, setDistrict] = useState(v.district ?? "");
  const [city, setCity] = useState(v.city ?? "");
  const [uf, setUf] = useState(v.state ?? "");
  const [status, setStatus] = useState<{ kind: "loading" | "ok" | "error"; text?: string } | null>(null);
  const numberRef = useRef<HTMLInputElement>(null);
  const lastLookup = useRef("");

  async function lookup(digits: string) {
    if (digits.length !== 8 || digits === lastLookup.current) return;
    lastLookup.current = digits;
    setStatus({ kind: "loading" });
    try {
      const a = await apiGet<Found>(`/api/cep/${digits}`);
      setStreet(a.street || street);
      setDistrict(a.district || district);
      setCity(a.city);
      setUf(a.state);
      setStatus({ kind: "ok", text: `${a.city}/${a.state}` });
      // rua veio preenchida: pula direto para o número
      setTimeout(() => (a.street ? numberRef.current : null)?.focus(), 50);
    } catch (e) {
      setStatus({ kind: "error", text: (e as ApiClientError).message });
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr]">
        <Field label="CEP" error={err.zipCode} hint="Digite que o endereço vem sozinho">
          <div className="relative">
            <Input
              name="zipCode"
              inputMode="numeric"
              placeholder="00000-000"
              value={cep}
              onChange={(e) => {
                const f = fmtCep(e.target.value);
                setCep(f);
                if (f.replace(/\D/g, "").length < 8) {
                  setStatus(null);
                  lastLookup.current = "";
                } else lookup(f.replace(/\D/g, ""));
              }}
              className="pr-9"
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
              {status?.kind === "loading" ? <Loader2 size={16} className="animate-spin text-zinc-400" /> : status?.kind === "ok" ? <CheckCircle2 size={16} className="text-emerald-500" /> : <MapPin size={16} className="text-zinc-300" />}
            </span>
          </div>
        </Field>
        <Field label="Rua / Avenida" error={err.address}>
          <Input name="address" value={street} onChange={(e) => setStreet(e.target.value)} maxLength={120} />
        </Field>
      </div>
      <AnimatePresence>
        {status && status.kind !== "loading" && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className={`-mt-2 text-xs ${status.kind === "ok" ? "text-emerald-600" : "text-amber-600"}`}>
            {status.kind === "ok" ? `Endereço encontrado em ${status.text}. Falta só o número.` : status.text}
          </motion.p>
        )}
      </AnimatePresence>
      <div className="grid gap-4 grid-cols-[110px_1fr] sm:grid-cols-[120px_1fr_1fr_80px]">
        <Field label="Número" error={err.addressNumber}>
          <Input ref={numberRef} name="addressNumber" value={number} onChange={(e) => setNumber(e.target.value)} maxLength={20} placeholder="123" />
        </Field>
        <Field label="Bairro" error={err.district}>
          <Input name="district" value={district} onChange={(e) => setDistrict(e.target.value)} maxLength={80} />
        </Field>
        <Field label="Cidade" error={err.city}>
          <Input name="city" value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} />
        </Field>
        <Field label="UF" error={err.state}>
          <Input name="state" maxLength={2} value={uf} onChange={(e) => setUf(e.target.value.toUpperCase())} className="uppercase" />
        </Field>
      </div>
    </div>
  );
}
