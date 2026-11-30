import { requireMembership } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatPhone } from "@/lib/documents";
import { PERMISSIONS, ROLES, parsePermissions, roleLabel } from "@/lib/permissions";
import { getSegment } from "@/lib/segments";
import { SubmitButton } from "@/components/ui";
import { PageHeader, TimeRings } from "@/components/panel/kit";
import { Crown, KeyRound, RefreshCw, SlidersHorizontal, UsersRound } from "lucide-react";
import { InviteActions } from "./invite-actions";
import {
  approveMember,
  regenerateInviteCode,
  rejectMember,
  removeMember,
  updateMember,
} from "../../actions/company";

export default async function TeamPage() {
  const { user, membership, company } = await requireMembership("equipe");
  const segment = getSegment(company.segment);
  const memberships = await db.membership.findMany({
    where: { companyId: company.id, status: { in: ["ACTIVE", "PENDING"] } },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });
  const pending = memberships.filter((m) => m.status === "PENDING");
  const active = memberships.filter((m) => m.status === "ACTIVE");
  const isOwner = membership.role === "OWNER";
  const roleOptions = ROLES.filter((r) => isOwner || r.id !== "OWNER").map((r) => ({
    ...r,
    label: r.id === "PROFESSIONAL" ? `${r.label} (${segment.professionalLabel})` : r.label,
  }));

  const initials = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader icon={<UsersRound />} title="Equipe e acessos" subtitle="Convide quem trabalha com você e defina o que cada pessoa pode ver." />

      {/* Convite */}
      <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2)] p-6 text-[var(--brand-ink)] shadow-[0_24px_48px_-28px_var(--brand)] sm:p-7">
        <TimeRings className="pointer-events-none absolute -top-10 -right-10 size-56 opacity-40 [color:currentColor]" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold opacity-85"><KeyRound size={16} /> Código de convite</p>
            <p className="mt-2 font-mono text-4xl font-black tracking-[0.3em] sm:text-5xl">{company.inviteCode}</p>
            <p className="mt-2 max-w-md text-sm opacity-85">A pessoa cria a conta, escolhe “Entrar em uma empresa” e digita o código. Você aprova o pedido aqui.</p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <InviteActions code={company.inviteCode} company={company.displayName} />
            <form action={regenerateInviteCode}>
              <button className="inline-flex items-center gap-1.5 text-xs font-semibold opacity-80 hover:opacity-100"><RefreshCw size={13} /> Gerar novo código</button>
            </form>
          </div>
        </div>
      </section>

      {/* Pedidos */}
      {pending.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-zinc-900">
            <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-75" /><span className="relative inline-flex size-2.5 rounded-full bg-amber-500" /></span>
            Pedidos para entrar ({pending.length})
          </h2>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {pending.map((m) => (
              <li key={m.id} className="rounded-[20px] border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">{initials(m.user.name)}</span>
                  <Person name={m.user.name} email={m.user.email} phone={m.user.phone} />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <form action={approveMember} className="flex flex-1 gap-2">
                    <input type="hidden" name="membershipId" value={m.id} />
                    <select name="role" defaultValue="PROFESSIONAL" className="h-10 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-2 text-sm">
                      {roleOptions.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </select>
                    <SubmitButton>Aprovar</SubmitButton>
                  </form>
                  <form action={rejectMember}>
                    <input type="hidden" name="membershipId" value={m.id} />
                    <SubmitButton variant="danger">Recusar</SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Equipe */}
      <section>
        <h2 className="mb-3 font-semibold text-zinc-900">Equipe <span className="font-normal text-zinc-400">· {active.length} {active.length === 1 ? "pessoa" : "pessoas"}</span></h2>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {active.map((m) => {
            const perms = parsePermissions(m.permissions);
            const self = m.userId === user.id;
            const locked = self || (m.role === "OWNER" && !isOwner);
            const visible = m.role === "OWNER" ? PERMISSIONS.map((p) => p.id) : perms;
            return (
              <li key={m.id} className="group rounded-[20px] border border-zinc-200/70 bg-white p-5 shadow-[0_1px_2px_#17262a0a,0_12px_32px_-28px_#17262a40] transition hover:shadow-[0_18px_40px_-28px_#17262a55]">
                <div className="flex items-start gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-sm font-bold text-white shadow-md" style={{ background: `linear-gradient(135deg, ${m.color}, color-mix(in srgb, ${m.color} 60%, #fff))` }}>{initials(m.user.name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-zinc-900">{m.user.name}</p>
                      {self && <span className="text-xs text-zinc-400">(você)</span>}
                    </div>
                    <p className="truncate text-sm text-zinc-500">{m.user.email}{m.user.phone ? ` · ${formatPhone(m.user.phone)}` : ""}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${m.role === "OWNER" ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200" : m.role === "RECEPTION" ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200" : "bg-[var(--brand)]/10 text-[var(--brand)] ring-1 ring-[var(--brand)]/25"}`}>
                    {m.role === "OWNER" && <Crown size={11} className="mr-1 inline" />}{roleLabel(m.role)}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {PERMISSIONS.map((p) => (
                    <span key={p.id} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${visible.includes(p.id) ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-400 line-through"}`}>{p.label}</span>
                  ))}
                  {m.isProvider && <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-white">Atende clientes</span>}
                </div>
                {!locked && (
                  <details className="team-edit mt-4 border-t border-zinc-100 pt-3">
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-[var(--brand)]"><SlidersHorizontal size={14} /> Editar acesso</summary>
                    <form action={updateMember} className="mt-3 space-y-3">
                      <input type="hidden" name="membershipId" value={m.id} />
                      <select name="role" defaultValue={m.role} className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-2 text-sm">
                        {roleOptions.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                      </select>
                      <fieldset>
                        <legend className="mb-2 text-xs text-zinc-500">Pode acessar (o dono sempre acessa tudo):</legend>
                        <div className="flex flex-wrap gap-2">
                          {PERMISSIONS.map((p) => (
                            <label key={p.id} className="perm-chip">
                              <input type="checkbox" name="permissions" value={p.id} defaultChecked={perms.includes(p.id)} className="peer sr-only" />
                              <span>{p.label}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <SubmitButton>Salvar acesso</SubmitButton>
                      </div>
                    </form>
                    <form action={removeMember} className="mt-2">
                      <input type="hidden" name="membershipId" value={m.id} />
                      <button className="text-xs font-semibold text-red-600 hover:underline">Remover da equipe</button>
                    </form>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Person({ name, email, phone }: { name: string; email: string; phone: string | null }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-semibold text-zinc-900">{name}</p>
      <p className="truncate text-sm text-zinc-500">
        {email}
        {phone ? ` · ${formatPhone(phone)}` : ""}
      </p>
    </div>
  );
}
