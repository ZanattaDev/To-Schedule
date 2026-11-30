import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { CompanyForm } from "@/components/company-form";
import { createCompany } from "../../actions/company";

export default async function NewCompanyPage() {
  await requireUser();
  return (
    <AuthShell
      title="Cadastrar empresa"
      subtitle="Você será o(a) dono(a) e poderá convidar sua equipe depois."
      wide
    >
      <CompanyForm action={createCompany} submitLabel="Criar empresa" />
      <Link href="/onboarding" className="mt-6 inline-block text-sm text-zinc-500 hover:underline">
        ← Voltar
      </Link>
    </AuthShell>
  );
}
