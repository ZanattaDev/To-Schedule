import "server-only";
import { z } from "zod";
import { db } from "./db";

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao serviço").max(80),
  description: z.string().trim().max(300).optional(),
  durationMin: z.number().int().min(5, "Mínimo de 5 min").max(480, "Máximo de 8 h"),
  priceCents: z.number().int().min(0).max(10_000_000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  providerIds: z.array(z.string().max(40)).max(100),
  active: z.boolean().optional(),
});

export async function validProviders(companyId: string, ids: string[]) {
  const found = await db.membership.findMany({ where: { id: { in: ids }, companyId, status: "ACTIVE" }, select: { id: true } });
  return found.map((f) => f.id);
}
