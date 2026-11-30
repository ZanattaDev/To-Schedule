import type { Metadata } from "next";
import { MyBooking } from "./my-booking";

export const metadata: Metadata = { title: "Meu agendamento", robots: { index: false } };

export default async function MyBookingPage({ params }: { params: Promise<{ token: string }> }) {
  return <MyBooking token={(await params).token} />;
}
