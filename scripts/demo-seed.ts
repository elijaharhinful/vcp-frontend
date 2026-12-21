// Demo data for presenting the pilot: fictional officers and party notices that
// go through the real workflow (draft, approval, signing, flyer/PDF rendering,
// revocation), with dates spread over the past seven weeks.
//
// Run:    pnpm demo:seed    (needs DEMO_OFFICER_PASSWORD and the seeded admin)
// Remove: pnpm demo:clear
//
// Every demo officer has an @demo.invalid email; demo:clear finds everything by it.
import { config } from "dotenv";
config({ path: ".env.local" });
process.env.VCP_SCRIPT = "1";

const DAY = 86_400_000;
const HOUR = 3_600_000;

type Format = "TEXT" | "IMAGE" | "PDF";
type Final = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PUBLISHED" | "REVOKED";

interface Msg {
  by: string; // officer key
  approver?: string; // officer key or "admin"
  format: Format;
  status: Final;
  daysAgo: number; // 0 keeps real timestamps (PDFs print their publish date)
  revokedDaysAgo?: number;
  reason?: string;
  title: string;
  content: string;
}

const OFFICERS = {
  kwabena: { name: "Kwabena Asante-Mensah", phone: "+233205550101", org: "HQ", role: "HQ" },
  akosua: { name: "Akosua Darko", phone: "+233205550102", org: "HQ", role: "HQ" },
  ama: { name: "Ama Serwaa Owusu", phone: "+233205550103", org: "WEIJA", role: "CONSTITUENCY" },
  yaw: { name: "Yaw Boateng", phone: "+233205550104", org: "WEIJA", role: "CONSTITUENCY" },
  efua: { name: "Efua Mensah", phone: "+233205550105", org: "ABLEKUMA", role: "CONSTITUENCY" },
  kofi: { name: "Kofi Adjei", phone: "+233205550106", org: "ABLEKUMA", role: "CONSTITUENCY" },
  kojo: { name: "Kojo Antwi", phone: "+233205550107", org: "AYAWASO", role: "CONSTITUENCY" },
  abena: { name: "Abena Konadu", phone: "+233205550108", org: "OLDWEIJA", role: "POLLING_STATION" },
} as const;
type OfficerKey = keyof typeof OFFICERS;

