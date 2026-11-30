// Página pública do espaço: listas fixas (servidor e navegador).

export const AMENITIES = [
  { id: "wifi", label: "Wi-fi" },
  { id: "estacionamento", label: "Estacionamento" },
  { id: "acessibilidade", label: "Acessibilidade" },
  { id: "criancas", label: "Atende crianças" },
  { id: "cafe", label: "Café e água" },
  { id: "bebidas", label: "Bebidas geladas" },
  { id: "ar", label: "Ar-condicionado" },
  { id: "pet", label: "Pet friendly" },
  { id: "tv", label: "TV e jogos" },
] as const;
export type AmenityId = (typeof AMENITIES)[number]["id"];

export const PAY_METHODS = [
  { id: "PIX", label: "PIX" },
  { id: "CASH", label: "Dinheiro" },
  { id: "DEBIT", label: "Cartão de débito" },
  { id: "CREDIT", label: "Cartão de crédito" },
] as const;

export const parseList = (v: string | null | undefined) => (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
export const MAX_PHOTOS = 8;

// ---------- Aparência personalizada da página ----------

export const SITE_SECTIONS = [
  { id: "servicos", label: "Serviços" },
  { id: "equipe", label: "Equipe" },
  { id: "clube", label: "Clube" },
  { id: "avaliacoes", label: "Avaliações" },
  { id: "sobre", label: "Sobre" },
] as const;
export type SectionId = (typeof SITE_SECTIONS)[number]["id"];

export const THEMES = [
  { id: "light", label: "Claro", bg: "#f8f6f2", card: "#ffffff", ink: "#17262a" },
  { id: "dark", label: "Escuro premium", bg: "#0b0c0d", card: "#151719", ink: "#f2f3f1" },
  { id: "classic", label: "Clássico", bg: "#f3ece1", card: "#fffaf2", ink: "#2b1f14" },
  { id: "minimal", label: "Minimalista", bg: "#ffffff", card: "#ffffff", ink: "#111111" },
] as const;
export const FONTS = [
  { id: "modern", label: "Moderna", stack: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif' },
  { id: "serif", label: "Elegante", stack: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif' },
  { id: "geometric", label: "Geométrica", stack: '"Avenir Next", Avenir, Montserrat, "Century Gothic", "Segoe UI", sans-serif' },
  { id: "mono", label: "Técnica", stack: '"SF Mono", "JetBrains Mono", Menlo, Consolas, monospace' },
] as const;
export const LAYOUTS = [
  { id: "hero", label: "Capa de destaque", hint: "Foto grande com sua frase em cima" },
  { id: "gallery", label: "Galeria", hint: "Mosaico de fotos, estilo vitrine" },
] as const;
export const RADII = [
  { id: "round", label: "Arredondado", px: 20 },
  { id: "soft", label: "Suave", px: 12 },
  { id: "square", label: "Reto", px: 4 },
] as const;

export type SiteTheme = {
  theme: (typeof THEMES)[number]["id"];
  font: (typeof FONTS)[number]["id"];
  layout: (typeof LAYOUTS)[number]["id"];
  radius: (typeof RADII)[number]["id"];
  headline: string;
  tagline: string;
  cta: string;
  sections: { id: SectionId; visible: boolean }[];
};

export const DEFAULT_THEME: SiteTheme = {
  theme: "light",
  font: "modern",
  layout: "hero",
  radius: "round",
  headline: "",
  tagline: "",
  cta: "Agendar horário",
  sections: SITE_SECTIONS.map((s) => ({ id: s.id, visible: true })),
};

/** Lê o JSON salvo, completando o que faltar (e ignorando valores inválidos). */
export function parseTheme(raw: string | null | undefined): SiteTheme {
  let v: Partial<SiteTheme> = {};
  try {
    v = JSON.parse(raw || "{}");
  } catch {}
  const pick = <T extends { id: string }>(list: readonly T[], x: unknown, d: string) => (list.some((i) => i.id === x) ? (x as string) : d);
  const known = new Set<string>(SITE_SECTIONS.map((s) => s.id));
  const saved = Array.isArray(v.sections) ? v.sections.filter((s) => s && known.has(s.id)) : [];
  const sections = [...saved.map((s) => ({ id: s.id, visible: s.visible !== false })), ...SITE_SECTIONS.filter((s) => !saved.some((x) => x.id === s.id)).map((s) => ({ id: s.id, visible: true }))];
  return {
    theme: pick(THEMES, v.theme, DEFAULT_THEME.theme) as SiteTheme["theme"],
    font: pick(FONTS, v.font, DEFAULT_THEME.font) as SiteTheme["font"],
    layout: pick(LAYOUTS, v.layout, DEFAULT_THEME.layout) as SiteTheme["layout"],
    radius: pick(RADII, v.radius, DEFAULT_THEME.radius) as SiteTheme["radius"],
    headline: typeof v.headline === "string" ? v.headline.slice(0, 80) : "",
    tagline: typeof v.tagline === "string" ? v.tagline.slice(0, 160) : "",
    cta: typeof v.cta === "string" && v.cta.trim() ? v.cta.slice(0, 24) : DEFAULT_THEME.cta,
    sections,
  };
}
