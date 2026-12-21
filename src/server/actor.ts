import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, type CommsRole } from "@/lib/auth";

// The signed-in person, as every server action and page sees them. Built from
// the Better Auth session on the server; nothing here comes from the browser.
export interface Actor {
  id: string;
  name: string;
  isAdmin: boolean;
  orgId: string | null;
  commsRole: CommsRole | null;
  twoFactorEnabled: boolean;
}

export class ActionError extends Error {
  constructor(
    message: string,
    public readonly code: "NOT_FOUND" | "FORBIDDEN" | "BAD_REQUEST" = "BAD_REQUEST",
  ) {
    super(message);
  }
}

export async function getActor(): Promise<Actor | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.banned) return null;
  const u = session.user;
  return {
    id: u.id,
    name: u.name,
    isAdmin: u.role === "admin",
    orgId: u.orgId ?? null,
    commsRole: (u.commsRole as CommsRole | null) ?? null,
    twoFactorEnabled: Boolean(u.twoFactorEnabled),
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
