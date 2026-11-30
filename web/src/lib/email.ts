import "server-only";
import nodemailer from "nodemailer";

type Mail = { to: string; subject: string; html: string; text: string };

/** Algum provedor de e-mail configurado? (Resend ou SMTP, ex.: Gmail) */
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY || (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS));

const from = () => process.env.EMAIL_FROM || `To Schedule <${process.env.SMTP_USER ?? "nao-responda@to-schedule.app"}>`;

/**
 * Envia por Resend (RESEND_API_KEY) ou SMTP (SMTP_HOST/PORT/USER/PASS).
 * Sem nada configurado: em dev mostra no terminal; em produção não envia (e não expõe o conteúdo em log).
 */
export async function sendEmail({ to, subject, html, text }: Mail) {
  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: from(), to, subject, html, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Falha ao enviar e-mail (${res.status})`);
    return;
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 8000,
    });
    await transport.sendMail({ from: from(), to, subject, html, text });
    return;
  }
  if (process.env.NODE_ENV !== "production") {
    console.info(`\n[email:dev] Para: ${to}\nAssunto: ${subject}\n${text}\n`);
  } else {
    console.warn(`[email] nenhum provedor configurado; e-mail "${subject}" não enviado.`);
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Layout de e-mail da marca (tabelas + estilos inline: funciona no Gmail, Outlook e celular). */
export function emailLayout({ preheader, title, body, button, footnote }: { preheader: string; title: string; body: string; button?: { label: string; href: string }; footnote?: string }) {
  const btn = button
    ? `<tr><td style="padding:8px 0 4px"><a href="${esc(button.href)}" style="display:inline-block;padding:14px 26px;border-radius:14px;background:linear-gradient(135deg,#0e9f8e,#34c3ae);background-color:#0e9f8e;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none">${esc(button.label)}</a></td></tr>`
    : "";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f6f5fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#17151f">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f5fb;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 4px 18px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="width:36px;height:36px;border-radius:11px;background:#0e9f8e;background:linear-gradient(135deg,#0e9f8e,#34c3ae);color:#fff;font-weight:800;font-size:15px;text-align:center;vertical-align:middle">TS</td>
<td style="padding-left:10px;font-weight:800;font-size:17px;letter-spacing:-.02em">To Schedule</td></tr></table></td></tr>
<tr><td style="background:#ffffff;border-radius:22px;padding:32px 28px;box-shadow:0 20px 50px -30px rgba(42,31,107,.35)">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="font-size:24px;font-weight:800;letter-spacing:-.03em;padding-bottom:10px">${esc(title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;color:#5f5b6e;padding-bottom:20px">${body}</td></tr>
${btn}
${footnote ? `<tr><td style="font-size:13px;line-height:1.5;color:#8f8a9e;padding-top:22px;border-top:1px solid #eeecf5">${footnote}</td></tr>` : ""}
</table></td></tr>
<tr><td style="padding:18px 4px;font-size:12px;color:#8f8a9e;text-align:center">To Schedule · agenda e gestão para barbearias, salões e clínicas</td></tr>
</table></td></tr></table></body></html>`;
}

export { esc as escapeHtml };
