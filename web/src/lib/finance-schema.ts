import { z } from "zod";
import { isDateStr } from "./time";

export const paymentLines = z
  .array(z.object({ method: z.enum(["PIX", "CASH", "DEBIT", "CREDIT", "OTHER"]), amountCents: z.number().int().min(1).max(10_000_000) }))
  .min(1, "Informe a forma de pagamento")
  .max(4, "No máximo 4 formas");

export const expenseSchema = z.object({
  description: z.string().trim().min(2, "Descreva a despesa").max(120),
  category: z.enum(["ALUGUEL", "PRODUTOS", "CONTAS", "SALARIOS", "COMISSOES", "MARKETING", "MANUTENCAO", "IMPOSTOS", "OUTROS"]),
  amountCents: z.number().int().min(1, "Informe o valor").max(100_000_000),
  date: z.string().refine(isDateStr, "Data inválida"),
  paid: z.boolean(),
});
