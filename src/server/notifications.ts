import { alias } from "drizzle-orm/pg-core";
import { and, count, desc, eq, inArray, isNotNull, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { approvalRequests, auditLog, communications, notificationItemsRead, notificationReads } from "@/db/domain-schema";
import type { Actor } from "./actor";
import { branchOf } from "./comms";

export type NotificationTodo = {
  id: string;
  title: string;
  kind: "approve" | "publish";
  who: string | null;
  at: string;
  /** The author picked this officer to approve it. */
  asked: boolean;
  /** Arrived after the last "mark all as read". It stays listed until done. */
  unread: boolean;
};
export type NotificationUpdate = {
  key: string;
  id: string;
  title: string;
  action: "APPROVED" | "PUBLISHED" | "REVOKED";
  who: string | null;
  at: string;
  unread: boolean;
  reason: string | null;
};
export type Notifications = {
  todos: NotificationTodo[];
  todoCount: number;
  /** To-dos that arrived since the last "mark all as read". */
  todoUnread: number;
  updates: NotificationUpdate[];
  unread: number;
};

const author = alias(user, "author");
const actorUser = alias(user, "actor_user");

// Mirrors the approval rules in comms.ts: admins and HQ officers anywhere,
// other officers for every office they belong to and the offices below; never their own.
function approvableWhere(actor: Actor): SQL | undefined {
  const base = and(eq(communications.status, "PENDING_APPROVAL"), ne(communications.authorId, actor.id));
  if (actor.isAdmin || actor.hqMember) return base;
  if (!actor.memberOrgIds.length) return undefined;
  return and(base, sql`${communications.orgId} in ${branchOf(actor.memberOrgIds)}`);
}

/** When a message entered its current step: submitted (to approve) or approved (to publish). */
const since = (action: "SUBMITTED" | "APPROVED") =>
  // Columns are written out in full: a bare "id" here would mean the audit row's id.
  sql<Date>`coalesce((select max(a.timestamp) from audit_log_entries a where a.communication_id = "communications"."id" and a.action = ${action}), "communications"."created_at")`.mapWith(
    auditLog.timestamp,
  );

const askedMe = (actor: Actor) =>
  and(eq(approvalRequests.communicationId, communications.id), eq(approvalRequests.userId, actor.id));

export async function getNotifications(actor: Actor): Promise<Notifications> {
  const approvable = approvableWhere(actor);
  const publishable = and(eq(communications.status, "APPROVED"), eq(communications.authorId, actor.id));

  const seen = await db
    .select({ seenAt: notificationReads.seenAt })
    .from(notificationReads)
    .where(eq(notificationReads.userId, actor.id))
    .then((r) => r[0]?.seenAt ?? null);
  const newSince = (action: "SUBMITTED" | "APPROVED") => (seen ? sql`${since(action)} > ${seen}` : undefined);

  const [approveRows, approveTotal, approveNew, publishRows, updateRows, readRows] = await Promise.all([
    approvable
      ? db
          .select({
            id: communications.id,
            title: communications.title,
            who: author.name,
            at: since("SUBMITTED"),
            asked: isNotNull(approvalRequests.userId),
          })
          .from(communications)
          .leftJoin(author, eq(author.id, communications.authorId))
          .leftJoin(approvalRequests, askedMe(actor))
          .where(approvable)
          .orderBy(sql`${approvalRequests.userId} is null`, desc(communications.createdAt))
          .limit(8)
      : Promise.resolve([]),
    approvable
      ? db.select({ n: count() }).from(communications).where(approvable).then((r) => r[0]?.n ?? 0)
      : Promise.resolve(0),
    approvable
      ? db
          .select({ n: count() })
          .from(communications)
          .where(and(approvable, newSince("SUBMITTED")))
          .then((r) => r[0]?.n ?? 0)
      : Promise.resolve(0),
    db
      .select({ id: communications.id, title: communications.title, at: since("APPROVED") })
      .from(communications)
      .where(publishable)
      .orderBy(desc(communications.createdAt))
      .limit(8),
    // Things other people did to my messages.
    db
      .select({
        key: auditLog.id,
        id: communications.id,
        title: communications.title,
        action: auditLog.action,
        who: actorUser.name,
        at: auditLog.timestamp,
        metadata: auditLog.metadata,
      })
      .from(auditLog)
      .innerJoin(communications, eq(communications.id, auditLog.communicationId))
      .leftJoin(actorUser, eq(actorUser.id, auditLog.actorId))
      .where(
        and(
          eq(communications.authorId, actor.id),
          ne(auditLog.actorId, actor.id),
          inArray(auditLog.action, ["APPROVED", "PUBLISHED", "REVOKED"]),
        ),
      )
      .orderBy(desc(auditLog.timestamp))
      .limit(15),
    db
      .select({ auditId: notificationItemsRead.auditId })
      .from(notificationItemsRead)
      .where(eq(notificationItemsRead.userId, actor.id)),
  ]);
  const readIds = new Set(readRows.map((r) => r.auditId));

  const updates: NotificationUpdate[] = updateRows.map((r) => ({
    key: r.key,
    id: r.id,
    title: r.title,
    action: r.action as NotificationUpdate["action"],
    who: r.who,
    at: r.at.toISOString(),
    unread: (!seen || r.at > seen) && !readIds.has(r.key),
    reason: typeof r.metadata?.reason === "string" ? r.metadata.reason : null,
  }));
  const todos: NotificationTodo[] = [
    ...approveRows.map((r) => ({
      id: r.id,
      title: r.title,
      kind: "approve" as const,
      who: r.who,
      at: r.at.toISOString(),
      asked: Boolean(r.asked),
      unread: !seen || r.at > seen,
    })),
    ...publishRows.map((r) => ({
      id: r.id,
      title: r.title,
      kind: "publish" as const,
      who: null,
      at: r.at.toISOString(),
      asked: false,
      unread: !seen || r.at > seen,
    })),
  ];
  return {
    todos,
    todoCount: approveTotal + publishRows.length,
    todoUnread: approveNew + todos.filter((t) => t.kind === "publish" && t.unread).length,
    updates,
    unread: updates.filter((u) => u.unread).length,
  };
}

/** Mark one update read (opening it, or its tick). */
export async function markNotificationRead(actor: Actor, auditId: string): Promise<void> {
  await db.insert(notificationItemsRead).values({ userId: actor.id, auditId }).onConflictDoNothing();
}

/** "Mark all as read": everything up to now. */
export async function markNotificationsSeen(actor: Actor): Promise<void> {
  const now = new Date();
  await db
    .insert(notificationReads)
    .values({ userId: actor.id, seenAt: now })
    .onConflictDoUpdate({ target: notificationReads.userId, set: { seenAt: now } });
}
