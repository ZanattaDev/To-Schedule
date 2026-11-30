"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMembership, requireUser } from "@/lib/auth";
import { isValidCnpj, isValidCpf, onlyDigits } from "@/lib/documents";
import { DEFAULT_PERMISSIONS, PERMISSIONS, type Role } from "@/lib/permissions";
import { SEGMENTS } from "@/lib/segments";
import { TRIAL_DAYS } from "@/lib/plan";
import { SEGMENT_PRESETS } from "@/lib/modules";
import type { SegmentId } from "@/lib/segments";
import { setActiveCompany } from "@/lib/session";
import { fieldErrorsFrom, formValues, type FormState } from "./types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function generateInviteCode() {
  for (;;) {
    const code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
    if (!(await db.company.findUnique({ where: { inviteCode: code } }))) return code;
  }
}

const optional = z
  .string()
  .trim()
  .transform((v) => v || null);

const companySchema = z
  .object({
    segment: z.enum(SEGMENTS.map((s) => s.id) as [string, ...string[]], "Escolha o tipo do seu negócio"),
    documentType: z.enum(["CPF", "CNPJ"]),
    document: z.string().transform(onlyDigits),
    legalName: z.string().trim().min(2, "Informe o nome"),
    displayName: z.string().trim().min(2, "Informe o nome que aparece para os clientes"),
    phone: optional.transform((v) => (v ? onlyDigits(v) : null)),
    email: optional,
    zipCode: optional.transform((v) => (v ? onlyDigits(v) : null)),
    address: optional,
    addressNumber: z.string().trim().max(20).optional().transform((v) => v || null),
    district: z.string().trim().max(80).optional().transform((v) => v || null),
    city: optional,
    state: optional.transform((v) => v?.toUpperCase().slice(0, 2) ?? null),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida"),
  })
  .superRefine((d, ctx) => {
    const ok = d.documentType === "CPF" ? isValidCpf(d.document) : isValidCnpj(d.document);
    if (!ok) ctx.addIssue({ code: "custom", path: ["document"], message: `${d.documentType} inválido` });
  });

const COMPANY_FIELDS = [
  "segment", "documentType", "document", "legalName", "displayName", "phone",
  "email", "zipCode", "address", "addressNumber", "district", "city", "state", "primaryColor",
];

export async function createCompany(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = formValues(formData, COMPANY_FIELDS);
  const parsed = companySchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues), values };

  if (await db.company.findUnique({ where: { document: parsed.data.document } })) {
    return {
      fieldErrors: {
        document: "Já existe uma empresa com este documento. Peça o código de convite ao responsável.",
      },
      values,
    };
  }

  const preset = SEGMENT_PRESETS[parsed.data.segment as SegmentId] ?? SEGMENT_PRESETS.OUTRO;
  const company = await db.company.create({
    data: {
      ...parsed.data,
      // já nasce configurada para o tipo de negócio (módulos e serviços mais comuns)
      modules: preset.modules.join(","),
      inviteCode: await generateInviteCode(),
      // toda empresa nova começa com o Pro liberado por 30 dias (teste grátis)
      plan: "PRO",
      planSince: new Date(),
      planUntil: new Date(Date.now() + TRIAL_DAYS * 86_400_000),
      memberships: {
        create: {
          userId: user.id,
          role: "OWNER",
          status: "ACTIVE",
          color: "#0e9f8e",
          permissions: DEFAULT_PERMISSIONS.OWNER.join(","),
          // em barbearia/salão o dono quase sempre atende também
          isProvider: true,
        },
      },
    },
    include: { memberships: { select: { id: true } } },
  });
  const ownerId = company.memberships[0]?.id;
  for (const svc of preset.services) {
    await db.service.create({
      data: { ...svc, companyId: company.id, ...(ownerId ? { providers: { create: { membershipId: ownerId } } } : {}) },
    });
  }
  await setActiveCompany(company.id);
  redirect("/painel");
}

export async function updateCompany(_: FormState, formData: FormData): Promise<FormState> {
  const { company } = await requireMembership("empresa");
  const values = formValues(formData, COMPANY_FIELDS);
  const parsed = companySchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues), values };

  const clash = await db.company.findUnique({ where: { document: parsed.data.document } });
  if (clash && clash.id !== company.id) {
    return { fieldErrors: { document: "Documento já usado por outra empresa" }, values };
  }

  let logo: string | null | undefined;
  const file = formData.get("logo");
  if (formData.get("removeLogo") === "on") {
    logo = null;
  } else if (file instanceof File && file.size > 0) {
    if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(file.type)) {
      return { fieldErrors: { logo: "Use PNG, JPG, WEBP ou SVG" }, values };
    }
    if (file.size > 500 * 1024) return { fieldErrors: { logo: "A logo deve ter no máximo 500 KB" }, values };
    logo = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  }

  await db.company.update({ where: { id: company.id }, data: { ...parsed.data, logo } });
  revalidatePath("/painel", "layout");
  return { success: "Dados da empresa salvos", values };
}

