import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, MessageCircle, Settings2, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { lighten, readableOn } from "@/lib/colors";
import { hasPermission } from "@/lib/permissions";
import { isPro } from "@/lib/plan";
import { getSessionUserId } from "@/lib/session";
import { turnstileSiteKey } from "@/lib/turnstile";
import { TimeRings } from "@/components/panel/kit";
import { SiteClient } from "./site-client";

async function load(slug: string) {
  const c = await db.company.findUnique({
    where: { slug: slug.toLowerCase().slice(0, 40) },
    select: { id: true, displayName: true, bookingEnabled: true, suspendedAt: true, plan: true, planUntil: true, vip: true, primaryColor: true, logo: true, phone: true },
  });
  if (!c || c.suspendedAt) return null;
  const state = !isPro(c) ? "nopro" : !c.bookingEnabled ? "off" : "ok";
  return { c, state } as const;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return { title: "Agenda não encontrada" };
  return r.state === "ok"
    ? { title: `Agendar na ${r.c.displayName}`, description: `Escolha o serviço e o horário na ${r.c.displayName}. Rápido, pelo celular.` }
    : { title: r.c.displayName, robots: { index: false } };
}

export default async function PublicBookingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) notFound();
  if (r.state === "ok") return <SiteClient slug={slug.toLowerCase()} color={r.c.primaryColor} siteKey={turnstileSiteKey()} />;

  // agenda existe mas está desligada (ou o Pro venceu): explica em vez de dar "não encontrada"
  const userId = await getSessionUserId();
  const m = userId ? await db.membership.findFirst({ where: { userId, companyId: r.c.id, status: "ACTIVE" }, select: { role: true, permissions: true } }) : null;
  const isAdmin = Boolean(m && hasPermission(m, "empresa"));
  const color = r.c.primaryColor;
  const vars = { "--brand": color, "--brand-2": lighten(color, 0.35), "--brand-ink": readableOn(color) } as CSSProperties;

  return (
    <div className="bk-root grid min-h-dvh place-items-center p-5" style={vars}>
      <div className="st-side relative w-full max-w-md overflow-hidden !p-8 text-center">
        <TimeRings className="pointer-events-none absolute -top-24 -right-24 size-72 opacity-40 [color:var(--brand)]" />
        {r.c.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.c.logo} alt="" className="relative mx-auto size-16 rounded-2xl bg-white object-contain shadow-md" />
        ) : (
          <span className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2)] text-2xl font-black text-[var(--brand-ink)] shadow-md">{r.c.displayName[0]?.toUpperCase()}</span>
        )}
        <h1 className="relative mt-4 text-2xl font-extrabold tracking-tight text-[var(--st-ink)]">{r.c.displayName}</h1>
        {isAdmin ? (
          <>
            <p className="relative mt-2 text-sm text-[var(--st-muted)]">
              {r.state === "off"
                ? "Seu link está pronto, mas o agendamento online está desligado. Ligue para os clientes conseguirem marcar."
                : "O agendamento online faz parte do plano Pro. Ative o Pro para abrir sua agenda para os clientes."}
            </p>
            <Link href={r.state === "off" ? "/painel/agendamento-online" : "/painel/plano"} className="bk-btn relative mt-6">
              {r.state === "off" ? <Settings2 size={18} /> : <Sparkles size={18} />} {r.state === "off" ? "Ligar agendamento online" : "Ver plano"}
            </Link>
            <p className="relative mt-3 text-xs text-[var(--st-faint)]">Só você vê esta mensagem. Para o cliente aparece “agenda indisponível”.</p>
          </>
        ) : (
          <>
            <p className="relative mt-2 flex items-center justify-center gap-1.5 text-sm text-[var(--st-muted)]"><CalendarClock size={15} /> A agenda online não está disponível no momento.</p>
            {r.c.phone && (
              <a href={`https://wa.me/55${r.c.phone}?text=${encodeURIComponent(`Oi! Quero marcar um horário na ${r.c.displayName}.`)}`} target="_blank" rel="noopener noreferrer" className="bk-btn relative mt-6">
                <MessageCircle size={18} /> Marcar pelo WhatsApp
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}
