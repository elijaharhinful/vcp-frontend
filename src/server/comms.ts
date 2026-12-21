import { alias } from "drizzle-orm/pg-core";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import {
  auditLog,
  communications,
  approvalRequests,
  organizations,
  renderedAssets,
  type CommFormat,
  type CommStatus,
  type Communication,
} from "@/db/domain-schema";
import { ActionError, type Actor } from "./actor";
import { logAudit } from "./audit";
import { revalidateVerify } from "./revalidate";
import { renderFlyerPng, renderPdf, shareText } from "./render";
import {
  buildQrPayload,
  generateCommunicationId,
  hashContent,
  sign,
} from "./signing";
import { putObject } from "./storage";

// Draft -> (submit -> approve) -> publish -> revoke (FR-2/3/5/7).

// ---- Who sees and approves what ---------------------------------------------
// Convenience over strictness, with four-eyes kept: a message can be approved
// by anyone but its author who is a platform admin, any officer of the same
// office, any HQ officer, or an officer of an office above it (a constituency
// over its polling stations). Everything else (editing, publishing, revoking)
// stays with the author's own office and admins.

/** Offices below `orgId`, at any depth, as a subquery. */
export function subOrgIds(orgId: string): SQL {
  return sql`(with recursive sub(id) as (select id from organizations where parent_id = ${orgId} union select o.id from organizations o join sub on o.parent_id = sub.id) select id from sub)`;
}

/** `ids` and every office below them, as a subquery. */
export function branchOf(ids: string[]): SQL {
  if (!ids.length) return sql`(select null::text where false)`;
  const list = sql.join(
    ids.map((i) => sql`${i}`),
    sql`, `,
  );
  return sql`(with recursive sub(id) as (select id from organizations where id in (${list}) union select o.id from organizations o join sub on o.parent_id = sub.id) select id from sub)`;
}

/** Offices above `orgId`, at any depth, as a subquery. */
export function superOrgIds(orgId: string): SQL {
  return sql`(with recursive up(id, parent_id) as (select id, parent_id from organizations where id = ${orgId} union select o.id, o.parent_id from organizations o join up on o.id = up.parent_id) select id from up where id <> ${orgId})`;
}

/** May this officer look at (and approve) messages of this office? */
async function oversees(actor: Actor, orgId: string): Promise<boolean> {
  if (actor.isAdmin || actor.hqMember || actor.orgId === orgId || actor.memberOrgIds.includes(orgId)) return true;
  if (!actor.memberOrgIds.length) return false;
  const rows = await db.execute<{ ok: number }>(sql`select 1 as ok where ${orgId} in ${branchOf(actor.memberOrgIds)}`);
  return rows.rows.length > 0;
}

function scopeWhere(actor: Actor): SQL | undefined {
  // Admins see everything. Officers see their own office, plus anything
  // waiting for approval that they are allowed to approve.
  if (actor.isAdmin) return undefined;
  if (!actor.orgId) throw new ActionError("Your account has no organization.", "FORBIDDEN");
  const approvable = and(
    eq(communications.status, "PENDING_APPROVAL"),
    ne(communications.authorId, actor.id),
    actor.hqMember ? undefined : sql`${communications.orgId} in ${branchOf(actor.memberOrgIds)}`,
  );
  return or(eq(communications.orgId, actor.orgId), approvable);
}

/**
 * Load a message for `actor`. "view" also lets approvers above the office in;
 * "own" is for changes only the author's office (or an admin) may make.
 */
async function getScoped(id: string, actor: Actor, mode: "view" | "own" = "own"): Promise<Communication> {
  const [comm] = await db.select().from(communications).where(eq(communications.id, id));
  if (!comm) throw new ActionError("Communication not found.", "NOT_FOUND");
  const ok = actor.isAdmin || comm.orgId === actor.orgId || (mode === "view" && (await oversees(actor, comm.orgId)));
  if (!ok) throw new ActionError("This communication is outside your organization.", "FORBIDDEN");
  return comm;
}

