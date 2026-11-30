import { apiRoute, json, requireApiMembership } from "@/lib/api";
import { readPeriod } from "@/lib/finance";
import { assertReports, buildReport } from "@/lib/reports";

export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertReports(membership);
  const { from, to, today } = readPeriod(req.nextUrl.searchParams, company.timezone);
  return json({ today, ...(await buildReport(company, from, to)) });
});
