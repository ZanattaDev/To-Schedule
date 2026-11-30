// Mensagens prontas de WhatsApp do CRM.

export function waLink(phone: string, text: string) {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.length <= 11 ? `55${d}` : d}?text=${encodeURIComponent(text)}`;
}

const first = (name: string) => name.split(" ")[0];

export const messages = {
  missYou: (name: string, place: string) =>
    `Oi, ${first(name)}! Aqui é da ${place} 😊 Faz um tempinho que você não aparece e sentimos sua falta. Quer que eu reserve um horário essa semana?`,
  birthday: (name: string, place: string) =>
    `Parabéns, ${first(name)}! 🎉 A equipe da ${place} te deseja um ótimo aniversário. Passa aqui pra comemorar com um trato especial!`,
  hello: (name: string, place: string) => `Oi, ${first(name)}! Aqui é da ${place}.`,
};
