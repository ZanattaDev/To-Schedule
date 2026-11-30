// Utilitários de cor usados no servidor e no navegador.

export const isHex = (c: string) => /^#[0-9a-fA-F]{6}$/.test(c);

/** Preto ou branco, o que tiver mais contraste sobre a cor (luminância relativa WCAG). */
export function readableOn(hex: string) {
  if (!isHex(hex)) return "#ffffff";
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.45 ? "#18181b" : "#ffffff";
}

/** Mistura a cor com branco (k de 0 a 1), para o tom claro dos degradês. */
export function lighten(hex: string, k: number) {
  if (!isHex(hex)) return hex;
  const mix = (i: number) => Math.round(parseInt(hex.slice(i, i + 2), 16) + (255 - parseInt(hex.slice(i, i + 2), 16)) * k);
  return `#${[1, 3, 5].map((i) => mix(i).toString(16).padStart(2, "0")).join("")}`;
}
