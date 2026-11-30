import { Suspense } from "react";
import { CompaniesAdmin } from "./companies-admin";

export default function AdminCompaniesPage() {
  return (
    <Suspense>
      <CompaniesAdmin />
    </Suspense>
  );
}
