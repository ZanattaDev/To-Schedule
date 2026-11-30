import { z } from "zod";
import { apiRoute, ApiError, json, limitByIp, readBody } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { db } from "@/lib/db";
import { onlyDigits } from "@/lib/documents";
import { hashPassword, validateNewPassword } from "@/lib/password";
import { createSession, requestMeta } from "@/lib/session";
import { verifyTurnstile } from "@/lib/turnstile";

const schema = z.object({
  name: z.string().trim().min(3, "Informe seu nome completo").max(120),
  email: z.email("E-mail inválido").trim().toLowerCase().max(200),
  phone: z
    .string()
    .max(30)
    .transform(onlyDigits)
    .refine((v) => v.length === 10 || v.length === 11, "Telefone inválido"),
  password: z.string().max(200),
  turnstile: z.string().max(4000).optional(),
  acceptTerms: z.literal(true, "Aceite os termos para continuar"),
});

export const POST = apiRoute(async (req) => {
  await limitByIp("signup", 5, 60 * 60_000);
  const data = await readBody(req, schema);
  if (!(await verifyTurnstile(data.turnstile, (await requestMeta()).ip))) {
    throw new ApiError(400, "Confirme que você não é um robô");
  }

  const problem = await validateNewPassword(data.password, [data.name, data.email]);
  if (problem) throw new ApiError(422, problem, { fields: { password: problem } });

  if (await db.user.findUnique({ where: { email: data.email }, select: { id: true } })) {
    throw new ApiError(409, "Já existe uma conta com este e-mail", {
      fields: { email: "Já existe uma conta com este e-mail. Entre ou redefina a senha." },
    });
  }

  const user = await db.user.create({
    data: {
      name: data.name,
      email: data.email,
      phone: data.phone,
      passwordHash: await hashPassword(data.password),
    },
    select: { id: true },
  });
  await createSession(user.id);
  await logAuthEvent("signup", user.id);
  return json({ ok: true, redirect: "/onboarding" }, 201);
});
