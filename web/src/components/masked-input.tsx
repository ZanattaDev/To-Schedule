"use client";

import { useState, type ComponentProps } from "react";
import { Input } from "./ui";
import { formatDocument, formatPhone } from "@/lib/documents";

export function MaskedInput({
  mask,
  defaultValue,
  ...props
}: Omit<ComponentProps<"input">, "defaultValue" | "value" | "onChange"> & {
  mask: "phone" | "cpf" | "cnpj" | "cep";
  defaultValue?: string;
}) {
  const format = (v: string) => {
    if (mask === "phone") return formatPhone(v);
    if (mask === "cep") return v.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
    const digits = v.replace(/\D/g, "").slice(0, mask === "cpf" ? 11 : 14);
    return formatDocument(digits);
  };
  const [value, setValue] = useState(format(defaultValue ?? ""));
  return (
    <Input {...props} inputMode="numeric" value={value} onChange={(e) => setValue(format(e.target.value))} />
  );
}
