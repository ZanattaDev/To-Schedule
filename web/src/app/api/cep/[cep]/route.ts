import { apiRoute, ApiError, json, limit, requireApiSession } from "@/lib/api";

type Address = { zipCode: string; street: string; district: string; city: string; state: string };

async function viaCep(cep: string): Promise<Address | null> {
  const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(4000), next: { revalidate: 86_400 } });
  if (!r.ok) return null;
  const d = (await r.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
  if (d.erro || !d.localidade) return null;
  return { zipCode: cep, street: d.logradouro ?? "", district: d.bairro ?? "", city: d.localidade, state: d.uf ?? "" };
}

async function brasilApi(cep: string): Promise<Address | null> {
  const r = await fetch(`https://brasilapi.com.br/api/cep/v1/${cep}`, { signal: AbortSignal.timeout(4000), next: { revalidate: 86_400 } });
  if (!r.ok) return null;
  const d = (await r.json()) as { street?: string; neighborhood?: string; city?: string; state?: string };
  if (!d.city) return null;
  return { zipCode: cep, street: d.street ?? "", district: d.neighborhood ?? "", city: d.city, state: d.state ?? "" };
}

/**
 * Endereço a partir do CEP. Consultado pelo servidor (o navegador não fala com sites de fora — CSP),
 * só para quem está logado e com limite, para não virar um proxy aberto.
 */
export const GET = apiRoute(async (_req, { params }) => {
  const session = await requireApiSession();
  await limit("cep", session.userId, 30, 60_000);
  const cep = (await params).cep.replace(/\D/g, "");
  if (cep.length !== 8) throw new ApiError(400, "CEP deve ter 8 números");
  const found = (await viaCep(cep).catch(() => null)) ?? (await brasilApi(cep).catch(() => null));
  if (!found) throw new ApiError(404, "CEP não encontrado. Preencha o endereço à mão.");
  return json(found);
});
