import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, communications, organizations } from "@/db/domain-schema";

export type VerifyResult =
  | {
      status: "VERIFIED";
      id: string;
      title: string;
      canonicalContent: string;
      issuer: string;
      jurisdiction: string;
      publishedAt: string | null;
    }
  | {
      status: "REVOKED";
      id: string;
      title: string;
      canonicalContent: string;
      issuer: string;
      jurisdiction: string;
      publishedAt: string | null;
      revokedAt: string | null;
      reason: string | null;
    }
  | { status: "NOT_FOUND"; id: string };

const ID_SHAPE = /^[A-Za-z0-9]{6,24}$/;

// Public lookup. Drafts, pending and approved items are not public: they read
// exactly like a fake ID, so an unpublished draft can never be "verified".
export async function lookup(rawId: string): Promise<VerifyResult> {
  const id = rawId.trim();
  if (!ID_SHAPE.test(id)) return { status: "NOT_FOUND", id };
  const [row] = await db
    .select({
      id: communications.id,
      title: communications.title,
      status: communications.status,
      canonicalContent: communications.canonicalContent,
      publishedAt: communications.publishedAt,
      issuer: organizations.name,
      jurisdiction: organizations.jurisdictionLabel,
    })
    .from(communications)
    .innerJoin(organizations, eq(organizations.id, communications.orgId))
    .where(eq(communications.id, id));

  if (!row) return { status: "NOT_FOUND", id };
  const publishedAt = row.publishedAt?.toISOString() ?? null;
  if (row.status === "REVOKED") {
    // The reason and time come from the audit trail: a single revoke, or the
    // account revocation that flagged everything its owner published.
    const [entry] = await db
      .select({ timestamp: auditLog.timestamp, metadata: auditLog.metadata })
      .from(auditLog)
      .where(and(eq(auditLog.communicationId, id), eq(auditLog.action, "REVOKED")))
      .orderBy(desc(auditLog.timestamp))
      .limit(1);
    const meta = (entry?.metadata ?? null) as { reason?: unknown } | null;
    return {
      status: "REVOKED",
      id,
      title: row.title,
      canonicalContent: row.canonicalContent,
      issuer: row.issuer,
      jurisdiction: row.jurisdiction,
      publishedAt,
      revokedAt: entry?.timestamp.toISOString() ?? null,
      reason: typeof meta?.reason === "string" && meta.reason ? meta.reason : null,
    };
  }
  if (row.status !== "PUBLISHED") return { status: "NOT_FOUND", id };
  return {
    status: "VERIFIED",
    id,
    title: row.title,
    canonicalContent: row.canonicalContent,
    issuer: row.issuer,
    jurisdiction: row.jurisdiction,
    publishedAt,
  };
}
