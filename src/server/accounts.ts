import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { auditLog, communications, organizations, orgMemberships } from "@/db/domain-schema";
import { auth, type CommsRole } from "@/lib/auth";
import { canBeParent, type OrgLevel } from "@/lib/enums";
import { ActionError, type Actor } from "./actor";
import { branchOf } from "./comms";
import { logAudit } from "./audit";
import { revalidateVerify } from "./revalidate";

// ---- Organizations ---------------------------------------------------------

export async function listOrganizations() {
  return db.select().from(organizations).orderBy(asc(organizations.level), asc(organizations.name));
}

// ---- Branches (what an office manager may run) ---------------------------------

/** Offices `actor` may run: null means all (admins). Managers: their offices and everything below. */
export async function branchIds(actor: Actor): Promise<Set<string> | null> {
  if (actor.isAdmin) return null;
  if (!actor.managerOrgIds.length) return new Set();
  const rows = await db.execute<{ id: string }>(sql`select id from ${branchOf(actor.managerOrgIds)} b`);
  return new Set(rows.rows.map((r) => r.id));
}

const inBranch = (branch: Set<string> | null, orgId: string | null) => branch === null || (!!orgId && branch.has(orgId));

/** Managers run the offices below theirs; their own office stays with an admin. */
function canEditOrg(actor: Actor, branch: Set<string> | null, orgId: string) {
  return actor.isAdmin || (inBranch(branch, orgId) && !actor.managerOrgIds.includes(orgId));
}

function assertManager(actor: Actor) {
  if (!actor.isAdmin && !actor.managerOrgIds.length) throw new ActionError("Admins and office managers only.", "FORBIDDEN");
}

/** Offices `actor` may pick from (create accounts in, add people to, use as a parent). */
export async function listBranchOrganizations(actor: Actor) {
  const [orgs, branch] = await Promise.all([listOrganizations(), branchIds(actor)]);
  return orgs.filter((o) => inBranch(branch, o.id));
}

