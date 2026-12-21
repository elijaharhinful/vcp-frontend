import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { organizations, orgMemberships } from "@/db/domain-schema";
import { auth, type CommsRole } from "@/lib/auth";

// The signed-in person, as every server action and page sees them. Built from
// the Better Auth session on the server; nothing here comes from the browser.
export interface Actor {
  id: string;
  name: string;
  isAdmin: boolean;
  /** The office they are acting as right now (one of memberOrgIds). */
  orgId: string | null;
  commsRole: CommsRole | null;
  twoFactorEnabled: boolean;
  /** Every office they belong to. Approval rights follow all of them. */
  memberOrgIds: string[];
  /** Belongs to a national HQ office: may approve anywhere. */
  hqMember: boolean;
  /** Offices whose branch they manage (accounts and sub-offices). */
  managerOrgIds: string[];
}

export class ActionError extends Error {
  constructor(
    message: string,
    public readonly code: "NOT_FOUND" | "FORBIDDEN" | "BAD_REQUEST" = "BAD_REQUEST",
  ) {
    super(message);
  }
}

/** Membership facts for an account, as Actor holds them. */
export async function loadMemberships(userId: string) {
  const rows = await db
    .select({ orgId: orgMemberships.orgId, isManager: orgMemberships.isManager, level: organizations.level })
    .from(orgMemberships)
    .innerJoin(organizations, eq(organizations.id, orgMemberships.orgId))
    .where(eq(orgMemberships.userId, userId));
  return {
    memberOrgIds: rows.map((r) => r.orgId),
    hqMember: rows.some((r) => r.level === "HQ"),
    managerOrgIds: rows.filter((r) => r.isManager).map((r) => r.orgId),
  };
}

export async function getActor(): Promise<Actor | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.banned) return null;
  const u = session.user;
  const m = await loadMemberships(u.id);
  return {
    id: u.id,
    name: u.name,
    isAdmin: u.role === "admin",
    orgId: u.orgId ?? null,
    commsRole: (u.commsRole as CommsRole | null) ?? null,
    twoFactorEnabled: Boolean(u.twoFactorEnabled),
    ...m,
    hqMember: m.hqMember || u.commsRole === "HQ",
  };
}

// For pages: send signed-out visitors to the login screen.
export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/login");
  return actor;
}

export async function requireAdmin(): Promise<Actor> {
  const actor = await requireActor();
  if (!actor.isAdmin) redirect("/communicator");
  return actor;
}

/** Admins and office managers: the people who run accounts and offices. */
export async function requireManager(): Promise<Actor> {
  const actor = await requireActor();
  if (!actor.isAdmin && actor.managerOrgIds.length === 0) redirect("/communicator");
  return actor;
}
