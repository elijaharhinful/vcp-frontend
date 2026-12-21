import { headers } from "next/headers";
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { auditLog, communications, organizations } from "@/db/domain-schema";
import { auth, type CommsRole } from "@/lib/auth";
import { canBeParent, type OrgLevel } from "@/lib/enums";
import { ActionError, type Actor } from "./actor";
import { logAudit } from "./audit";
import { revalidateVerify } from "./revalidate";

// ---- Organizations ---------------------------------------------------------

export async function listOrganizations() {
  return db.select().from(organizations).orderBy(asc(organizations.level), asc(organizations.name));
}

// Organisations with their officer and message counts, for the admin table.
export async function listOrganizationsWithCounts() {
  const [orgs, officers, comms] = await Promise.all([
    listOrganizations(),
    db.select({ orgId: user.orgId, n: count() }).from(user).groupBy(user.orgId),
    db
      .select({ orgId: communications.orgId, status: communications.status, n: count() })
      .from(communications)
      .groupBy(communications.orgId, communications.status),
  ]);
  const byId = new Map(orgs.map((o) => [o.id, o.name]));
  return orgs.map((o) => ({
    ...o,
    parentName: o.parentId ? (byId.get(o.parentId) ?? null) : null,
    officers: officers.find((x) => x.orgId === o.id)?.n ?? 0,
    published: comms.filter((c) => c.orgId === o.id && c.status === "PUBLISHED").reduce((a, c) => a + c.n, 0),
    total: comms.filter((c) => c.orgId === o.id).reduce((a, c) => a + c.n, 0),
  }));
}

export async function createOrganization(
  actor: Actor,
  input: {
    name: string;
    level: OrgLevel;
    parentId: string | null;
    jurisdictionLabel: string;
    approvalRequired: boolean;
  },
) {
  if (!actor.isAdmin) throw new ActionError("Admins only.", "FORBIDDEN");
  await checkParent(input.level, input.parentId, null);
  const [org] = await db.insert(organizations).values(input).returning();
  await logAudit({ action: "ORG_CREATED", actorId: actor.id, metadata: { orgId: org.id, name: org.name } });
  return org;
}

// A parent must sit higher in the structure, and an office can never end up
// under itself or one of its own sub-offices.
async function checkParent(level: OrgLevel, parentId: string | null, selfId: string | null) {
  if (level === "HQ") {
    if (parentId) throw new ActionError("National HQ sits at the top and has no parent.", "BAD_REQUEST");
    return;
  }
  if (!parentId) throw new ActionError("Choose the office this one sits under.", "BAD_REQUEST");
  const parent = await getOrganization(parentId);
  if (!parent) throw new ActionError("That parent office no longer exists.", "BAD_REQUEST");
  if (!canBeParent(parent.level, level)) throw new ActionError("That parent sits at the wrong level for this office.", "BAD_REQUEST");
  if (selfId) {
    const below = await db.execute<{ id: string }>(sql`
      with recursive t(id) as (
        select ${selfId}::text
        union all
        select o.id from ${organizations} o join t on o.parent_id = t.id
      )
      select id from t`);
    if (below.rows.some((r) => r.id === parentId)) {
      throw new ActionError("An office cannot sit under itself or one of its own sub-offices.", "BAD_REQUEST");
    }
  }
}

export async function updateOrganization(
  actor: Actor,
  id: string,
  input: {
    name: string;
    level: OrgLevel;
    parentId: string | null;
    jurisdictionLabel: string;
    approvalRequired: boolean;
  },
) {
  if (!actor.isAdmin) throw new ActionError("Admins only.", "FORBIDDEN");
  const before = await getOrganization(id);
  if (!before) throw new ActionError("Organisation not found.", "NOT_FOUND");
  await checkParent(input.level, input.parentId, id);
  const [org] = await db.update(organizations).set(input).where(eq(organizations.id, id)).returning();
  // An officer's role follows their office's level.
  if (before.level !== input.level) {
    await db.update(user).set({ commsRole: input.level }).where(eq(user.orgId, id));
  }
  const changed = (Object.keys(input) as (keyof typeof input)[]).filter((k) => before[k] !== input[k]);
  await logAudit({ action: "ORG_UPDATED", actorId: actor.id, metadata: { orgId: id, name: org.name, changed } });
  // The public result reads the issuer name and scope live, so refresh them.
  if (before.name !== org.name || before.jurisdictionLabel !== org.jurisdictionLabel) {
    const published = await db
      .select({ id: communications.id })
      .from(communications)
      .where(and(eq(communications.orgId, id), inArray(communications.status, ["PUBLISHED", "REVOKED"])));
    for (const c of published) revalidateVerify(c.id);
  }
  return org;
}

