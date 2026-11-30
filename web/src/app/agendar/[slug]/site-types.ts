export type SiteService = { id: string; name: string; description: string | null; durationMin: number; priceCents: number; color: string; category: string | null; providerIds: string[] };
export type SiteProvider = { id: string; name: string; color: string; services: number };
import type { SiteTheme } from "@/lib/site-shared";

export type SiteInfo = {
  theme: SiteTheme;
  company: {
    name: string; logo: string | null; color: string; segment: string; phone: string | null; address: string | null; message: string | null;
    about: string | null; amenities: string[]; payments: string[]; instagram: string | null; facebook: string | null; tiktok: string | null;
  };
  window: { today: string; last: string; nowMin: number };
  hours: [number, number][][];
  photos: string[];
  rating: { avg: number | null; count: number };
  reviews: { id: string; rating: number; comment: string | null; author: string; date: string; service: string }[];
  plans: { id: string; name: string; priceCents: number; usesPerMonth: number | null; services: string[] }[];
  services: SiteService[];
  providers: SiteProvider[];
};
