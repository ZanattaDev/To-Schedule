import { z } from "zod";
import { ALL_CATS } from "./personal-shared";
import { isDateStr } from "./time";

const catIds = ALL_CATS.map((c) => c.id) as [string, ...string[]];

export const txSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amountCents: z.number().int().min(1, "Informe o valor").max(100_000_000),
  description: z.string().trim().min(1, "Descreva").max(80),
  category: z.enum(catIds),
  date: z.string().refine(isDateStr, "Data inválida"),
  paid: z.boolean(),
  // repetir nos próximos meses (aluguel, salário, assinatura...)
  repeatMonths: z.number().int().min(1).max(24).optional(),
});

export const goalSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome").max(40),
  emoji: z.string().max(8).default("🎯"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#18a058"),
  targetCents: z.number().int().min(100).max(1_000_000_000),
  deadline: z.string().refine(isDateStr).optional().nullable(),
});