const MESSAGES: Msg[] = [
  // ---- National Headquarters (second officer must approve) ----
  {
    by: "akosua",
    approver: "kwabena",
    format: "PDF",
    status: "PUBLISHED",
    daysAgo: 0,
    title: "National communications training workshop",
    content:
      "NOTICE OF NATIONAL COMMUNICATIONS TRAINING WORKSHOP\n\nThe National Headquarters will hold a two-day training workshop for constituency communication officers on Thursday 14 and Friday 15 January 2027 at the party headquarters, Asylum Down, Accra.\n\nEach constituency should nominate two officers. Names must reach the National Communications Directorate by Friday 8 January 2027.\n\nSessions will cover message verification, responding to false information, and how to issue notices through this platform.\n\nIssued by the National Communications Directorate.",
  },
  {
    by: "akosua",
    approver: "kwabena",
    format: "IMAGE",
    status: "PUBLISHED",
    daysAgo: 18,
    title: "Warning: fake recruitment adverts",
    content:
      "BEWARE OF FAKE RECRUITMENT ADVERTS\n\nMessages are circulating on social media offering paid jobs with the party and asking applicants to pay a registration fee.\n\nThe party is not recruiting for paid positions and never asks anyone to pay to apply. Do not send money or personal details. Check any notice here before you forward it.",
  },
  {
    by: "kwabena",
    approver: "akosua",
    format: "TEXT",
    status: "PUBLISHED",
    daysAgo: 35,
    title: "Membership card renewal",
    content:
      "MEMBERSHIP CARD RENEWAL\n\nMembers whose cards expire this year can renew them at their constituency office from Monday 4 January 2027. Bring your old card and your Ghana Card.\n\nRenewal is free of charge. Anyone asking for payment to renew a card is not acting for the party.",
  },
  {
    by: "akosua",
    approver: "kwabena",
    format: "TEXT",
    status: "REVOKED",
    daysAgo: 28,
    revokedDaysAgo: 26,
    reason: "Venue changed. See the updated notice from National Headquarters.",
    title: "NEC meeting venue (superseded)",
    content:
      "NATIONAL EXECUTIVE COMMITTEE MEETING\n\nThe National Executive Committee meeting on Saturday 9 January 2027 will be held at the Accra International Conference Centre at 10am. Members should arrive by 9.30am.",
  },
  {
    by: "akosua",
    approver: "kwabena",
    format: "TEXT",
    status: "PUBLISHED",
    daysAgo: 26,
    title: "NEC meeting venue (updated)",
    content:
      "UPDATED NOTICE: NATIONAL EXECUTIVE COMMITTEE MEETING\n\nThe National Executive Committee meeting on Saturday 9 January 2027 will now be held at the party headquarters, Asylum Down, Accra, at 10am.\n\nThe earlier notice naming a different venue has been withdrawn.",
  },
  {
    by: "akosua",
    format: "TEXT",
    status: "PENDING_APPROVAL",
    daysAgo: 2,
    title: "Regional coordinators' meeting",
    content:
      "REGIONAL COORDINATORS' MEETING\n\nAll regional communication coordinators are invited to a planning meeting on Wednesday 6 January 2027 at 11am at the party headquarters. Please confirm attendance with the National Communications Directorate by Monday 4 January.",
  },
  {
    by: "kwabena",
    approver: "akosua",
    format: "IMAGE",
    status: "APPROVED",
    daysAgo: 1,
    title: "Season's greetings",
    content:
      "SEASON'S GREETINGS\n\nThe New Patriotic Party wishes all members and the people of Ghana a peaceful Christmas and a prosperous New Year.\n\nPlease travel safely and look out for one another.",
  },
  {
    by: "akosua",
    format: "TEXT",
    status: "DRAFT",
    daysAgo: 0,
    title: "Youth volunteer drive (draft)",
    content:
      "YOUTH VOLUNTEER DRIVE\n\nThe youth wing is looking for volunteers to support constituency communication teams in the new year. Details on how to register will follow.",
  },

  // ---- Weija Gbawe Constituency Elections Committee (no approval step) ----
  {
    by: "ama",
    format: "TEXT",
    status: "PUBLISHED",
    daysAgo: 40,
    title: "Polling station elections rescheduled",
    content:
      "NOTICE TO ALL POLLING STATION EXECUTIVES\n\nThe polling station executive elections earlier scheduled for Saturday 12 December 2026 have been moved to Saturday 16 January 2027.\n\nAll aspirants should report to the constituency office by 9am on the day.",
  },
  {
    by: "yaw",
    format: "IMAGE",
    status: "PUBLISHED",
    daysAgo: 33,
    title: "Nomination forms available",
    content:
      "NOMINATION FORMS NOW AVAILABLE\n\nForms for polling station executive positions are available at the constituency office from Monday 30 November to Friday 11 December 2026, 9am to 4pm.\n\nForms are free. Completed forms must be submitted in person.",
  },
  {
    by: "yaw",
    format: "IMAGE",
    status: "REVOKED",
    daysAgo: 22,
    revokedDaysAgo: 20,
    reason: "Vetting dates changed. The corrected schedule has been published.",
    title: "Vetting schedule (superseded)",
    content:
      "VETTING OF ASPIRANTS\n\nVetting of all aspirants will take place on Tuesday 15 December 2026 at the constituency office from 9am. Bring your nomination receipt and Ghana Card.",
  },
  {
    by: "ama",
    format: "TEXT",
    status: "PUBLISHED",
    daysAgo: 20,
    title: "Vetting schedule (corrected)",
    content:
      "VETTING OF ASPIRANTS: CORRECTED DATES\n\nVetting will now take place on Thursday 17 and Friday 18 December 2026 at the constituency office from 9am. Aspirants will be called in the order their forms were received.\n\nThe earlier notice is withdrawn.",
  },
  {
    by: "ama",
    format: "PDF",
    status: "PUBLISHED",
    daysAgo: 0,
    title: "Cleared aspirants and appeals",
    content:
      "LIST OF CLEARED ASPIRANTS\n\nThe Constituency Elections Committee has completed vetting for the polling station executive elections.\n\nThe list of cleared aspirants for each polling station is posted at the constituency office and at every polling station centre.\n\nAspirants who wish to appeal must do so in writing to the Committee by Wednesday 23 December 2026. Appeals received after that date will not be considered.",
  },
  {
    by: "yaw",
    format: "PDF",
    status: "DRAFT",
    daysAgo: 3,
    title: "Election day guidelines (draft)",
    content:
      "ELECTION DAY GUIDELINES\n\nVoting will open at 8am and close at 2pm. Only members on the polling station register may vote. Bring your membership card.",
  },

  // ---- Ablekuma Central Constituency Executive ----
  {
    by: "efua",
    format: "TEXT",
    status: "PUBLISHED",
    daysAgo: 30,
    title: "Community clean-up exercise",
    content:
      "COMMUNITY CLEAN-UP EXERCISE\n\nThe constituency executive invites all members to a clean-up exercise on Saturday 5 December 2026 from 7am, starting at the constituency office.\n\nBring your own tools. Water and refreshments will be provided.",
  },
  {
    by: "efua",
    format: "IMAGE",
    status: "PUBLISHED",
    daysAgo: 12,
    title: "Free health screening",
    content:
      "FREE HEALTH SCREENING\n\nFree blood pressure, blood sugar and eye screening for all residents on Saturday 19 December 2026, 8am to 3pm, at the constituency office.\n\nEveryone is welcome. No registration needed.",
  },
  {
    by: "kofi",
    format: "TEXT",
    status: "PUBLISHED", // later withdrawn by the account revocation below
    daysAgo: 15,
    title: "Patrons' meeting",
    content:
      "CONSTITUENCY PATRONS' MEETING\n\nAll constituency patrons are invited to a meeting on Sunday 27 December 2026 at 3pm at the constituency office.",
  },

  // ---- Ayawaso West Wuogon Constituency Secretariat (approval by an admin) ----
  {
    by: "kojo",
    approver: "admin",
    format: "TEXT",
    status: "PUBLISHED",
    daysAgo: 10,
    title: "Annual delegates' conference",
    content:
      "ANNUAL DELEGATES' CONFERENCE\n\nThe constituency annual delegates' conference will be held on Saturday 30 January 2027 at 9am. Polling station executives should confirm their delegates with the secretariat by Friday 15 January 2027.",
  },
  {
    by: "kojo",
    format: "TEXT",
    status: "PENDING_APPROVAL",
    daysAgo: 1,
    title: "Women's wing meeting",
    content:
      "WOMEN'S WING MEETING\n\nThe constituency women's wing will meet on Tuesday 12 January 2027 at 4pm at the secretariat. All polling station women's organisers should attend.",
  },

  // ---- Old Weija Polling Station Executive ----
  {
    by: "abena",
    format: "TEXT",
    status: "PUBLISHED",
    daysAgo: 8,
    title: "Polling station members' meeting",
    content:
      "POLLING STATION MEMBERS' MEETING\n\nAll members of this polling station are invited to a meeting on Sunday 3 January 2027 at 4pm at the usual meeting place. We will discuss arrangements for the executive elections.",
  },
  {
    by: "abena",
    format: "TEXT",
    status: "DRAFT",
    daysAgo: 0,
    title: "Thank-you note (draft)",
    content: "Thank you to everyone who came to the meeting. A summary of what we agreed will follow.",
  },
];

