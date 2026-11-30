import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { turnstileSiteKey } from "@/lib/turnstile";

// Leitura simples (GET): diz se há sessão e entrega a config pública do login.
export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json(
    {
      user: user ? { id: user.id, name: user.name, email: user.email } : null,
      turnstileSiteKey: turnstileSiteKey(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
