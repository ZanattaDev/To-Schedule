import { z } from "zod";
import { apiRoute, json, limit, readBody, requireApiSession } from "@/lib/api";
import { joinSpace, leaveSpace, newInviteCode, spaceInfo } from "@/lib/personal-space";

/** Carteira de "Minhas finanças": quem participa e o código para chamar outra pessoa. */
export const GET = apiRoute(async () => {
  const session = await requireApiSession();
  return json(await spaceInfo(session.userId));
});

const joinSchema = z.object({ code: z.string().trim().min(4).max(12) });

/** Entrar na carteira de alguém com o código. */
export const POST = apiRoute(async (req) => {
  const session = await requireApiSession();
  await limit("space-join", session.userId, 10, 15 * 60_000);
  const { code } = await readBody(req, joinSchema);
  await joinSpace(session.userId, code);
  return json(await spaceInfo(session.userId));
});

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("leave") }),
  z.object({ action: z.literal("remove"), userId: z.string().max(40) }),
  z.object({ action: z.literal("new_code") }),
]);

export const PATCH = apiRoute(async (req) => {
  const session = await requireApiSession();
  const body = await readBody(req, patchSchema);
  if (body.action === "leave") await leaveSpace(session.userId);
  else if (body.action === "remove") await leaveSpace(session.userId, body.userId);
  else await newInviteCode(session.userId);
  return json(await spaceInfo(session.userId));
});