function assertStatus(comm: Communication, allowed: CommStatus[], verb: string) {
  if (!allowed.includes(comm.status)) {
    throw new ActionError(
      `You can't ${verb} a communication that is ${comm.status.toLowerCase().replace("_", " ")}.`,
    );
  }
}

// ---- Listing (the dashboard data table) ------------------------------------

export const SORTABLE = ["createdAt", "publishedAt", "title", "status", "id"] as const;
export type SortKey = (typeof SORTABLE)[number];

export interface ListParams {
  q?: string;
  status?: CommStatus[];
  format?: CommFormat[];
  orgId?: string;
  from?: Date;
  to?: Date;
  sort?: SortKey;
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

const approver = alias(user, "approver");

export async function listCommunications(actor: Actor, p: ListParams) {
  const page = Math.max(1, p.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, p.pageSize ?? 20));

  const base: (SQL | undefined)[] = [scopeWhere(actor)];
  if (p.orgId && actor.isAdmin) base.push(eq(communications.orgId, p.orgId));
  if (p.format?.length) base.push(inArray(communications.format, p.format));
  if (p.from) base.push(gte(communications.createdAt, p.from));
  if (p.to) base.push(lte(communications.createdAt, p.to));
  if (p.q?.trim()) {
    const term = `%${p.q.trim()}%`;
    base.push(
      or(
        ilike(communications.id, term),
        ilike(communications.title, term),
        ilike(communications.canonicalContent, term),
      ),
    );
  }
  // Status counts ignore the status filter so the filter chips show totals.
  const statusCounts = await db
    .select({ status: communications.status, n: count() })
    .from(communications)
    .where(and(...base))
    .groupBy(communications.status);

  const where = and(
    ...base,
    p.status?.length ? inArray(communications.status, p.status) : undefined,
  );

  const sortCol = {
    createdAt: communications.createdAt,
    publishedAt: communications.publishedAt,
    title: communications.title,
    status: communications.status,
    id: communications.id,
  }[p.sort ?? "createdAt"];
  const order = p.dir === "asc" ? asc(sortCol) : desc(sortCol);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: communications.id,
        title: communications.title,
        format: communications.format,
        status: communications.status,
        createdAt: communications.createdAt,
        publishedAt: communications.publishedAt,
        excerpt: communications.canonicalContent,
        orgName: organizations.name,
        orgLevel: organizations.level,
        authorName: user.name,
        approverName: approver.name,
      })
      .from(communications)
      .innerJoin(organizations, eq(organizations.id, communications.orgId))
      .innerJoin(user, eq(user.id, communications.authorId))
      .leftJoin(approver, eq(approver.id, communications.approverId))
      .where(where)
      .orderBy(order, desc(communications.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(communications).where(where),
  ]);

  return {
    rows: rows.map((r) => ({ ...r, excerpt: r.excerpt.slice(0, 140) })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    statusCounts: Object.fromEntries(statusCounts.map((s) => [s.status, s.n])) as Partial<
      Record<CommStatus, number>
    >,
  };
}

export type CommunicationRow = Awaited<ReturnType<typeof listCommunications>>["rows"][number];

export async function getCommunicationDetail(id: string, actor: Actor) {
  const comm = await getScoped(id, actor, "view");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, comm.orgId));
  const [author] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, comm.authorId));
  const [assets, history] = await Promise.all([
    db.select().from(renderedAssets).where(eq(renderedAssets.communicationId, id)),
    db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        timestamp: auditLog.timestamp,
        metadata: auditLog.metadata,
        actorName: user.name,
      })
      .from(auditLog)
      .leftJoin(user, eq(user.id, auditLog.actorId))
      .where(eq(auditLog.communicationId, id))
      .orderBy(desc(auditLog.timestamp)),
  ]);
  return { comm, org, authorName: author?.name ?? "Unknown", assets, history };
}

// ---- Mutations ---------------------------------------------------------------

