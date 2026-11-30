"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, ImagePlus, Images, LayoutTemplate, Loader2, Palette, Star, Tags, Trash2, Type, Wallet } from "lucide-react";
import { api, apiGet, ApiClientError } from "@/lib/client-api";
import { AMENITIES, FONTS, LAYOUTS, MAX_PHOTOS, PAY_METHODS, RADII, SITE_SECTIONS, THEMES, type SiteTheme } from "@/lib/site-shared";
import { TsAlert } from "@/components/auth/fields";
import { Btn, Card, ColorPicker, Label, PInput } from "@/components/panel/kit";

type Data = {
  theme: SiteTheme;
  color: string;
  about: string; amenities: string[]; payments: string[]; instagram: string; facebook: string; tiktok: string;
  photos: { id: string; src: string }[];
  services: { id: string; name: string; category: string | null; color: string }[];
  reviews: { id: string; rating: number; comment: string | null; author: string; hidden: boolean; createdAt: string }[];
};

/** Reduz a foto no navegador (até 1600px, JPEG) para caber no limite. */
async function compress(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = bad;
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.width * scale);
    cv.height = Math.round(img.height * scale);
    cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
    for (const q of [0.82, 0.72, 0.6, 0.5]) {
      const data = cv.toDataURL("image/jpeg", q);
      if (data.length < 690 * 1024) return data;
    }
    throw new Error("Foto grande demais, tente outra");
  } finally {
    URL.revokeObjectURL(url);
  }
}

const SUGGESTED = ["Cabelo", "Barba", "Combos", "Sobrancelha", "Química", "Unhas", "Estética", "Depilação"];

