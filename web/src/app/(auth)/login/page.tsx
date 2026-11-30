import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/session";
import { turnstileSiteKey } from "@/lib/turnstile";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar — To Schedule" };

export default async function LoginPage() {
  if (await getSessionUserId()) redirect("/painel");
  return (
    <Suspense>
      <LoginForm siteKey={turnstileSiteKey()} />
    </Suspense>
  );
}
