import Link from "next/link";
import { redirect } from "next/navigation";
import { Ban } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";

export default async function SuspendedPage() {
  const user = await requireUser();
  const suspended = user.memberships.find((m) => m.status === "ACTIVE" && m.company.suspendedAt);
  if (!suspended) redirect("/painel");
  return (
    <div className="lp lp-hero grid min-h-dvh place-items-center px-5">
      <div className="ts-aurora" aria-hidden><i /><i /><i /></div>
      <div className="ts-rise relative max-w-md text-center">
        <span className="ts-badge !size-20 !rounded-3xl !text-red-500" style={{ "--d": 0 } as React.CSSProperties}><Ban size={34} /></span>
        <h1 className="ts-display mt-6 !text-3xl" style={{ "--d": 1 } as React.CSSProperties}>{suspended.company.displayName} está suspensa</h1>
        <p className="lp-muted mt-3" style={{ "--d": 2 } as React.CSSProperties}>O acesso ao painel foi pausado pela equipe To Schedule{suspended.company.suspendReason ? `: ${suspended.company.suspendReason}` : "."} Fale com o suporte para reativar.</p>
        <div className="mt-8 flex justify-center gap-3" style={{ "--d": 3 } as React.CSSProperties}>
          <Link href="/" className="ts-btn ghost">Início</Link>
          <LogoutButton className="!text-sm" />
        </div>
      </div>
    </div>
  );
}
