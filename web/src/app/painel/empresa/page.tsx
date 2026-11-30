import { Building2 } from "lucide-react";
import { PageHeader } from "@/components/panel/kit";
import { requireMembership } from "@/lib/auth";
import { formatDocument } from "@/lib/documents";
import { CompanyForm } from "@/components/company-form";
import { parseModules } from "@/lib/modules";
import { isPro } from "@/lib/plan";
import { updateCompany } from "../../actions/company";
import { ModulesCard } from "./modules-card";

export default async function CompanySettingsPage() {
  const { company } = await requireMembership("empresa");
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader icon={<Building2 />} title="Dados da empresa" subtitle="Nome exibido, logo e cor aparecem para sua equipe e clientes." />
      <div className="rounded-[20px] border border-zinc-200/70 bg-white p-6 shadow-[0_1px_2px_#17262a0a,0_12px_32px_-28px_#17262a40]">
        <CompanyForm
          action={updateCompany}
          submitLabel="Salvar alterações"
          showBranding
          logo={company.logo}
          initial={{
            segment: company.segment,
            documentType: company.documentType,
            document: formatDocument(company.document),
            legalName: company.legalName,
            displayName: company.displayName,
            phone: company.phone,
            email: company.email,
            zipCode: company.zipCode,
            address: company.address,
            addressNumber: company.addressNumber,
            district: company.district,
            city: company.city,
            state: company.state,
            primaryColor: company.primaryColor,
          }}
        />
      </div>
      <ModulesCard initial={parseModules(company.modules)} pro={isPro(company)} />
    </div>
  );
}
