// Idempotent seed: a platform admin, the national HQ and the Weija Gbawe
// constituency used as the running example in the PRD/TRD.
// Run: pnpm db:seed   (reads .env.local)
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const { eq } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { user } = await import("../src/db/auth-schema");
  const { organizations } = await import("../src/db/domain-schema");
  const { createAccount } = await import("../src/server/accounts");

  async function org(values: typeof organizations.$inferInsert) {
    const [found] = await db.select().from(organizations).where(eq(organizations.name, values.name));
    if (found) return found;
    const [created] = await db.insert(organizations).values(values).returning();
    console.log("created org", created.name);
    return created;
  }

  const hq = await org({
    name: "NPP National Headquarters",
    level: "HQ",
    jurisdictionLabel: "National headquarters release. Valid nationwide.",
    approvalRequired: true,
  });
  await org({
    name: "Weija Gbawe Constituency Elections Committee",
    level: "CONSTITUENCY",
    parentId: hq.id,
    jurisdictionLabel: "Valid for local constituency matters only.",
    approvalRequired: false,
  });

  const phone = process.env.SEED_ADMIN_PHONE;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!phone || !password) throw new Error("Set SEED_ADMIN_PHONE and SEED_ADMIN_PASSWORD.");
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.phoneNumber, phone));
  if (existing) {
    console.log("admin already exists");
  } else {
    await createAccount(null, {
      name: process.env.SEED_ADMIN_NAME || "Platform Admin",
      phone,
      email: process.env.SEED_ADMIN_EMAIL || null,
      password,
      orgId: hq.id,
      commsRole: "HQ",
      isAdmin: true,
    });
    console.log("created admin", phone);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
