export type SegmentId = "BARBEARIA" | "SALAO" | "CLINICA_ESTETICA" | "OUTRO";

export type Segment = {
  id: SegmentId;
  label: string;
  description: string;
  emoji: string;
  defaultColor: string;
  // Nome do "posto" de atendimento (faturamento por cadeira/sala/etc.)
  stationLabel: string;
  professionalLabel: string;
};

export const SEGMENTS: Segment[] = [
  {
    id: "BARBEARIA",
    label: "Barbearia",
    description: "Cortes, barba, assinaturas e faturamento por cadeira.",
    emoji: "💈",
    defaultColor: "#1f2937",
    stationLabel: "Cadeira",
    professionalLabel: "Barbeiro",
  },
  {
    id: "SALAO",
    label: "Salão de beleza",
    description: "Cabelo, unhas, maquiagem e serviços combinados.",
    emoji: "💇",
    defaultColor: "#be185d",
    stationLabel: "Estação",
    professionalLabel: "Cabeleireiro(a)",
  },
  {
    id: "CLINICA_ESTETICA",
    label: "Clínica estética",
    description: "Procedimentos, pacotes de sessões e salas de atendimento.",
    emoji: "✨",
    defaultColor: "#0f766e",
    stationLabel: "Sala",
    professionalLabel: "Esteticista",
  },
  {
    id: "OUTRO",
    label: "Outro espaço de beleza",
    description: "Estúdio de sobrancelha, cílios, depilação e afins.",
    emoji: "🌸",
    defaultColor: "#e07a9a",
    stationLabel: "Posto",
    professionalLabel: "Profissional",
  },
];

export function getSegment(id: string): Segment {
  return SEGMENTS.find((s) => s.id === id) ?? SEGMENTS[SEGMENTS.length - 1];
}
