import { z } from "zod";
import { onlyDigits } from "./documents";
import { isDateStr } from "./time";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

export const clientSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome").max(120),
  phone: z
    .string()
    .max(30)
    .optional()
    .transform((v) => (v ? onlyDigits(v) : null))
    .refine((v) => !v || v.length === 10 || v.length === 11, "Telefone com DDD"),
  email: z.union([z.email("E-mail inválido").max(200), z.literal("")]).optional().transform((v) => v || null),
  birthDate: z
    .string()
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || (isDateStr(v) && v >= "1900-01-01" && v <= new Date().toISOString().slice(0, 10)), "Data inválida"),
  gender: z.enum(["F", "M", "O"]).optional().nullable().transform((v) => v ?? null),
  instagram: opt(60).transform((v) => (v ? v.replace(/^@/, "") : null)),
  source: z.enum(["INDICACAO", "INSTAGRAM", "GOOGLE", "PASSANDO", "OUTRO"]).optional().nullable().transform((v) => v ?? null),
  notes: opt(1000),
  tags: z.array(z.string().trim().min(1).max(30)).max(12).optional().transform((v) => JSON.stringify([...new Set(v ?? [])])),
  marketingOptIn: z.boolean().optional().default(true),
});
