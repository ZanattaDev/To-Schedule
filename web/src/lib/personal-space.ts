import "server-only";
import { randomInt } from "node:crypto";
import { ApiError } from "./api";
import { db } from "./db";

/** Pessoas na mesma carteira sem pagar nada. Mais que isso: vagas extras liberadas pelo admin. */
export const FREE_SEATS = 2;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function newCode() {
  for (;;) {
    const code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    if (!(await db.personalSpace.findUnique({ where: { inviteCode: code } }))) return code;
  }
}

/** Liga os lançamentos antigos (de antes da carteira existir) à carteira atual da pessoa. */
async function adopt(userId: string, spaceId: string) {
  await db.$transaction([
    db.personalTransaction.updateMany({ where: { userId, spaceId: null }, data: { spaceId } }),
    db.personalGoal.updateMany({ where: { userId, spaceId: null }, data: { spaceId } }),
    db.personalBudget.updateMany({ where: { userId, spaceId: null }, data: { spaceId } }),
  ]);
}

/** Carteira da pessoa (cria na primeira vez). */
export async function ensureSpace(userId: string) {
  const member = await db.personalSpaceMember.findUnique({ where: { userId } });
  if (member) {
    await adopt(userId, member.spaceId);
    return member.spaceId;
  }
  const space = await db.personalSpace.create({
    data: { ownerId: userId, inviteCode: await newCode(), members: { create: { userId, role: "OWNER" } } },
  });
  await adopt(userId, space.id);
  return space.id;
}

export async function spaceInfo(userId: string) {
  const spaceId = await ensureSpace(userId);
  const space = await db.personalSpace.findUniqueOrThrow({
    where: { id: spaceId },
    include: { members: { include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } } },
  });
  const me = space.members.find((m) => m.userId === userId)!;
  return {
    id: space.id,
    inviteCode: space.inviteCode,
    seats: FREE_SEATS + space.extraSeats,
    extraSeats: space.extraSeats,
    isOwner: me.role === "OWNER",
    members: space.members.map((m) => ({ id: m.userId, name: m.user.name, email: m.user.email, role: m.role, me: m.userId === userId })),
  };
}

/** Entrar na carteira de outra pessoa pelo código. Os lançamentos de quem entra vão junto. */
export async function joinSpace(userId: string, code: string) {
  const target = await db.personalSpace.findUnique({ where: { inviteCode: code.trim().toUpperCase() }, include: { members: true } });
  if (!target) throw new ApiError(404, "Código não encontrado");
  if (target.members.some((m) => m.userId === userId)) throw new ApiError(409, "Você já está nessa carteira");
  if (target.members.length >= FREE_SEATS + target.extraSeats) {
    throw new ApiError(402, `Essa carteira já tem ${target.members.length} pessoas. Para incluir mais, o dono precisa liberar vagas extras (plano pago).`);
  }
  const currentId = await ensureSpace(userId);
  const others = await db.personalSpaceMember.count({ where: { spaceId: currentId, userId: { not: userId } } });
  if (others > 0) throw new ApiError(409, "Saia da carteira compartilhada atual antes de entrar em outra");

  // orçamento da mesma categoria nas duas: fica o da carteira de destino
  const targetCats = (await db.personalBudget.findMany({ where: { spaceId: target.id }, select: { category: true } })).map((b) => b.category);
  await db.$transaction([
    db.personalBudget.deleteMany({ where: { spaceId: currentId, category: { in: targetCats } } }),
    db.personalBudget.updateMany({ where: { spaceId: currentId }, data: { spaceId: target.id } }),
    db.personalTransaction.updateMany({ where: { spaceId: currentId }, data: { spaceId: target.id } }),
    db.personalGoal.updateMany({ where: { spaceId: currentId }, data: { spaceId: target.id } }),
    db.personalSpace.delete({ where: { id: currentId } }),
    db.personalSpaceMember.create({ data: { spaceId: target.id, userId, role: "MEMBER" } }),
  ]);
}

/** Sair (ou o dono remover alguém). O histórico lançado fica na carteira compartilhada. */
export async function leaveSpace(userId: string, removeUserId = userId) {
  const me = await db.personalSpaceMember.findUnique({ where: { userId } });
  if (!me) throw new ApiError(404, "Carteira não encontrada");
  const target = await db.personalSpaceMember.findUnique({ where: { userId: removeUserId } });
  if (!target || target.spaceId !== me.spaceId) throw new ApiError(404, "Pessoa não está na sua carteira");
  if (removeUserId !== userId && me.role !== "OWNER") throw new ApiError(403, "Só quem criou a carteira remove pessoas");
  const count = await db.personalSpaceMember.count({ where: { spaceId: me.spaceId } });
  if (count <= 1) throw new ApiError(409, "Você é a única pessoa nessa carteira");

  await db.$transaction(async (tx) => {
    await tx.personalSpaceMember.delete({ where: { userId: removeUserId } });
    if (target.role === "OWNER") {
      const next = await tx.personalSpaceMember.findFirst({ where: { spaceId: me.spaceId }, orderBy: { createdAt: "asc" } });
      if (next) {
        await tx.personalSpaceMember.update({ where: { id: next.id }, data: { role: "OWNER" } });
        await tx.personalSpace.update({ where: { id: me.spaceId }, data: { ownerId: next.userId } });
      }
    }
  });
  // quem saiu começa uma carteira nova, vazia
  await ensureSpace(removeUserId);
}

export async function newInviteCode(userId: string) {
  const me = await db.personalSpaceMember.findUnique({ where: { userId } });
  if (!me || me.role !== "OWNER") throw new ApiError(403, "Só quem criou a carteira troca o código");
  await db.personalSpace.update({ where: { id: me.spaceId }, data: { inviteCode: await newCode() } });
}
