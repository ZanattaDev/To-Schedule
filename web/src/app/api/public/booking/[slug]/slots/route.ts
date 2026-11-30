import { apiRoute, ApiError, json, limitByIp } from "@/lib/api";
import { bookableCompany, publicSlots } from "@/lib/booking";
import { isDateStr } from "@/lib/time";

/** Horários livres num dia. providerId vazio = qualquer profissional (junta os horários). */
export const GET = apiRoute(async (req, { params }) => {
  const { slug } = await params;
  await limitByIp("public-slots", 240, 15 * 60_000);
  const company = await bookableCompany(slug);
  const q = req.nextUrl.searchParams;
  const date = q.get("date") ?? "";
  if (!isDateStr(date)) throw new ApiError(400, "Data inválida");
  const { providers } = await publicSlots(company, (q.get("serviceId") ?? "").slice(0, 40), date, q.get("providerId") || null);
  const slots = [...new Set(providers.flatMap((p) => p.slots))].sort((a, b) => a - b);
  return json({ date, slots });
});