export async function createDraft(
  actor: Actor,
  input: { title: string; format: CommFormat; canonicalContent: string },
): Promise<string> {
  if (!actor.orgId) throw new ActionError("Your account has no organization.", "FORBIDDEN");
  const id = generateCommunicationId();
  await db.insert(communications).values({
    id,
    orgId: actor.orgId,
    authorId: actor.id,
    title: input.title,
    format: input.format,
    canonicalContent: input.canonicalContent,
    status: "DRAFT",
  });
  await logAudit({ action: "DRAFTED", actorId: actor.id, communicationId: id });
  return id;
}

export async function updateDraft(
  actor: Actor,
  id: string,
  input: { title: string; format: CommFormat; canonicalContent: string },
): Promise<void> {
  const comm = await getScoped(id, actor);
  assertStatus(comm, ["DRAFT"], "edit");
  await db
    .update(communications)
    .set({ title: input.title, format: input.format, canonicalContent: input.canonicalContent })
    .where(eq(communications.id, id));
}

export async function submitForApproval(actor: Actor, id: string): Promise<void> {
  const comm = await getScoped(id, actor);
  assertStatus(comm, ["DRAFT"], "submit");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, comm.orgId));
  if (!org?.approvalRequired) {
    throw new ActionError("Your organization does not need approval. Publish it directly.");
  }
  await db.update(communications).set({ status: "PENDING_APPROVAL" }).where(eq(communications.id, id));
  await logAudit({ action: "SUBMITTED", actorId: actor.id, communicationId: id });
}

/**
 * Everyone who may approve a pending message (see the rules above), never its
 * author, never a revoked account. Offices nearest the message come first.
 */
export async function listApprovers(comm: Pick<Communication, "orgId" | "authorId">) {
  return db
    .select({ id: user.id, name: user.name, role: user.role, commsRole: user.commsRole, orgId: user.orgId, orgName: organizations.name })
    .from(user)
    .leftJoin(organizations, eq(organizations.id, user.orgId))
    .where(
      and(
        or(
          eq(user.role, "admin"),
          eq(user.orgId, comm.orgId),
          eq(user.commsRole, "HQ"),
          sql`${user.orgId} in ${superOrgIds(comm.orgId)}`,
          // Any office they belong to counts, not just the one they act as now.
          sql`exists (select 1 from org_memberships m join organizations mo on mo.id = m.org_id where m.user_id = ${user.id} and (mo.level = 'HQ' or m.org_id = ${comm.orgId} or m.org_id in ${superOrgIds(comm.orgId)}))`,
        ),
        ne(user.id, comm.authorId),
        or(isNull(user.banned), eq(user.banned, false)),
      ),
    )
    .orderBy(sql`case when ${user.orgId} = ${comm.orgId} then 0 when ${user.role} = 'admin' then 2 else 1 end`, asc(user.name));
}

/** The people the author asked to approve, in the order they were asked. */
export async function listRequestedApprovers(id: string) {
  return db
    .select({ id: user.id, name: user.name })
    .from(approvalRequests)
    .innerJoin(user, eq(user.id, approvalRequests.userId))
    .where(eq(approvalRequests.communicationId, id))
    .orderBy(asc(approvalRequests.createdAt));
}

/** Ask specific people to approve. They see it first; others may still approve. */
export async function requestApprovers(actor: Actor, id: string, userIds: string[]): Promise<number> {
  const comm = await getScoped(id, actor);
  assertStatus(comm, ["PENDING_APPROVAL"], "ask for approval on");
  const allowed = new Set((await listApprovers(comm)).map((a) => a.id));
  const picked = [...new Set(userIds)].filter((u) => allowed.has(u));
  if (picked.length === 0) throw new ActionError("Pick at least one person who can approve it.");
  await db
    .insert(approvalRequests)
    .values(picked.map((userId) => ({ communicationId: id, userId, requestedBy: actor.id })))
    .onConflictDoNothing();
  return picked.length;
}

/**
 * Delete a message that was never published. Drafts, pending and approved
 * messages were never public, so nothing outside can point at them. Published
 * ones are revoked instead, so their result page can say why. The audit trail
 * keeps its entries (it has no hard link to the message).
 */
