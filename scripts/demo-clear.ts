// Removes everything pnpm demo:seed created: officers with an @demo.invalid
// email, their messages and rendered files, related audit entries, and the
// demo-only organisations (when nothing else uses them).
// Run: pnpm demo:clear
import { config } from "dotenv";
config({ path: ".env.local" });

const DEMO_ORGS = [
  "Ablekuma Central Constituency Executive",
  "Ayawaso West Wuogon Constituency Secretariat",
  "Old Weija Polling Station Executive",
];

async function main() {
  const { DeleteObjectsCommand, S3Client } = await import("@aws-sdk/client-s3");
  const { and, eq, inArray, isNotNull, like, or, sql } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { user } = await import("../src/db/auth-schema");
  const { auditLog, communications, organizations, renderedAssets } = await import("../src/db/domain-schema");

  const users = (await db.select({ id: user.id }).from(user).where(like(user.email, "%@demo.invalid"))).map((u) => u.id);
  const commIds = users.length
    ? (await db.select({ id: communications.id }).from(communications).where(inArray(communications.authorId, users))).map((c) => c.id)
    : [];
  const keys = commIds.length
    ? (
        await db
          .select({ key: renderedAssets.storageKey })
          .from(renderedAssets)
          .where(and(inArray(renderedAssets.communicationId, commIds), isNotNull(renderedAssets.storageKey)))
      ).map((r) => r.key as string)
    : [];

  let audits = 0;
  if (users.length) {
    const conds = [
      inArray(auditLog.actorId, users),
      inArray(sql`${auditLog.metadata}->>'targetAccountId'`, users),
      ...(commIds.length ? [inArray(auditLog.communicationId, commIds)] : []),
    ];
    audits = (await db.delete(auditLog).where(or(...conds)).returning({ id: auditLog.id })).length;
  }
  const msgs = commIds.length
    ? (await db.delete(communications).where(inArray(communications.id, commIds)).returning({ id: communications.id })).length
    : 0;
  const people = users.length ? (await db.delete(user).where(inArray(user.id, users)).returning({ id: user.id })).length : 0;

  let orgs = 0;
  for (const name of DEMO_ORGS) {
    const [o] = await db.select().from(organizations).where(eq(organizations.name, name));
    if (!o) continue;
    const [inUse] = await db.select({ id: user.id }).from(user).where(eq(user.orgId, o.id)).limit(1);
    const [hasComms] = await db.select({ id: communications.id }).from(communications).where(eq(communications.orgId, o.id)).limit(1);
    const [hasChildren] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.parentId, o.id)).limit(1);
    if (!inUse && !hasComms && !hasChildren) {
      await db.delete(organizations).where(eq(organizations.id, o.id));
      orgs++;
    }
  }

  if (keys.length) {
    const env = (a: string, b: string) => process.env[a] || process.env[b];
    const s3 = new S3Client({
      region: env("S3_REGION", "AWS_REGION") ?? "auto",
      endpoint: env("S3_ENDPOINT", "AWS_ENDPOINT_URL_S3"),
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials: {
        accessKeyId: env("S3_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID") ?? "",
        secretAccessKey: env("S3_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY") ?? "",
      },
    });
    await s3.send(
      new DeleteObjectsCommand({ Bucket: process.env.S3_BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })) } }),
    );
  }

  console.log(`removed officers ${people}, messages ${msgs}, files ${keys.length}, audit entries ${audits}, organisations ${orgs}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
