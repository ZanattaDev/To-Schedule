// Módulos extras por segmento (servidor e navegador).
import type { SegmentId } from "./segments";
import { isPro } from "./plan";

export const MODULES = [
  {
    id: "assinaturas",
    label: "Assinaturas (clube)",
    description: "O cliente paga um valor por mês e usa os serviços do plano. Muito usado em barbearia.",
  },
  {
    id: "pacotes",
    label: "Pacotes de sessões",
    description: "Venda de pacotes (ex.: 10 sessões de drenagem) com controle de sessões usadas.",
  },
] as const;
export type ModuleId = (typeof MODULES)[number]["id"];

export function parseModules(value: string | null | undefined): ModuleId[] {
  const valid = new Set<string>(MODULES.map((m) => m.id));
  return (value ?? "").split(",").filter((m): m is ModuleId => valid.has(m));
}
type PlanCompany = { modules: string; plan: string; planUntil: Date | string | null; vip?: boolean };

/** Módulo ligado nos dados da empresa (independe do plano). */
export const moduleEnabled = (company: { modules: string }, id: ModuleId) => parseModules(company.modules).includes(id);
/** Ligado E com plano Pro ativo (assinaturas, pacotes e agendamento online são do Pro). */
export const hasModule = (company: PlanCompany, id: ModuleId) => moduleEnabled(company, id) && isPro(company);

type PresetService = { name: string; durationMin: number; priceCents: number; color: string };

/** O que cada tipo de negócio já recebe ao criar a empresa (dá para mudar tudo depois). */
export const SEGMENT_PRESETS: Record<SegmentId, { modules: ModuleId[]; services: PresetService[] }> = {
  BARBEARIA: {
    modules: ["assinaturas"],
    services: [
      { name: "Corte masculino", durationMin: 30, priceCents: 4000, color: "#0e9f8e" },
      { name: "Barba", durationMin: 30, priceCents: 3000, color: "#e0821e" },
      { name: "Corte + barba", durationMin: 60, priceCents: 6500, color: "#2f7fd1" },
      { name: "Sobrancelha", durationMin: 15, priceCents: 1500, color: "#e0457b" },
      { name: "Pigmentação", durationMin: 45, priceCents: 5000, color: "#334155" },
    ],
  },
  SALAO: {
    modules: ["pacotes"],
    services: [
      { name: "Corte feminino", durationMin: 60, priceCents: 9000, color: "#e0457b" },
      { name: "Escova", durationMin: 45, priceCents: 6000, color: "#ff9f7f" },
      { name: "Coloração", durationMin: 120, priceCents: 18000, color: "#e0821e" },
      { name: "Hidratação", durationMin: 45, priceCents: 7000, color: "#0e9f8e" },
      { name: "Manicure", durationMin: 45, priceCents: 3500, color: "#d9a400" },
      { name: "Pedicure", durationMin: 45, priceCents: 4000, color: "#2f7fd1" },
    ],
  },
  CLINICA_ESTETICA: {
    modules: ["pacotes"],
    services: [
      { name: "Limpeza de pele", durationMin: 60, priceCents: 15000, color: "#0e9f8e" },
      { name: "Drenagem linfática", durationMin: 60, priceCents: 12000, color: "#2f7fd1" },
      { name: "Massagem modeladora", durationMin: 60, priceCents: 13000, color: "#e0821e" },
      { name: "Peeling", durationMin: 45, priceCents: 18000, color: "#e0457b" },
      { name: "Avaliação", durationMin: 30, priceCents: 5000, color: "#334155" },
    ],
  },
  OUTRO: {
    modules: ["pacotes"],
    services: [
      { name: "Design de sobrancelha", durationMin: 30, priceCents: 4500, color: "#e0457b" },
      { name: "Cílios fio a fio", durationMin: 120, priceCents: 15000, color: "#334155" },
      { name: "Manutenção de cílios", durationMin: 60, priceCents: 8000, color: "#2f7fd1" },
      { name: "Depilação", durationMin: 30, priceCents: 5000, color: "#ff9f7f" },
    ],
  },
};
