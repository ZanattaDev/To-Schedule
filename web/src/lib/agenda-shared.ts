// Regras de cancelamento e bloqueio usadas no servidor e no navegador (sem dependências do banco).
import { formatDateLong, minutesToHHMM, type DateStr } from "./time";

/** Fim usado em bloqueios de dia inteiro (23:59). */
export const DAY_END = 24 * 60 - 1;

export const CANCEL_REASONS = ["Cliente pediu", "Imprevisto do profissional", "Cliente não vai poder vir", "Marcado por engano"] as const;

/** Observação do atendimento + registro do cancelamento, respeitando o limite de 500 caracteres. */
export function cancelNote(notes: string | null | undefined, reason?: string | null) {
  const line = reason?.trim() ? `Cancelado pela equipe: ${reason.trim()}` : "Cancelado pela equipe";
  const old = notes?.trim();
  if (!old) return line.slice(0, 500);
  // o registro do cancelamento nunca é cortado: quem encurta é a observação antiga
  const room = 500 - line.length - 3;
  return room > 0 ? `${old.slice(0, room)} · ${line}` : line.slice(0, 500);
}

/** Próximo múltiplo de 15 minutos (nunca passa de 23:45). */
export function nextQuarter(min: number) {
  return Math.min(Math.ceil(min / 15) * 15, 24 * 60 - 15);
}

export type BlockRange = { startMin: number; endMin: number };

/** Atalhos de bloqueio a partir de um horário. */
export function blockPresets(from: number): (BlockRange & { label: string })[] {
  const start = Math.max(0, Math.min(from, 24 * 60 - 15));
  const span = (d: number) => ({ startMin: start, endMin: Math.min(start + d, DAY_END) });
  return [
    { label: "30 min", ...span(30) },
    { label: "1 hora", ...span(60) },
    { label: "2 horas", ...span(120) },
    { label: "Almoço (12h–13h)", startMin: 12 * 60, endMin: 13 * 60 },
    { label: "Resto do dia", startMin: start, endMin: DAY_END },
  ];
}

export function whatsappLink(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}?text=${encodeURIComponent(text)}`;
}

export function cancelMessage(o: {
  client: string;
  service: string;
  date: DateStr;
  startMin: number;
  company: string;
  bookingUrl?: string | null;
}) {
  const first = o.client.trim().split(/\s+/)[0];
  const when = `${formatDateLong(o.date)} às ${minutesToHHMM(o.startMin)}`;
  const again = o.bookingUrl ? `Você pode escolher um novo horário por aqui: ${o.bookingUrl}` : "Quer que a gente marque um novo horário?";
  return `Olá, ${first}! Seu horário de ${o.service} (${when}) na ${o.company} foi cancelado. Pedimos desculpa pelo transtorno. ${again}`;
}
