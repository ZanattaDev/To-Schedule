import { apiRoute, ApiError, json, requireApiMembership } from "@/lib/api";
import { assertCrm, findClient } from "@/lib/crm";
import { db } from "@/lib/db";

/** Cada um apaga a própria anotação; o dono apaga qualquer uma. */
export const DELETE = apiRoute(async (_req, { params }) => {
  const { id, noteId } = await params;
  const { membership, company } = await requireApiMembership();
  assertCrm(membership);
  await findClient(company.id, id);
  const note = await db.clientNote.findFirst({ where: { id: noteId, clientId: id } });
  if (!note) throw new ApiError(404, "Anotação não encontrada");
  if (note.authorId !== membership.id && membership.role !== "OWNER") throw new ApiError(403, "Só quem escreveu (ou o dono) pode apagar");
  await db.clientNote.delete({ where: { id: noteId } });
  return json({ ok: true });
});