export function SiteEditor({ link }: { link: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiGet<Data>("/api/company/site").then(setD).catch(() => {});
  }, []);
  if (!d) return <div className="h-48 animate-pulse rounded-2xl bg-zinc-100" />;
  const set = <K extends keyof Data>(k: K, v: Data[K]) => setD((x) => (x ? { ...x, [k]: v } : x));
  const toggle = (k: "amenities" | "payments", id: string) => set(k, d[k].includes(id) ? d[k].filter((x) => x !== id) : [...d[k], id]);

  async function save() {
    if (!d) return;
    setMsg(null);
    setSaving(true);
    try {
      await api("/api/company/site", { theme: d.theme, color: d.color, about: d.about, amenities: d.amenities, payments: d.payments, instagram: d.instagram, facebook: d.facebook, tiktok: d.tiktok, categories: d.services.map((s) => ({ id: s.id, category: s.category ?? "" })) }, "PUT");
      setMsg({ tone: "ok", text: "Página atualizada." });
    } catch (e) {
      setMsg({ tone: "danger", text: (e as ApiClientError).message });
    } finally {
      setSaving(false);
    }
  }

  async function upload(files: FileList | null) {
    if (!files?.length || !d) return;
    setMsg(null);
    setUploading(true);
    try {
      for (const f of [...files].slice(0, MAX_PHOTOS - d.photos.length)) {
        const data = await compress(f);
        const r = await api<{ id: string; src: string }>("/api/company/photos", { data });
        setD((x) => (x ? { ...x, photos: [...x.photos, r] } : x));
      }
    } catch (e) {
      setMsg({ tone: "danger", text: (e as Error).message });
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  }

  async function photoAction(id: string, action: "delete" | "cover") {
    try {
      if (action === "delete") await api(`/api/company/photos/${id}`, undefined, "DELETE");
      else await api(`/api/company/photos/${id}`, { action: "cover" }, "PATCH");
      setD((x) => {
        if (!x) return x;
        const rest = x.photos.filter((p) => p.id !== id);
        return { ...x, photos: action === "delete" ? rest : [x.photos.find((p) => p.id === id)!, ...rest] };
      });
    } catch (e) {
      setMsg({ tone: "danger", text: (e as ApiClientError).message });
    }
  }

  async function toggleReview(id: string, hidden: boolean) {
    await api(`/api/company/reviews/${id}`, { hidden }, "PATCH").catch(() => {});
    set("reviews", d!.reviews.map((r) => (r.id === id ? { ...r, hidden } : r)));
  }

  const setT = <K extends keyof SiteTheme>(k: K, v: SiteTheme[K]) => set("theme", { ...d.theme, [k]: v });
  const move = (i: number, dir: -1 | 1) => {
    const list = [...d.theme.sections];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setT("sections", list);
  };
  const avg = d.reviews.filter((r) => !r.hidden).reduce((t, r, _i, a) => t + r.rating / a.length, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 pt-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-zinc-900"><LayoutTemplate size={19} className="text-[var(--brand)]" /> Página do seu espaço</h2>
          <p className="text-sm text-zinc-500">O que o cliente vê no link: fotos, sobre, comodidades, horários, avaliações e o botão de agendar.</p>
        </div>
        <a href={link} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[var(--brand)] hover:underline">Ver página →</a>
      </div>

      {/* Aparência */}
      <Card className="space-y-6 p-6">
        <h3 className="flex items-center gap-2 font-semibold text-zinc-900"><Palette size={17} className="text-[var(--brand)]" /> Aparência da página</h3>
        <div>
          <Label>Tema</Label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {THEMES.map((th) => {
              const on = d.theme.theme === th.id;
              return (
                <button key={th.id} type="button" onClick={() => setT("theme", th.id)} className={`overflow-hidden rounded-2xl border-2 text-left transition ${on ? "border-[var(--brand)] shadow-[0_10px_24px_-14px_var(--brand)]" : "border-zinc-200 hover:border-zinc-300"}`}>
                  <div className="h-20 p-2.5" style={{ background: th.bg }}>
                    <div className="h-2 w-12 rounded-full" style={{ background: th.ink, opacity: 0.85 }} />
                    <div className="mt-1.5 h-1.5 w-8 rounded-full" style={{ background: th.ink, opacity: 0.35 }} />
                    <div className="mt-2.5 flex gap-1.5">
                      <div className="h-6 flex-1 rounded-md" style={{ background: th.card, border: `1px solid ${th.ink}22` }} />
                      <div className="h-6 w-10 rounded-md" style={{ background: d.color }} />
                    </div>
                  </div>
                  <p className="flex items-center justify-between px-3 py-2 text-xs font-bold text-zinc-800">{th.label}{on && <Check size={14} className="text-[var(--brand)]" />}</p>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <Label hint="botões, destaques e capa">Cor principal</Label>
          <ColorPicker value={d.color} onChange={(v) => set("color", v)} />
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <Label><span className="inline-flex items-center gap-1.5"><Type size={14} /> Fonte</span></Label>
            <div className="grid grid-cols-2 gap-2">
              {FONTS.map((f) => (
                <button key={f.id} type="button" onClick={() => setT("font", f.id)} className={`rounded-xl border px-3 py-2.5 text-left transition ${d.theme.font === f.id ? "border-[var(--brand)] bg-[var(--brand)]/[.06]" : "border-zinc-200 hover:border-zinc-300"}`}>
                  <span className="block text-xl font-bold text-zinc-900" style={{ fontFamily: f.stack }}>Aa</span>
                  <span className="text-xs text-zinc-500">{f.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <Label>Topo da página</Label>
              <div className="grid gap-2">
                {LAYOUTS.map((l) => (
                  <button key={l.id} type="button" onClick={() => setT("layout", l.id)} className={`rounded-xl border px-3 py-2.5 text-left transition ${d.theme.layout === l.id ? "border-[var(--brand)] bg-[var(--brand)]/[.06]" : "border-zinc-200 hover:border-zinc-300"}`}>
                    <span className="block text-sm font-bold text-zinc-900">{l.label}</span>
                    <span className="text-xs text-zinc-500">{l.hint}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>Cantos</Label>
              <div className="flex gap-2">
                {RADII.map((r) => (
                  <button key={r.id} type="button" onClick={() => setT("radius", r.id)} className={`flex flex-1 flex-col items-center gap-1.5 border px-2 py-2 text-xs font-semibold transition ${d.theme.radius === r.id ? "border-[var(--brand)] bg-[var(--brand)]/[.06] text-zinc-900" : "border-zinc-200 text-zinc-600"}`} style={{ borderRadius: Math.max(6, r.px * 0.6) }}>
                    <span className="h-5 w-8 border-2 border-current" style={{ borderRadius: r.px * 0.35 }} />{r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2"><Label hint="vazio = nome do espaço">Frase de destaque</Label><PInput value={d.theme.headline} maxLength={80} onChange={(e) => setT("headline", e.target.value)} placeholder="Ex.: Seu estilo, no seu tempo." /></label>
          <label className="block"><Label hint="vazio = endereço">Subtítulo</Label><PInput value={d.theme.tagline} maxLength={160} onChange={(e) => setT("tagline", e.target.value)} placeholder="Ex.: Barbearia clássica no Centro desde 2015" /></label>
          <label className="block"><Label>Texto do botão</Label><PInput value={d.theme.cta} maxLength={24} onChange={(e) => setT("cta", e.target.value)} placeholder="Agendar horário" /></label>
        </div>
        <div>
          <Label hint="mostrar, esconder e mudar a ordem">Seções da página</Label>
          <ul className="space-y-2">
            {d.theme.sections.map((sec, i) => (
              <li key={sec.id} className={`flex items-center gap-3 rounded-xl border border-zinc-200 px-3 py-2 ${sec.visible ? "" : "opacity-50"}`}>
                <span className="w-5 text-center text-xs font-bold text-zinc-400">{i + 1}</span>
                <span className="flex-1 text-sm font-semibold text-zinc-800">{SITE_SECTIONS.find((x) => x.id === sec.id)?.label}</span>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30" aria-label="Subir"><ArrowUp size={15} /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === d.theme.sections.length - 1} className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30" aria-label="Descer"><ArrowDown size={15} /></button>
                <button type="button" onClick={() => setT("sections", d.theme.sections.map((x) => (x.id === sec.id ? { ...x, visible: !x.visible } : x)))} className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100" aria-label={sec.visible ? "Esconder" : "Mostrar"}>{sec.visible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Btn onClick={save} loading={saving}><Check size={16} /> Salvar aparência</Btn>
          <a href={link} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[var(--brand)] hover:underline">Ver como ficou →</a>
        </div>
      </Card>

      <Card className="p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-semibold text-zinc-900"><Images size={17} className="text-[var(--brand)]" /> Fotos <span className="text-sm font-normal text-zinc-400">{d.photos.length}/{MAX_PHOTOS}</span></h3>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
          <Btn size="sm" variant="secondary" onClick={() => file.current?.click()} loading={uploading} disabled={d.photos.length >= MAX_PHOTOS}><ImagePlus size={15} /> Adicionar</Btn>
        </div>
        {d.photos.length === 0 ? (
          <button onClick={() => file.current?.click()} className="grid h-36 w-full place-items-center rounded-2xl border-2 border-dashed border-zinc-200 text-sm text-zinc-500 hover:border-[var(--brand)]/50">
            <span className="flex flex-col items-center gap-2">{uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />} Fachada, ambiente, cortes… a primeira vira a capa</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {d.photos.map((p, i) => (
              <div key={p.id} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-zinc-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt="" className="size-full object-cover" />
                {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">Capa</span>}
                <div className="absolute inset-x-2 bottom-2 flex gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  {i > 0 && <button onClick={() => photoAction(p.id, "cover")} className="flex-1 rounded-lg bg-white/90 px-2 py-1 text-[11px] font-bold text-zinc-800">Usar de capa</button>}
                  <button onClick={() => photoAction(p.id, "delete")} className="rounded-lg bg-white/90 p-1.5 text-red-600" aria-label="Apagar foto"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-5 p-6">
        <label className="block">
          <Label hint={`${d.about.length}/1500`}>Sobre o espaço</Label>
          <textarea value={d.about} onChange={(e) => set("about", e.target.value.slice(0, 1500))} rows={4} placeholder="Conte a história do lugar, o estilo de atendimento, o que torna a experiência única…" className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10" />
        </label>
        <div>
          <Label>Comodidades</Label>
          <div className="flex flex-wrap gap-2">
            {AMENITIES.map((a) => (
              <button key={a.id} type="button" onClick={() => toggle("amenities", a.id)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${d.amenities.includes(a.id) ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}>{a.label}</button>
            ))}
          </div>
        </div>
        <div>
          <Label><span className="inline-flex items-center gap-1.5"><Wallet size={14} /> Formas de pagamento</span></Label>
          <div className="flex flex-wrap gap-2">
            {PAY_METHODS.map((a) => (
              <button key={a.id} type="button" onClick={() => toggle("payments", a.id)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${d.payments.includes(a.id) ? "border-transparent bg-[var(--brand)] text-[var(--brand-ink)]" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}>{a.label}</button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block"><Label>Instagram</Label><PInput value={d.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@seuespaco" /></label>
          <label className="block"><Label>Facebook</Label><PInput value={d.facebook} onChange={(e) => set("facebook", e.target.value)} placeholder="seuespaco" /></label>
          <label className="block"><Label>TikTok</Label><PInput value={d.tiktok} onChange={(e) => set("tiktok", e.target.value)} placeholder="@seuespaco" /></label>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="mb-1 flex items-center gap-2 font-semibold text-zinc-900"><Tags size={17} className="text-[var(--brand)]" /> Categorias dos serviços</h3>
        <p className="mb-4 text-sm text-zinc-500">Agrupam os serviços na página (ex.: Cabelo, Barba, Combos).</p>
        <datalist id="cats">{[...new Set([...SUGGESTED, ...d.services.map((s) => s.category).filter(Boolean)])].map((c) => <option key={c!} value={c!} />)}</datalist>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {d.services.map((s) => (
            <li key={s.id} className="flex items-center gap-2 rounded-xl border border-zinc-100 bg-zinc-50/60 px-3 py-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-800">{s.name}</span>
              <input list="cats" value={s.category ?? ""} onChange={(e) => set("services", d.services.map((x) => (x.id === s.id ? { ...x, category: e.target.value.slice(0, 30) } : x)))} placeholder="Categoria" className="h-9 w-32 rounded-lg border border-zinc-200 bg-white px-2 text-sm outline-none focus:border-[var(--brand)]" />
            </li>
          ))}
        </ul>
      </Card>

      {msg && <TsAlert tone={msg.tone}>{msg.text}</TsAlert>}
      <Btn onClick={save} loading={saving}><Check size={16} /> Salvar página</Btn>

      <Card className="p-6">
        <h3 className="mb-1 flex items-center gap-2 font-semibold text-zinc-900"><Star size={17} className="text-amber-500" /> Avaliações {d.reviews.length > 0 && <span className="text-sm font-normal text-zinc-500">· média {avg.toFixed(1).replace(".", ",")}</span>}</h3>
        <p className="mb-4 text-sm text-zinc-500">Na agenda, em um atendimento concluído, use “Pedir avaliação no WhatsApp”. Você pode esconder uma avaliação da página.</p>
        {d.reviews.length === 0 ? (
          <p className="rounded-xl bg-zinc-50 p-4 text-center text-sm text-zinc-500">Nenhuma avaliação ainda.</p>
        ) : (
          <ul className="space-y-2">
            {d.reviews.map((r) => (
              <li key={r.id} className={`flex items-start gap-3 rounded-xl border border-zinc-100 p-3 ${r.hidden ? "opacity-50" : ""}`}>
                <span className="flex shrink-0 gap-0.5 pt-0.5">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={13} className={r.rating >= n ? "fill-amber-400 text-amber-400" : "fill-zinc-200 text-zinc-200"} />)}</span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold text-zinc-900">{r.author} <span className="font-normal text-zinc-400">· {r.createdAt.split("-").reverse().join("/")}</span></p>
                  {r.comment && <p className="text-zinc-600">{r.comment}</p>}
                </div>
                <button onClick={() => toggleReview(r.id, !r.hidden)} className="shrink-0 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100" aria-label={r.hidden ? "Mostrar" : "Esconder"}>{r.hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