export async function lookupInvite(_: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const company = await db.company.findUnique({ where: { inviteCode: code } });
  if (!company) return { error: "Código não encontrado. Confira com o responsável da empresa.", values: { code } };
  return { values: { code, companyName: company.displayName, segment: company.segment } };
}

export async function requestJoin(formData: FormData) {
  const user = await requireUser();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const company = await db.company.findUnique({ where: { inviteCode: code } });
  if (!company) redirect("/onboarding/entrar");

  const existing = user.memberships.find((m) => m.companyId === company.id);
  if (existing?.status === "ACTIVE") {
    await setActiveCompany(company.id);
    redirect("/painel");
  }

  // Quem foi recusado pode pedir de novo.
  await db.membership.upsert({
    where: { userId_companyId: { userId: user.id, companyId: company.id } },
    update: { status: "PENDING" },
    create: {
      userId: user.id,
      companyId: company.id,
      role: "PROFESSIONAL",
      status: "PENDING",
      color: ["#e0821e", "#2f7fd1", "#e0457b", "#18a058", "#ff9f7f", "#334155"][randomInt(6)],
      permissions: DEFAULT_PERMISSIONS.PROFESSIONAL.join(","),
    },
  });
  redirect("/onboarding");
}

export async function switchCompany(formData: FormData) {
  const user = await requireUser();
  const companyId = String(formData.get("companyId"));
  if (user.memberships.some((m) => m.companyId === companyId && m.status === "ACTIVE")) {
    await setActiveCompany(companyId);
  }
  redirect("/painel");
}

// ---------- Equipe ----------

async function memberOfMyCompany(membershipId: string) {
  const ctx = await requireMembership("equipe");
  const target = await db.membership.findUnique({ where: { id: membershipId } });
  if (!target || target.companyId !== ctx.company.id) throw new Error("Membro não encontrado");
  return { ...ctx, target };
}

const roleSchema = z.enum(["OWNER", "RECEPTION", "PROFESSIONAL"]);

export async function approveMember(formData: FormData) {
  const { target } = await memberOfMyCompany(String(formData.get("membershipId")));
  const role = roleSchema.parse(formData.get("role")) as Role;
  await db.membership.update({
    where: { id: target.id },
    data: { status: "ACTIVE", role, permissions: DEFAULT_PERMISSIONS[role].join(","), isProvider: role === "PROFESSIONAL" },
  });
  revalidatePath("/painel/equipe");
}

export async function rejectMember(formData: FormData) {
  const { target } = await memberOfMyCompany(String(formData.get("membershipId")));
  await db.membership.update({ where: { id: target.id }, data: { status: "REJECTED" } });
  revalidatePath("/painel/equipe");
}

export async function updateMember(formData: FormData) {
  const { target, membership, company } = await memberOfMyCompany(String(formData.get("membershipId")));
  const role = roleSchema.parse(formData.get("role")) as Role;
  // Só o dono mexe em outro dono ou promove alguém a dono.
  if ((role === "OWNER" || target.role === "OWNER") && membership.role !== "OWNER") return;
  if (target.role === "OWNER" && role !== "OWNER" && (await ownerCount(company.id)) <= 1) return;

  const valid = new Set<string>(PERMISSIONS.map((p) => p.id));
  const permissions =
    role === "OWNER"
      ? DEFAULT_PERMISSIONS.OWNER
      : formData.getAll("permissions").map(String).filter((p) => valid.has(p));
  await db.membership.update({
    where: { id: target.id },
    data: { role, permissions: permissions.join(",") },
  });
  revalidatePath("/painel/equipe");
}

export async function removeMember(formData: FormData) {
  const { target, membership, company } = await memberOfMyCompany(String(formData.get("membershipId")));
  if (target.role === "OWNER" && (membership.role !== "OWNER" || (await ownerCount(company.id)) <= 1)) return;
  await db.membership.delete({ where: { id: target.id } });
  revalidatePath("/painel/equipe");
}

export async function regenerateInviteCode() {
  const { company } = await requireMembership("equipe");
  await db.company.update({ where: { id: company.id }, data: { inviteCode: await generateInviteCode() } });
  revalidatePath("/painel/equipe");
}

async function ownerCount(companyId: string) {
  return db.membership.count({ where: { companyId, role: "OWNER", status: "ACTIVE" } });
}