async function main() {
  const password = process.env.DEMO_OFFICER_PASSWORD;
  if (!password || password.length < 10) throw new Error("Set DEMO_OFFICER_PASSWORD (10+ characters).");

  const { and, asc, eq, like } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { user } = await import("../src/db/auth-schema");
  const { auditLog, communications, organizations } = await import("../src/db/domain-schema");
  const { createAccount } = await import("../src/server/accounts");
  const comms = await import("../src/server/comms");
  const { logAudit } = await import("../src/server/audit");
  type Actor = import("../src/server/actor").Actor;

  const existing = await db.select({ id: user.id }).from(user).where(like(user.email, "%@demo.invalid"));
  if (existing.length) throw new Error("Demo data already exists. Run pnpm demo:clear first.");

  const [adminRow] = await db.select().from(user).where(eq(user.role, "admin")).limit(1);
  if (!adminRow) throw new Error("No admin found. Run pnpm db:seed first.");
  const admin: Actor = {
    id: adminRow.id,
    name: adminRow.name,
    isAdmin: true,
    orgId: adminRow.orgId ?? null,
    commsRole: "HQ",
    twoFactorEnabled: Boolean(adminRow.twoFactorEnabled),
    memberOrgIds: adminRow.orgId ? [adminRow.orgId] : [],
    hqMember: true,
    managerOrgIds: [],
  };

  // Organisations: the two from db:seed plus three demo offices.
  const byName = async (name: string) =>
    (await db.select().from(organizations).where(eq(organizations.name, name)))[0];
  const hq = await byName("NPP National Headquarters");
  const weija = await byName("Weija Gbawe Constituency Elections Committee");
  if (!hq || !weija) throw new Error("Seed organisations missing. Run pnpm db:seed first.");
  const ensureOrg = async (v: typeof organizations.$inferInsert) =>
    (await byName(v.name)) ?? (await db.insert(organizations).values(v).returning())[0];
  const ablekuma = await ensureOrg({
    name: "Ablekuma Central Constituency Executive",
    level: "CONSTITUENCY",
    parentId: hq.id,
    jurisdictionLabel: "Valid for Ablekuma Central constituency matters only.",
    approvalRequired: false,
  });
  const ayawaso = await ensureOrg({
    name: "Ayawaso West Wuogon Constituency Secretariat",
    level: "CONSTITUENCY",
    parentId: hq.id,
    jurisdictionLabel: "Valid for Ayawaso West Wuogon constituency matters only.",
    approvalRequired: true,
  });
  const oldWeija = await ensureOrg({
    name: "Old Weija Polling Station Executive",
    level: "POLLING_STATION",
    parentId: weija.id,
    jurisdictionLabel: "Valid for members of this polling station only.",
    approvalRequired: false,
  });
  const ORG = { HQ: hq, WEIJA: weija, ABLEKUMA: ablekuma, AYAWASO: ayawaso, OLDWEIJA: oldWeija };

  // Officers
  const now = Date.now();
  const actors = {} as Record<OfficerKey, Actor>;
  for (const [key, o] of Object.entries(OFFICERS) as [OfficerKey, (typeof OFFICERS)[OfficerKey]][]) {
    const email = `${o.name.toLowerCase().replace(/[^a-z]+/g, ".")}@demo.invalid`;
    const id = await createAccount(admin, {
      name: o.name,
      phone: o.phone,
      email,
      password,
      orgId: ORG[o.org].id,
      commsRole: o.role,
    });
    const created = new Date(now - (49 - Object.keys(actors).length) * DAY);
    await db.update(user).set({ createdAt: created, updatedAt: created }).where(eq(user.id, id));
    actors[key] = {
      id,
      name: o.name,
      isAdmin: false,
      orgId: ORG[o.org].id,
      commsRole: o.role,
      twoFactorEnabled: false,
      memberOrgIds: [ORG[o.org].id],
      hqMember: o.role === "HQ",
      managerOrgIds: [],
    };
  }
  // Date the "account created" audit entries to match.
  for (const a of Object.values(actors)) {
    const [u] = await db.select({ createdAt: user.createdAt }).from(user).where(eq(user.id, a.id));
    const rows = await db.select().from(auditLog).where(eq(auditLog.action, "ACCOUNT_CREATED"));
    const row = rows.find((r) => (r.metadata as { targetAccountId?: string } | null)?.targetAccountId === a.id);
    if (row) await db.update(auditLog).set({ timestamp: u.createdAt }).where(eq(auditLog.id, row.id));
  }
  console.log(`officers ${Object.keys(actors).length}`);

  const pick = (k: string): Actor => (k === "admin" ? admin : actors[k as OfficerKey]);
  const summary: Record<string, number> = {};

  for (const m of MESSAGES) {
    const author = pick(m.by);
    const id = await comms.createDraft(author, { title: m.title, format: m.format, canonicalContent: m.content });
    const org = Object.values(ORG).find((o) => o.id === author.orgId)!;
    if (m.status !== "DRAFT") {
      if (org.approvalRequired) {
        await comms.submitForApproval(author, id);
        if (m.status !== "PENDING_APPROVAL") await comms.approve(pick(m.approver ?? "admin"), id);
      }
      if (m.status === "PUBLISHED" || m.status === "REVOKED") await comms.publish(author, id);
      if (m.status === "REVOKED") await comms.revoke(author, id, m.reason ?? "Withdrawn.");
    }

    // Spread the timeline: draft, then each later step a couple of hours apart.
    if (m.daysAgo > 0) {
      const base = now - m.daysAgo * DAY - 9 * HOUR + (MESSAGES.indexOf(m) % 5) * 37 * 60_000;
      const events = await db
        .select()
        .from(auditLog)
        .where(eq(auditLog.communicationId, id))
        .orderBy(asc(auditLog.timestamp));
      let publishedAt: Date | null = null;
      for (const [i, e] of events.entries()) {
        const t =
          e.action === "REVOKED" && m.revokedDaysAgo !== undefined
            ? new Date(now - m.revokedDaysAgo * DAY - 6 * HOUR)
            : new Date(base + i * 2 * HOUR);
        if (e.action === "PUBLISHED") publishedAt = t;
        await db.update(auditLog).set({ timestamp: t }).where(eq(auditLog.id, e.id));
      }
      await db
        .update(communications)
        .set({ createdAt: new Date(base), ...(publishedAt ? { publishedAt } : {}) })
        .where(eq(communications.id, id));
    }
    summary[m.status] = (summary[m.status] ?? 0) + 1;
  }

  // A compromised account: revoking it withdraws what it published (FR-22).
  const kofi = actors.kofi;
  const revokedAt = new Date(now - 6 * DAY);
  await db.update(user).set({ banned: true, banReason: "Phone reported stolen" }).where(eq(user.id, kofi.id));
  const flagged = await db
    .update(communications)
    .set({ status: "REVOKED" })
    .where(and(eq(communications.authorId, kofi.id), eq(communications.status, "PUBLISHED")))
    .returning({ id: communications.id });
  for (const c of flagged) {
    await logAudit({
      action: "REVOKED",
      actorId: admin.id,
      communicationId: c.id,
      metadata: { reason: "The issuing officer's account was revoked.", cascade: true },
    });
  }
  await logAudit({
    action: "ACCOUNT_DISABLED",
    actorId: admin.id,
    metadata: { targetAccountId: kofi.id, communicationsFlagged: flagged.length, reason: "Phone reported stolen" },
  });
  const ids = flagged.map((f) => f.id);
  const recent = await db.select().from(auditLog).where(eq(auditLog.actorId, admin.id));
  for (const r of recent) {
    const target = (r.metadata as { targetAccountId?: string } | null)?.targetAccountId;
    if ((r.action === "REVOKED" && r.communicationId && ids.includes(r.communicationId)) || (r.action === "ACCOUNT_DISABLED" && target === kofi.id)) {
      await db.update(auditLog).set({ timestamp: revokedAt }).where(eq(auditLog.id, r.id));
    }
  }
  summary.REVOKED = (summary.REVOKED ?? 0) + flagged.length;
  summary.PUBLISHED -= flagged.length;

  console.log("messages", JSON.stringify(summary));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
