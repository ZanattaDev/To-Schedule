import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/session";
import { turnstileSiteKey } from "@/lib/turnstile";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Criar conta — To Schedule" };

export default async function SignupPage() {
  if (await getSessionUserId()) redirect("/onboarding");
  return <SignupForm siteKey={turnstileSiteKey()} />;
}
