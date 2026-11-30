"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { api } from "@/lib/client-api";

export function LogoutButton({ className = "" }: { className?: string }) {
  const [loading, setLoading] = useState(false);
  return (
    <button
      type="button"
      disabled={loading}
      className={`inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 hover:underline disabled:opacity-50 ${className}`}
      onClick={async () => {
        setLoading(true);
        await api("/api/auth/logout").catch(() => {});
        // Recarga completa: descarta o cache do router com páginas da sessão anterior.
        window.location.replace("/login");
      }}
    >
      <LogOut size={13} /> {loading ? "Saindo…" : "Sair"}
    </button>
  );
}
