import { z } from "zod";
import { apiRoute, json, readBody, requireApiMembership } from "@/lib/api";
import { assertCrm, findClient } from "@/lib/crm";
import { db } from "@/lib/db";

const schema = z.object({ text: z.string().trim().min(1, "Escreva algo").max(1000) });

export const POST = apiRoute(async (req, { params }) => {
  const { id } = await params;
  const { membership, company } = await requireApiMembership();
  assertCrm(membership);
  await findClient(company.id, id);
  const { text } = await readBody(req, schema);
  const note = await db.clientNote.create({ data: { clientId: id, authorId: membership.id, text } });
  return json({ ok: true, id: note.id }, 201);
});