// ---- Accounts --------------------------------------------------------------

// Officers without an email still need one internally; this address is never
// mailed and cannot collide with a real domain (.invalid is reserved).
export function placeholderEmail(phone: string): string {
  return `${phone.replace(/\D/g, "")}@officers.npp-verify.invalid`;
}

export async function createAccount(
  actor: Actor | null,
  input: {
    name: string;
    phone: string;
    email?: string | null;
    password: string;
    orgId: string;
    commsRole: CommsRole;
    isAdmin?: boolean;
  },
  // Seeding runs without a request, so no session headers are passed.
  reqHeaders?: Headers,
) {
  if (actor && !actor.isAdmin) throw new ActionError("Admins only.", "FORBIDDEN");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, input.orgId));
  if (!org) throw new ActionError("Organization not found.", "NOT_FOUND");
  const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.phoneNumber, input.phone));
  if (taken) throw new ActionError("An account with this phone number already exists.");

  const created = await auth.api.createUser({
    body: {
      name: input.name,
      email: input.email || placeholderEmail(input.phone),
      password: input.password,
      role: input.isAdmin ? "admin" : "user",
    },
    headers: reqHeaders,
  });
  // Privileged fields are set server-side only (they are input:false).
  await db
    .update(user)
    .set({
      phoneNumber: input.phone,
      phoneNumberVerified: true,
      orgId: input.orgId,
      commsRole: input.commsRole,
    })
    .where(eq(user.id, created.user.id));
  await logAudit({
    action: "ACCOUNT_CREATED",
    actorId: actor?.id ?? null,
    metadata: { targetAccountId: created.user.id, orgId: input.orgId },
  });
  return created.user.id;
}