export async function deleteDraft(actor: Actor, id: string): Promise<void> {
  const comm = await getScoped(id, actor);
  const unpublished: CommStatus[] = ["DRAFT", "PENDING_APPROVAL", "APPROVED"];
  assertStatus(comm, unpublished, "delete");
  const gone = await db
    .delete(communications)
    .where(and(eq(communications.id, id), inArray(communications.status, unpublished)))
    .returning({ id: communications.id });
  if (!gone.length) throw new ActionError("It was published a moment ago. Revoke it instead.");
  await logAudit({
    action: "DRAFT_DELETED",
    actorId: actor.id,
    communicationId: id,
    metadata: { title: comm.title, status: comm.status },
  });
}

export async function approve(actor: Actor, id: string): Promise<void> {
  const comm = await getScoped(id, actor, "view");
  assertStatus(comm, ["PENDING_APPROVAL"], "approve");
  if (comm.authorId === actor.id) {
    throw new ActionError("You can't approve your own draft. Ask another approver.", "FORBIDDEN");
  }
  await db
    .update(communications)
    .set({ status: "APPROVED", approverId: actor.id })
    .where(eq(communications.id, id));
  await logAudit({ action: "APPROVED", actorId: actor.id, communicationId: id });
}

// FR-5/6/7: hash, sign, stamp, then render every format and store it.
export async function publish(actor: Actor, id: string): Promise<void> {
  const comm = await getScoped(id, actor);
  const [org] = await db.select().from(organizations).where(eq(organizations.id, comm.orgId));
  if (!org) throw new ActionError("Organization missing.", "NOT_FOUND");
  assertStatus(comm, org.approvalRequired ? ["APPROVED"] : ["DRAFT", "APPROVED"], "publish");

  const contentHash = hashContent(comm.canonicalContent);
  const signature = sign(contentHash);
  const publishedAt = new Date();
  const qrPayload = buildQrPayload(comm.id, contentHash, signature);

  // Render before committing so a render failure leaves the draft untouched.
  const assets: (typeof renderedAssets.$inferInsert)[] = [
    {
      communicationId: comm.id,
      format: "TEXT",
      inlineContent: shareText(comm),
      qrPayload,
    },
  ];
  // Flyers and letters both get the image and the PDF: the image is what
  // forwards well on WhatsApp, the PDF is what prints and files well.
  if (comm.format === "IMAGE" || comm.format === "PDF") {
    const [png, pdf] = await Promise.all([
      renderFlyerPng(comm, org.name, qrPayload),
      renderPdf({ ...comm, publishedAt }, org.name, org.jurisdictionLabel, qrPayload),
    ]);
    const [pngKey, pdfKey] = await Promise.all([
      putObject(`${comm.id}/flyer.png`, png, "image/png"),
      putObject(`${comm.id}/release.pdf`, pdf, "application/pdf"),
    ]);
    assets.push({ communicationId: comm.id, format: "IMAGE", storageKey: pngKey, qrPayload });
    assets.push({ communicationId: comm.id, format: "PDF", storageKey: pdfKey, qrPayload });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(communications)
      .set({ contentHash, signature, status: "PUBLISHED", publishedAt })
      .where(eq(communications.id, id));
    await tx.delete(renderedAssets).where(eq(renderedAssets.communicationId, id));
    await tx.insert(renderedAssets).values(assets);
  });
  await logAudit({
    action: "PUBLISHED",
    actorId: actor.id,
    communicationId: id,
    metadata: { format: comm.format, contentHash },
  });
  revalidateVerify(id);
}

export async function revoke(actor: Actor, id: string, reason: string): Promise<void> {
  const comm = await getScoped(id, actor);
  assertStatus(comm, ["PUBLISHED"], "revoke");
  await db.update(communications).set({ status: "REVOKED" }).where(eq(communications.id, id));
  await logAudit({
    action: "REVOKED",
    actorId: actor.id,
    communicationId: id,
    metadata: reason ? { reason } : null,
  });
  revalidateVerify(id);
}
