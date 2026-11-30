import { requireMembership } from "@/lib/auth";
import { BookingSettings } from "./booking-settings";

export default async function OnlineBookingPage() {
  const { company } = await requireMembership("empresa");
  return <BookingSettings companyName={company.displayName} />;
}
