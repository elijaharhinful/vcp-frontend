"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { COMMS_ROLES } from "@/lib/auth";
import { ORG_LEVELS } from "@/lib/enums";
import { ActionError, getActor, type Actor } from "@/server/actor";
import {
  createAccount,
  createOrganization,
  restoreAccount,
  revokeAccount,
  removeMembership,
  setAccountPassword,
  setMembership,
  switchOffice,
  updateOrganization,
} from "@/server/accounts";
import { approve, createDraft, deleteDraft, publish, requestApprovers, revoke, submitForApproval, updateDraft } from "@/server/comms";

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: (actor: Actor) => Promise<T>): Promise<ActionResult<T>> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: "Your session has ended. Sign in again." };
  try {
    const data = await fn(actor);
    revalidatePath("/communicator", "layout");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Check the form." };
    if (e instanceof Error && "body" in e) {
      // Better Auth APIError carries a readable message.
      const msg = (e as Error & { body?: { message?: string } }).body?.message;
      if (msg) return { ok: false, error: msg };
    }
    console.error(e);
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

const composeSchema = z.object({
  id: z.string().min(6).max(24).optional(),
  title: z.string().trim().min(3, "Give it a title of at least 3 characters.").max(140, "Keep the title under 140 characters."),
  format: z.enum(["TEXT", "IMAGE", "PDF"]),
  content: z
    .string()
    .trim()
    .min(10, "The message needs at least 10 characters.")
    .max(4000, "Keep the message under 4,000 characters."),
  then: z.enum(["save", "submit", "publish"]),
});

/** Save a draft, then optionally submit it for approval or publish it. Returns the ID. */
export async function composeAction(input: z.input<typeof composeSchema>) {
  return run(async (actor) => {
    const p = composeSchema.parse(input);
    const body = { title: p.title, format: p.format, canonicalContent: p.content };
    let id = p.id;
    if (id) await updateDraft(actor, id, body);
    else id = await createDraft(actor, body);
    if (p.then === "submit") await submitForApproval(actor, id);
    if (p.then === "publish") await publish(actor, id);
    return id;
  });
}

export async function submitAction(id: string) {
  return run((actor) => submitForApproval(actor, id).then(() => null));
}

export async function requestApproversAction(id: string, userIds: string[]) {
  return run((actor) => requestApprovers(actor, id, z.array(z.string().min(1).max(64)).max(50).parse(userIds)));
}

export async function approveAction(id: string) {
  return run((actor) => approve(actor, id).then(() => null));
}

export async function publishAction(id: string) {
  return run((actor) => publish(actor, id).then(() => null));
}

export async function revokeAction(id: string, reason: string) {
  return run(async (actor) => {
    const r = z.string().trim().min(5, "Say briefly why it is withdrawn (5 characters or more).").max(300).parse(reason);
    await revoke(actor, id, r);
    return null;
  });
}

// ---- Admin -------------------------------------------------------------------

const accountSchema = z.object({
  name: z.string().trim().min(2, "Enter the officer's full name.").max(120),
  phone: z
    .string()
    .trim()
    .transform((v) => {
      const d = v.replace(/\D/g, "");
      return d.startsWith("233") ? `+${d}` : `+233${d.replace(/^0/, "")}`;
    })
    .refine((v) => /^\+233\d{9}$/.test(v), "Enter a Ghana number with 9 digits after +233."),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email or leave it empty.")]).optional(),
  password: z.string().min(10, "The temporary password needs at least 10 characters.").max(128),
  orgId: z.string().min(1, "Choose an organisation."),
  commsRole: z.enum(COMMS_ROLES),
  isAdmin: z.boolean().optional(),
  isManager: z.boolean().optional(),
});

export async function createAccountAction(input: z.input<typeof accountSchema>) {
  return run(async (actor) => {
    const p = accountSchema.parse(input);
    return createAccount(actor, { ...p, email: p.email || null }, await headers());
  });
}

export async function revokeAccountAction(accountId: string, reason: string, withdraw: boolean) {
  return run((actor) => revokeAccount(actor, accountId, reason.trim(), withdraw === true));
}

export async function setAccountPasswordAction(accountId: string, newPassword: string) {
  return run((actor) => setAccountPassword(actor, accountId, newPassword));
}

export async function restoreAccountAction(accountId: string) {
  return run((actor) => restoreAccount(actor, accountId));
}

const orgSchema = z.object({
  name: z.string().trim().min(3, "Enter the organisation name.").max(160),
  level: z.enum(ORG_LEVELS),
  parentId: z.string().nullable(),
  jurisdictionLabel: z
    .string()
    .trim()
    .min(5, "Describe where its messages are valid, e.g. 'Valid for local constituency matters only.'")
    .max(200),
  approvalRequired: z.boolean(),
});

export async function createOrganizationAction(input: z.input<typeof orgSchema>) {
  return run(async (actor) => {
    const p = orgSchema.parse(input);
    const org = await createOrganization(actor, { ...p, parentId: p.parentId || null });
    return org.id;
  });
}

export async function updateOrganizationAction(id: string, input: z.input<typeof orgSchema>) {
  return run(async (actor) => {
    const p = orgSchema.parse(input);
    const org = await updateOrganization(actor, id, { ...p, parentId: p.parentId || null });
    return org.id;
  });
}

const membershipSchema = z.object({ accountId: z.string().min(1), orgId: z.string().min(1), isManager: z.boolean() });

export async function setMembershipAction(input: z.input<typeof membershipSchema>) {
  return run(async (actor) => {
    const p = membershipSchema.parse(input);
    await setMembership(actor, p.accountId, p.orgId, p.isManager);
    return null;
  });
}

export async function removeMembershipAction(accountId: string, orgId: string) {
  return run(async (actor) => {
    await removeMembership(actor, accountId, orgId);
    return null;
  });
}

export async function switchOfficeAction(orgId: string) {
  return run((actor) => switchOffice(actor, orgId));
}
export async function deleteDraftAction(id: string) {
  return run(async (actor) => {
    await deleteDraft(actor, id);
    return null;
  });
}