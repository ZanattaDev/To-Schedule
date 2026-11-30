import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

/** Foto da página pública (guardada como data URL). Cache longo: o id muda se a foto mudar. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const photo = await db.companyPhoto.findUnique({ where: { id: id.slice(0, 40) }, select: { data: true } });
  const m = photo?.data.match(/^data:(image\/(?:jpeg|webp|png));base64,(.+)$/);
  if (!m) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