export interface AccountListParams {
  q?: string;
  orgId?: string;
  status?: ("ACTIVE" | "REVOKED")[];
  role?: string[];
  sort?: "name" | "createdAt";
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export async function listAccounts(actor: Actor, p: AccountListParams) {
  if (!actor.isAdmin) throw new ActionError("Admins only.", "FORBIDDEN");
  const page = Math.max(1, p.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, p.pageSize ?? 20));
  const filters: (SQL | undefined)[] = [];
  if (p.q?.trim()) {
    const term = `%${p.q.trim()}%`;
    filters.push(or(ilike(user.name, term), ilike(user.phoneNumber, term), ilike(user.email, term)));
  }
  if (p.orgId) filters.push(eq(user.orgId, p.orgId));
  if (p.status?.length === 1) filters.push(eq(user.banned, p.status[0] === "REVOKED"));
  if (p.role?.length) filters.push(inArray(user.commsRole, p.role));
  const where = and(...filters);
  const sortCol = p.sort === "name" ? user.name : user.createdAt;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        phone: user.phoneNumber,
        email: user.email,
        role: user.role,
        commsRole: user.commsRole,
        banned: user.banned,
        twoFactorEnabled: user.twoFactorEnabled,
        createdAt: user.createdAt,
        orgName: organizations.name,
        publishedCount: sql<number>`(select count(*)::int from ${communications} where ${communications.authorId} = ${user.id} and ${communications.status} = 'PUBLISHED')`,
      })
      .from(user)
      .leftJoin(organizations, eq(organizations.id, user.orgId))
      .where(where)
      .orderBy(p.dir === "asc" ? asc(sortCol) : desc(sortCol))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(user).where(where),
  ]);
  return {
    rows: rows.map((r) => ({
      ...r,
      email: r.email?.endsWith(".invalid") ? null : r.email,
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// FR-22: immediate revocation. Banning ends every session at once. When
// `withdraw` is set (the default: a compromised account is the common case),
// the account's published communications are also flagged REVOKED so its past
// output stops verifying. An officer who simply left keeps theirs valid.
export async function revokeAccount(actor: Actor, accountId: string, reason: string, withdraw = true) {
  if (!actor.isAdmin) throw new ActionError("Admins only.", "FORBIDDEN");
  if (accountId === actor.id) throw new ActionError("You can't revoke your own account.");
  await auth.api.banUser({
    body: { userId: accountId, banReason: reason || "Revoked by admin" },
    headers: await headers(),
  });
  const flagged = withdraw
    ? await db
        .update(communications)
        .set({ status: "REVOKED" })
        .where(and(eq(communications.authorId, accountId), eq(communications.status, "PUBLISHED")))
        .returning({ id: communications.id })
    : [];
  // One entry per withdrawn message, so its public result can say why.
  await Promise.all(
    flagged.map((c) =>
      logAudit({
        action: "REVOKED",
        actorId: actor.id,
        communicationId: c.id,
        metadata: { reason: "The issuing officer's account was revoked.", cascade: true },
      }),
    ),
  );
  for (const c of flagged) revalidateVerify(c.id);
  await logAudit({
    action: "ACCOUNT_DISABLED",
    actorId: actor.id,
    metadata: { targetAccountId: accountId, withdrawPublished: withdraw, communicationsFlagged: flagged.length, reason },
  });
  return flagged.length;
}

// Undo a revocation: the officer can sign in again with their old password
// (and authenticator, if they had one). Messages withdrawn when the account was
// revoked stay withdrawn: a result page that flips back to genuine would
// confuse anyone who already checked it. The officer can issue them again.
export async function restoreAccount(actor: Actor, accountId: string) {
  if (!actor.isAdmin) throw new ActionError("Admins only.", "FORBIDDEN");
  const [target] = await db.select({ banned: user.banned }).from(user).where(eq(user.id, accountId));
  if (!target) throw new ActionError("Account not found.", "NOT_FOUND");
  if (!target.banned) throw new ActionError("This account is already active.");
  await auth.api.unbanUser({ body: { userId: accountId }, headers: await headers() });
  await logAudit({ action: "ACCOUNT_RESTORED", actorId: actor.id, metadata: { targetAccountId: accountId } });
}

// For an officer who forgot their password (sign-in is by phone, so there is
// no email reset). Every session they had is ended, so whoever held the old
// password is signed out too. The admin tells them the new one in person.
export async function setAccountPassword(actor: Actor, accountId: string, newPassword: string) {
  if (!actor.isAdmin) throw new ActionError("Admins only.", "FORBIDDEN");
  if (accountId === actor.id) throw new ActionError("Change your own password on your Profile page.");
  if (newPassword.length < 10) throw new ActionError("Use at least 10 characters.");
  const h = await headers();
  await auth.api.setUserPassword({ body: { userId: accountId, newPassword }, headers: h });
  await auth.api.revokeUserSessions({ body: { userId: accountId }, headers: h });
  await logAudit({ action: "PASSWORD_RESET", actorId: actor.id, metadata: { targetAccountId: accountId } });
}

// ---- Audit log -------------------------------------------------------------

export async function listAudit(
  actor: Actor,
  p: { q?: string; action?: string[]; from?: Date; to?: Date; page?: number; pageSize?: number },
) {
  if (!actor.isAdmin) throw new ActionError("Admins only.", "FORBIDDEN");
  const page = Math.max(1, p.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, p.pageSize ?? 25));
  const filters: (SQL | undefined)[] = [];
  if (p.q?.trim()) {
    const term = `%${p.q.trim()}%`;
    filters.push(or(ilike(auditLog.communicationId, term), ilike(user.name, term)));
  }
  if (p.from) filters.push(gte(auditLog.timestamp, p.from));
  if (p.to) filters.push(lte(auditLog.timestamp, p.to));
  if (p.action?.length) {
    filters.push(inArray(auditLog.action, p.action as (typeof auditLog.action.enumValues)[number][]));
  }
  const where = and(...filters);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        communicationId: auditLog.communicationId,
        metadata: auditLog.metadata,
        timestamp: auditLog.timestamp,
        actorName: user.name,
      })
      .from(auditLog)
      .leftJoin(user, eq(user.id, auditLog.actorId))
      .where(where)
      .orderBy(desc(auditLog.timestamp))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ total: count() })
      .from(auditLog)
      .leftJoin(user, eq(user.id, auditLog.actorId))
      .where(where),
  ]);
  return { rows, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getOrganization(id: string | null) {
  if (!id) return null;
  const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
  return org ?? null;
}