// Organisations with their officer and message counts, for the admin table.
// Managers see their own branch only.
export async function listOrganizationsWithCounts(actor: Actor) {
  assertManager(actor);
  const branch = await branchIds(actor);
  const [orgs, officers, comms] = await Promise.all([
    listOrganizations(),
    db.select({ orgId: orgMemberships.orgId, n: count() }).from(orgMemberships).groupBy(orgMemberships.orgId),
    db
      .select({ orgId: communications.orgId, status: communications.status, n: count() })
      .from(communications)
      .groupBy(communications.orgId, communications.status),
  ]);
  const byId = new Map(orgs.map((o) => [o.id, o.name]));
  return orgs.filter((o) => inBranch(branch, o.id)).map((o) => ({
    ...o,
    editable: canEditOrg(actor, branch, o.id),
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
  assertManager(actor);
  const branch = await branchIds(actor);
  if (!actor.isAdmin && (input.level === "HQ" || !inBranch(branch, input.parentId))) {
    throw new ActionError("You can add offices only inside your own branch.", "FORBIDDEN");
  }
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
  assertManager(actor);
  const before = await getOrganization(id);
  if (!before) throw new ActionError("Organisation not found.", "NOT_FOUND");
  const branch = await branchIds(actor);
  if (!canEditOrg(actor, branch, id)) throw new ActionError("Ask an admin to change this office.", "FORBIDDEN");
  if (!actor.isAdmin && (input.level === "HQ" || !inBranch(branch, input.parentId))) {
    throw new ActionError("An office you manage can only move inside your own branch.", "FORBIDDEN");
  }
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
    isManager?: boolean;
  },
  // Seeding runs without a request, so no session headers are passed.
  reqHeaders?: Headers,
) {
  if (actor) {
    assertManager(actor);
    if (!actor.isAdmin) {
      if (input.isAdmin) throw new ActionError("Only an admin can create another admin.", "FORBIDDEN");
      if (!inBranch(await branchIds(actor), input.orgId)) {
        throw new ActionError("You can add officers only to offices in your own branch.", "FORBIDDEN");
      }
    }
  }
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
    // The admin endpoint checks an admin session when headers are passed.
    // Managers are checked above, so their call goes without them.
    headers: actor && !actor.isAdmin ? undefined : reqHeaders,
  });
  // Privileged fields are set server-side only (they are input:false).
  await db
    .update(user)
    .set({
      phoneNumber: input.phone,
      phoneNumberVerified: true,
      orgId: input.orgId,
      commsRole: org.level,
    })
    .where(eq(user.id, created.user.id));
  await db
    .insert(orgMemberships)
    .values({ userId: created.user.id, orgId: input.orgId, isManager: Boolean(input.isManager) })
    .onConflictDoNothing();
  await logAudit({
    action: "ACCOUNT_CREATED",
    actorId: actor?.id ?? null,
    metadata: { targetAccountId: created.user.id, orgId: input.orgId, manager: Boolean(input.isManager) },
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
  assertManager(actor);
  const page = Math.max(1, p.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, p.pageSize ?? 20));
  const filters: (SQL | undefined)[] = [];
  // Managers see the people who belong to an office in their branch.
  if (!actor.isAdmin) {
    filters.push(
      sql`exists (select 1 from org_memberships m where m.user_id = ${user.id} and m.org_id in ${branchOf(actor.managerOrgIds)})`,
    );
  }
  if (p.q?.trim()) {
    const term = `%${p.q.trim()}%`;
    filters.push(or(ilike(user.name, term), ilike(user.phoneNumber, term), ilike(user.email, term)));
  }
  if (p.orgId) filters.push(sql`exists (select 1 from org_memberships m where m.user_id = ${user.id} and m.org_id = ${p.orgId})`);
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
        orgId: user.orgId,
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
  const ids = rows.map((r) => r.id);
  const [offices, branch] = await Promise.all([
    ids.length
      ? db
          .select({
            userId: orgMemberships.userId,
            orgId: orgMemberships.orgId,
            isManager: orgMemberships.isManager,
            name: organizations.name,
            level: organizations.level,
          })
          .from(orgMemberships)
          .innerJoin(organizations, eq(organizations.id, orgMemberships.orgId))
          .where(inArray(orgMemberships.userId, ids))
          .orderBy(asc(organizations.name))
      : Promise.resolve([]),
    branchIds(actor),
  ]);
  return {
    rows: rows.map((r) => {
      const mine = offices.filter((o) => o.userId === r.id);
      return {
        ...r,
        email: r.email?.endsWith(".invalid") ? null : r.email,
        activeOrgId: r.orgId,
        offices: mine.map(({ orgId, name, level, isManager }) => ({ orgId, name, level, isManager })),
        manageable: canManageTarget(actor, branch, { id: r.id, role: r.role, orgIds: mine.map((o) => o.orgId) }),
      };
    }),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// A manager may run an account only when every office it belongs to sits in
// their branch: they can never lock out someone who also answers elsewhere.
function canManageTarget(actor: Actor, branch: Set<string> | null, t: { id: string; role: string | null; orgIds: string[] }) {
  if (actor.isAdmin) return true;
  if (t.id === actor.id || t.role === "admin" || t.orgIds.length === 0) return false;
  return t.orgIds.every((o) => inBranch(branch, o));
}

async function assertCanManage(actor: Actor, accountId: string) {
  assertManager(actor);
  const [t] = await db.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, accountId));
  if (!t) throw new ActionError("Account not found.", "NOT_FOUND");
  const orgIds = (await db.select({ o: orgMemberships.orgId }).from(orgMemberships).where(eq(orgMemberships.userId, accountId))).map(
    (r) => r.o,
  );
  const branch = await branchIds(actor);
  if (!canManageTarget(actor, branch, { ...t, orgIds })) {
    throw new ActionError("This account also belongs to offices outside your branch. Ask an admin.", "FORBIDDEN");
  }
  return { branch, orgIds };
}

// FR-22: immediate revocation. Banning ends every session at once. When
// `withdraw` is set (the default: a compromised account is the common case),
// the account's published communications are also flagged REVOKED so its past
// output stops verifying. An officer who simply left keeps theirs valid.
export async function revokeAccount(actor: Actor, accountId: string, reason: string, withdraw = true) {
  if (accountId === actor.id) throw new ActionError("You can't revoke your own account.");
  await assertCanManage(actor, accountId);
  // Same effect as the admin plugin's banUser, which only accepts an admin caller.
  await db
    .update(user)
    .set({ banned: true, banReason: reason || "Revoked", banExpires: null })
    .where(eq(user.id, accountId));
  await (await auth.$context).internalAdapter.deleteUserSessions(accountId);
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
  await assertCanManage(actor, accountId);
  const [target] = await db.select({ banned: user.banned }).from(user).where(eq(user.id, accountId));
  if (!target) throw new ActionError("Account not found.", "NOT_FOUND");
  if (!target.banned) throw new ActionError("This account is already active.");
  await db.update(user).set({ banned: false, banReason: null, banExpires: null }).where(eq(user.id, accountId));
  await logAudit({ action: "ACCOUNT_RESTORED", actorId: actor.id, metadata: { targetAccountId: accountId } });
}

// For an officer who forgot their password (sign-in is by phone, so there is
// no email reset). Every session they had is ended, so whoever held the old
// password is signed out too. The admin tells them the new one in person.
export async function setAccountPassword(actor: Actor, accountId: string, newPassword: string) {
  if (accountId === actor.id) throw new ActionError("Change your own password on your Profile page.");
  if (newPassword.length < 10) throw new ActionError("Use at least 10 characters.");
  await assertCanManage(actor, accountId);
  const ctx = await auth.$context;
  await ctx.internalAdapter.updatePassword(accountId, await ctx.password.hash(newPassword));
  await ctx.internalAdapter.deleteUserSessions(accountId);
  await logAudit({ action: "PASSWORD_RESET", actorId: actor.id, metadata: { targetAccountId: accountId } });
}

// ---- Offices a person belongs to ---------------------------------------------

/**
 * Add `accountId` to an office, or change their manager flag there. Admins may
 * do this for anyone (themselves included); managers inside their branch for
 * accounts they run.
 */
export async function setMembership(actor: Actor, accountId: string, orgId: string, isManager: boolean) {
  const branch = actor.isAdmin ? null : (await assertCanManage(actor, accountId)).branch;
  if (!actor.isAdmin && accountId === actor.id) throw new ActionError("Ask an admin to change your own offices.", "FORBIDDEN");
  if (!inBranch(branch, orgId)) throw new ActionError("That office is outside your branch.", "FORBIDDEN");
  const org = await getOrganization(orgId);
  if (!org) throw new ActionError("Organisation not found.", "NOT_FOUND");
  await db
    .insert(orgMemberships)
    .values({ userId: accountId, orgId, isManager })
    .onConflictDoUpdate({ target: [orgMemberships.userId, orgMemberships.orgId], set: { isManager } });
  // Someone with no active office acts as the first one they get.
  await db
    .update(user)
    .set({ orgId, commsRole: org.level })
    .where(and(eq(user.id, accountId), isNull(user.orgId)));
  await logAudit({
    action: "MEMBERSHIP_CHANGED",
    actorId: actor.id,
    metadata: { targetAccountId: accountId, orgId, office: org.name, manager: isManager, change: "set" },
  });
}

/** Take `accountId` out of an office. Their last office stays: revoke the account instead. */
export async function removeMembership(actor: Actor, accountId: string, orgId: string) {
  const branch = actor.isAdmin ? null : (await assertCanManage(actor, accountId)).branch;
  if (!actor.isAdmin && accountId === actor.id) throw new ActionError("Ask an admin to change your own offices.", "FORBIDDEN");
  if (!inBranch(branch, orgId)) throw new ActionError("That office is outside your branch.", "FORBIDDEN");
  const rows = await db
    .select({ orgId: orgMemberships.orgId, level: organizations.level })
    .from(orgMemberships)
    .innerJoin(organizations, eq(organizations.id, orgMemberships.orgId))
    .where(eq(orgMemberships.userId, accountId));
  if (!rows.some((r) => r.orgId === orgId)) return;
  const rest = rows.filter((r) => r.orgId !== orgId);
  if (!rest.length) throw new ActionError("This is their only office. Revoke the account instead.");
  await db.delete(orgMemberships).where(and(eq(orgMemberships.userId, accountId), eq(orgMemberships.orgId, orgId)));
  // If they were acting as that office, they now act as another of theirs.
  await db
    .update(user)
    .set({ orgId: rest[0].orgId, commsRole: rest[0].level })
    .where(and(eq(user.id, accountId), eq(user.orgId, orgId)));
  const org = await getOrganization(orgId);
  await logAudit({
    action: "MEMBERSHIP_CHANGED",
    actorId: actor.id,
    metadata: { targetAccountId: accountId, orgId, office: org?.name ?? null, change: "removed" },
  });
}

/** Act as another office you belong to. Messages you write then carry its name. */
export async function switchOffice(actor: Actor, orgId: string) {
  if (!actor.memberOrgIds.includes(orgId)) throw new ActionError("You do not belong to that office.", "FORBIDDEN");
  const org = await getOrganization(orgId);
  if (!org) throw new ActionError("Organisation not found.", "NOT_FOUND");
  await db.update(user).set({ orgId, commsRole: org.level }).where(eq(user.id, actor.id));
  return org.name;
}

/** The offices the signed-in person belongs to, for the office switcher. */
export async function listMyOffices(actor: Actor) {
  if (!actor.memberOrgIds.length) return [];
  return db
    .select({ id: organizations.id, name: organizations.name, level: organizations.level, isManager: orgMemberships.isManager })
    .from(orgMemberships)
    .innerJoin(organizations, eq(organizations.id, orgMemberships.orgId))
    .where(eq(orgMemberships.userId, actor.id))
    .orderBy(asc(organizations.name));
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
