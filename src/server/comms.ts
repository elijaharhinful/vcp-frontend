import { revalidatePath } from "next/cache";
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
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import {
  auditLog,
  communications,
  organizations,
  renderedAssets,
  type CommFormat,
  type CommStatus,
  type Communication,
} from "@/db/domain-schema";
import { ActionError, type Actor } from "./actor";
import { logAudit } from "./audit";
import { renderFlyerPng, renderPdf, shareText } from "./render";
import {
  buildQrPayload,
  generateCommunicationId,
  hashContent,
  sign,
} from "./signing";
import { putObject } from "./storage";

// Draft -> (submit -> approve) -> publish -> revoke (FR-2/3/5/7).

function scopeWhere(actor: Actor): SQL | undefined {
  // Admins see everything; communicators see their own organization only.
  if (actor.isAdmin) return undefined;
  if (!actor.orgId) throw new ActionError("Your account has no organization.", "FORBIDDEN");
  return eq(communications.orgId, actor.orgId);
}

async function getScoped(id: string, actor: Actor): Promise<Communication> {
  const [comm] = await db.select().from(communications).where(eq(communications.id, id));
  if (!comm) throw new ActionError("Communication not found.", "NOT_FOUND");
  if (!actor.isAdmin && comm.orgId !== actor.orgId) {
    throw new ActionError("This communication is outside your organization.", "FORBIDDEN");
  }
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
  const comm = await getScoped(id, actor);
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

export async function approve(actor: Actor, id: string): Promise<void> {
  const comm = await getScoped(id, actor);
  assertStatus(comm, ["PENDING_APPROVAL"], "approve");
  if (comm.authorId === actor.id) {
    throw new ActionError("You can't approve your own draft. Ask another approver.", "FORBIDDEN");
  }
  if (!actor.isAdmin && actor.commsRole !== "HQ") {
    throw new ActionError("Only HQ officers or admins can approve.", "FORBIDDEN");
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
  if (comm.format === "IMAGE") {
    const png = await renderFlyerPng(comm, org.name, qrPayload);
    const key = await putObject(`${comm.id}/flyer.png`, png, "image/png");
    assets.push({ communicationId: comm.id, format: "IMAGE", storageKey: key, qrPayload });
  }
  if (comm.format === "PDF") {
    const pdf = await renderPdf({ ...comm, publishedAt }, org.name, org.jurisdictionLabel, qrPayload);
    const key = await putObject(`${comm.id}/release.pdf`, pdf, "application/pdf");
    assets.push({ communicationId: comm.id, format: "PDF", storageKey: key, qrPayload });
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
  revalidatePath(`/verify/${id}`);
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
  revalidatePath(`/verify/${id}`);
}
