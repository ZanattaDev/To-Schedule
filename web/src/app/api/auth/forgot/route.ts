import { z } from "zod";
import { apiRoute, ApiError, json, limit, limitByIp, readBody } from "@/lib/api";
import { logAuthEvent } from "@/lib/audit";
import { randomToken, sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { emailConfigured, emailLayout, sendEmail } from "@/lib/email";

const schema = z.object({ email: z.string().trim().toLowerCase().max(200) });

const MESSAGE = "Se existir uma conta com este e-mail, enviamos um link para redefinir a senha.";

export const POST = apiRoute(async (req) => {
  await limitByIp("forgot", 5, 15 * 60_000);
  const { email } = await readBody(req, schema);
  // Sem provedor de e-mail não adianta prometer um link (a mensagem não revela se a conta existe).
  if (process.env.NODE_ENV === "production" && !emailConfigured()) {
    throw new ApiError(503, "A recuperação por e-mail está temporariamente indisponível. Tente de novo mais tarde.");
  }
  await limit("forgot-email", email, 3, 60 * 60_000);

  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  // Mesma resposta exista ou não a conta.
  if (!user) return json({ ok: true, message: MESSAGE });

  const token = randomToken();
  await db.$transaction([
    db.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    db.passwordResetToken.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) },
    }),
  ]);
  const link = `${process.env.APP_URL ?? "http://localhost:3000"}/redefinir-senha#${token}`;
  const first = user.name.split(" ")[0];
  await sendEmail({
    to: user.email,
    subject: "Redefinir sua senha — To Schedule",
    text: `Olá, ${first}!\n\nPara criar uma nova senha, abra o link (vale por 30 minutos):\n${link}\n\nSe não foi você, ignore este e-mail. Sua senha continua a mesma.`,
    html: emailLayout({
      preheader: "Seu link para criar uma nova senha (vale 30 minutos)",
      title: `Olá, ${first}!`,
      body: "Recebemos um pedido para redefinir a senha da sua conta. Clique no botão para criar uma nova. O link vale por <strong>30 minutos</strong> e funciona uma vez só.",
      button: { label: "Criar nova senha", href: link },
      footnote: "Não foi você? Ignore este e-mail: sua senha continua a mesma e ninguém entra na sua conta sem ela.",
    }),
  });
  await logAuthEvent("reset_request", user.id);
  return json({ ok: true, message: MESSAGE });
});
