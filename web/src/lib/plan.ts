// Plano da empresa (servidor e navegador).

export const TRIAL_DAYS = 30;

type PlanInfo = { plan: string; planUntil: Date | string | null; vip?: boolean };

/** Pro ativo: VIP (cortesia) ou plano PRO sem prazo/dentro do prazo. */
export function isPro(c: PlanInfo, now = new Date()) {
  return Boolean(c.vip) || (c.plan === "PRO" && (!c.planUntil || new Date(c.planUntil) > now));
}

/** Rótulo do plano para telas e admin. */
export function planLabel(c: PlanInfo, now = new Date()) {
  if (c.vip) return "VIP";
  if (!isPro(c, now)) return c.plan === "PRO" ? "Pro vencido" : "Grátis";
  const d = daysLeft(c, now);
  return d === null ? "Pro" : `Pro · ${d}d`;
}

/** Dias restantes do teste/assinatura (null quando não tem prazo). */
export function daysLeft(c: PlanInfo, now = new Date()) {
  if (c.vip || !c.planUntil) return null;
  return Math.max(0, Math.ceil((new Date(c.planUntil).getTime() - now.getTime()) / 86_400_000));
}
