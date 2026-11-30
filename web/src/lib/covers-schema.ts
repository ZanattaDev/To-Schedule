import { z } from "zod";

export const methodEnum = z.enum(["PIX", "CASH", "DEBIT", "CREDIT", "OTHER"]);

export const planSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao plano").max(60),
  priceCents: z.number().int().min(100, "Informe o valor").max(10_000_000),
  usesPerMonth: z.number().int().min(1).max(100).nullable(),
  serviceIds: z.array(z.string().max(40)).max(50),
  active: z.boolean().default(true),
});

export const subscribeSchema = z.object({
  clientId: z.string().max(40),
  planId: z.string().max(40),
  method: methodEnum,
});

export const sellPackageSchema = z.object({
  clientId: z.string().max(40),
  serviceId: z.string().max(40),
  sessions: z.number().int().min(2, "Mínimo 2 sessões").max(100),
  priceCents: z.number().int().min(100, "Informe o valor").max(100_000_000),
  validityMonths: z.number().int().min(1).max(36).nullable(),
  method: methodEnum,
});
