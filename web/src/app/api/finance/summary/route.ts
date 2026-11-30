import { apiRoute, json, requireApiMembership } from "@/lib/api";
import { assertFinance, readPeriod, summary } from "@/lib/finance";

export const GET = apiRoute(async (req) => {
  const { membership, company } = await requireApiMembership();
  assertFinance(membership);
  const { from, to, today } = readPeriod(req.nextUrl.searchParams, company.timezone);
  return json({ today, ...(await summary(company, from, to)) });
});
