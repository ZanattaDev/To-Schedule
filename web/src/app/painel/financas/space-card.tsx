"use client";

import { useEffect, useState } from "react";
import { Copy, Crown, LogOut, RefreshCw, UserPlus, Users } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { TsAlert } from "@/components/auth/fields";
import { Btn, Card, PInput } from "@/components/panel/kit";

type Space = { id: string; inviteCode: string; seats: number; extraSeats: number; isOwner: boolean; members: { id: string; name: string; email: string; role: string; me: boolean }[] };

/** Dividir a carteira com outra pessoa (casal, sócio…). Até 2 grátis. */
export function SpaceCard({ onChanged }: { onChanged: () => void }) {
  const [space, setSpace] = useState<Space | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    apiGet<Space>("/api/me/space").then(setSpace).catch(() => {});
  }, []);

  async function run(key: string, fn: () => Promise<Space>, ok: string) {
    setMsg(null);
    setBusy(key);
    try {
      setSpace(await fn());
      setMsg({ tone: "ok", text: ok });
      onChanged();
    } catch (e) {
      setMsg({ tone: "danger", text: (e as ApiClientError).message });
    } finally {
      setBusy("");
    }
  }

  if (!space) return null;
  const alone = space.members.length === 1;
  const full = space.members.length >= space.seats;

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-zinc-900"><Users size={17} className="text-[var(--brand)]" /> Dividir com alguém</h2>
          <p className="mt-0.5 text-sm text-zinc-500">Casal, família ou sócio: até {2} pessoas grátis na mesma carteira{space.extraSeats ? ` (+${space.extraSeats} vagas extras)` : ""}.</p>
        </div>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600">{space.members.length}/{space.seats} pessoas</span>
      </div>

      <ul className="mt-4 space-y-2">
        {space.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-xl bg-zinc-50 px-3 py-2.5">
            <span className="grid size-8 place-items-center rounded-full bg-[var(--brand)]/12 text-xs font-bold text-[var(--brand)]">{m.name.split(" ").slice(0, 2).map((w) => w[0]).join("")}</span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-zinc-900">{m.name}{m.me && <span className="text-xs font-normal text-zinc-400">(você)</span>}{m.role === "OWNER" && <Crown size={12} className="text-amber-500" />}</p>
              <p className="truncate text-xs text-zinc-500">{m.email}</p>
            </div>
            {space.isOwner && !m.me && (
              <button onClick={() => confirm(`Tirar ${m.name} da carteira? O que já foi lançado continua aqui.`) && run("rm" + m.id, () => api<Space>("/api/me/space", { action: "remove", userId: m.id }, "PATCH"), "Pessoa removida")} className="text-xs font-semibold text-red-600 hover:underline">Remover</button>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Chamar alguém</p>
          {full ? (
            <p className="mt-2 text-sm text-zinc-600">Carteira cheia. Para incluir mais pessoas é preciso um plano pago, fale com a equipe To Schedule.</p>
          ) : (
            <>
              <p className="mt-2 text-sm text-zinc-600">A pessoa cria a conta dela e digita este código em “Minhas finanças”:</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="rounded-xl border border-dashed border-[var(--brand)]/50 bg-[var(--brand)]/[.06] px-4 py-2 font-mono text-lg font-bold tracking-[.25em] text-zinc-900">{space.inviteCode}</span>
                <button onClick={() => navigator.clipboard?.writeText(space.inviteCode).then(() => setMsg({ tone: "ok", text: "Código copiado" }))} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100" aria-label="Copiar código"><Copy size={16} /></button>
                {space.isOwner && <button onClick={() => run("code", () => api<Space>("/api/me/space", { action: "new_code" }, "PATCH"), "Código novo gerado")} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100" aria-label="Gerar outro código"><RefreshCw size={16} /></button>}
              </div>
            </>
          )}
        </div>
        <div>
          {alone ? (
            <>
              <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Entrar na carteira de alguém</p>
              <p className="mt-2 text-sm text-zinc-600">Seus lançamentos vão junto para a carteira compartilhada.</p>
              <div className="mt-2 flex gap-2">
                <PInput value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 12))} placeholder="Código" className="font-mono tracking-widest" />
                <Btn onClick={() => run("join", () => api<Space>("/api/me/space", { code }), "Agora vocês dividem a mesma carteira")} loading={busy === "join"} disabled={code.length < 4}><UserPlus size={15} /> Entrar</Btn>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Sair da carteira</p>
              <p className="mt-2 text-sm text-zinc-600">Você volta para uma carteira só sua, vazia. O histórico fica com quem continua.</p>
              <Btn variant="danger" className="mt-2" loading={busy === "leave"} onClick={() => confirm("Sair da carteira compartilhada?") && run("leave", () => api<Space>("/api/me/space", { action: "leave" }, "PATCH"), "Você saiu da carteira")}><LogOut size={15} /> Sair</Btn>
            </>
          )}
        </div>
      </div>
      {msg && <div className="mt-4"><TsAlert tone={msg.tone}>{msg.text}</TsAlert></div>}
    </Card>
  );
}
