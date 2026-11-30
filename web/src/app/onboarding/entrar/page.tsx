import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { JoinForm } from "./join-form";

export default async function JoinCompanyPage() {
  await requireUser();
  return (
    <AuthShell
      title="Entrar em uma empresa"
      subtitle="Peça ao responsável o código de convite (fica em Painel → Equipe)."
    >
      <JoinForm />
      <Link href="/onboarding" className="mt-6 inline-block text-sm text-zinc-500 hover:underline">
        ← Voltar
      </Link>
    </AuthShell>
  );
}
