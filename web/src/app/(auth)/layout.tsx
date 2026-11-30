import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarCheck2, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { PortalStage } from "@/components/auth/portal-stage";
import { PortalWord } from "@/components/auth/portal-word";
import { GlassCard } from "@/components/auth/glass-card";
import { SceneForm } from "@/components/auth/scene-form";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="tp-root">
      <PortalStage>
        <div className="tp-shell">
          <header className="tp-top">
            <Link href="/" className="ts-brand"><span className="ts-logo"><CalendarCheck2 size={19} /></span><span className="ts-display text-[17px]">To Schedule</span></Link>
            <Link href="/" className="tp-back"><ArrowLeft size={15} /> Voltar ao site</Link>
          </header>

          <main className="tp-main">
            {/* Lado do anel: no desktop o texto fica embaixo do relógio */}
            <section className="tp-side" aria-label="Sobre o To Schedule">
              <div className="tp-copy ts-rise">
                <p className="tp-eyebrow" style={{ "--d": 0 } as React.CSSProperties}><Sparkles size={13} /> Agenda inteligente</p>
                <h2 className="ts-display" style={{ "--d": 1 } as React.CSSProperties}>
                  O tempo do seu espaço,<br />
                  <PortalWord />
                </h2>
                <ul className="tp-trust" style={{ "--d": 2 } as React.CSSProperties}>
                  <li><ShieldCheck size={14} /> 2FA e bloqueio de tentativas</li>
                  <li><Lock size={14} /> Conexão criptografada</li>
                </ul>
              </div>
            </section>

            <section className="tp-panel">
              <SceneForm>
                <GlassCard>{children}</GlassCard>
              </SceneForm>
              <p className="tp-legal">Ao continuar você concorda com os <Link href="/termos">Termos</Link> e a <Link href="/privacidade">Privacidade</Link>.</p>
            </section>
          </main>
        </div>
      </PortalStage>
    </div>
  );
}
