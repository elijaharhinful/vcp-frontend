import { alias } from "drizzle-orm/pg-core";
import { and, count, desc, eq, inArray, isNotNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { approvalRequests, auditLog, communications, notificationItemsRead, notificationReads } from "@/db/domain-schema";
import type { Actor } from "./actor";
import { subOrgIds } from "./comms";

export type NotificationTodo = {
  id: string;
  title: string;
  kind: "approve" | "publish";
  who: string | null;
  at: string;
  /** The author picked this officer to approve it. */
  asked: boolean;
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
export type Notifications = { todos: NotificationTodo[]; todoCount: number; updates: NotificationUpdate[]; unread: number };

const author = alias(user, "author");
const actorUser = alias(user, "actor_user");

// Mirrors the approval rules in comms.ts: admins and HQ officers anywhere,
// other officers for their own office and the offices below it; never their own.
function approvableWhere(actor: Actor): SQL | undefined {
  const base = and(eq(communications.status, "PENDING_APPROVAL"), ne(communications.authorId, actor.id));
  if (actor.isAdmin || actor.commsRole === "HQ") return base;
  if (!actor.orgId) return undefined;
  return and(base, or(eq(communications.orgId, actor.orgId), sql`${communications.orgId} in ${subOrgIds(actor.orgId)}`));
}

const askedMe = (actor: Actor) =>
  and(eq(approvalRequests.communicationId, communications.id), eq(approvalRequests.userId, actor.id));

export async function getNotifications(actor: Actor): Promise<Notifications> {
  const approvable = approvableWhere(actor);
  const publishable = and(eq(communications.status, "APPROVED"), eq(communications.authorId, actor.id));

  const [approveRows, approveTotal, publishRows, updateRows, seen, readRows] = await Promise.all([
    approvable
      ? db
          .select({
            id: communications.id,
            title: communications.title,
            who: author.name,
            at: communications.createdAt,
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
    db
      .select({ id: communications.id, title: communications.title, at: communications.createdAt })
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
      .select({ seenAt: notificationReads.seenAt })
      .from(notificationReads)
      .where(eq(notificationReads.userId, actor.id))
      .then((r) => r[0]?.seenAt ?? null),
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
    })),
    ...publishRows.map((r) => ({ id: r.id, title: r.title, kind: "publish" as const, who: null, at: r.at.toISOString(), asked: false })),
  ];
  return {
    todos,
    todoCount: approveTotal + publishRows.length,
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
