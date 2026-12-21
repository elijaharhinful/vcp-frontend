import { db } from "@/db";
import { auditLog, type AuditAction } from "@/db/domain-schema";

// Append-only (FR-21): every mutating action lands here; rows never change.
export async function logAudit(entry: {
  action: AuditAction;
  actorId?: string | null;
  communicationId?: string | null;
  metadata?: Record<string, unknown> | null;
}): Promise<void> {
  await db.insert(auditLog).values({
    action: entry.action,
    actorId: entry.actorId ?? null,
    communicationId: entry.communicationId ?? null,
    metadata: entry.metadata ?? null,
  });
}
