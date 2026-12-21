// Client-safe copies of the database enums (the schema module pulls in
// drizzle, which has no place in a browser bundle). domain-schema.ts builds
// its pgEnums from these, so the two can never drift.

// The party's structure, top down, plus wings and directorates (Women's wing,
// Youth wing, TESCON, Nasara, Communications directorate) at any level.
export const ORG_LEVELS = ["HQ", "REGION", "CONSTITUENCY", "ELECTORAL_AREA", "POLLING_STATION", "WING"] as const;
export const COMM_FORMATS = ["TEXT", "IMAGE", "PDF"] as const;
export const COMM_STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "PUBLISHED", "REVOKED"] as const;
export const AUDIT_ACTIONS = [
  "DRAFTED",
  "SUBMITTED",
  "APPROVED",
  "PUBLISHED",
  "REVOKED",
  "ACCOUNT_CREATED",
  "ACCOUNT_DISABLED",
  "ACCOUNT_RESTORED",
  "PASSWORD_RESET",
  "ORG_CREATED",
  "ORG_UPDATED",
  "MEMBERSHIP_CHANGED",
  "DRAFT_DELETED",
] as const;

export type OrgLevel = (typeof ORG_LEVELS)[number];
export type CommFormat = (typeof COMM_FORMATS)[number];
export type CommStatus = (typeof COMM_STATUSES)[number];
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const LEVEL_LABEL: Record<OrgLevel, string> = {
  HQ: "National HQ",
  REGION: "Region",
  CONSTITUENCY: "Constituency",
  ELECTORAL_AREA: "Electoral area",
  POLLING_STATION: "Polling station",
  WING: "Wing or directorate",
};

/** Depth in the structure; a parent must sit higher (lower number). Wings fit anywhere. */
export const LEVEL_RANK: Record<OrgLevel, number> = {
  HQ: 0,
  REGION: 1,
  CONSTITUENCY: 2,
  ELECTORAL_AREA: 3,
  POLLING_STATION: 4,
  WING: 5,
};

export function canBeParent(parent: OrgLevel, child: OrgLevel): boolean {
  if (child === "HQ") return false;
  if (child === "WING") return true;
  return parent !== "WING" && LEVEL_RANK[parent] < LEVEL_RANK[child];
}

/** Suggested scope line for a new office of each level. */
export const LEVEL_SCOPE_HINT: Record<OrgLevel, string> = {
  HQ: "National headquarters release. Valid nationwide.",
  REGION: "Valid for matters in this region only.",
  CONSTITUENCY: "Valid for local constituency matters only.",
  ELECTORAL_AREA: "Valid for this electoral area only.",
  POLLING_STATION: "Valid for this polling station only.",
  WING: "Valid for matters of this wing only.",
};

export const FORMAT_LABEL: Record<CommFormat, string> = { TEXT: "Text", IMAGE: "Image flyer", PDF: "PDF letter" };

export const AUDIT_LABEL: Record<AuditAction, string> = {
  DRAFTED: "Drafted",
  SUBMITTED: "Sent for approval",
  APPROVED: "Approved",
  PUBLISHED: "Published",
  REVOKED: "Revoked",
  ACCOUNT_CREATED: "Account created",
  ORG_CREATED: "Organisation created",
  ORG_UPDATED: "Organisation changed",
  MEMBERSHIP_CHANGED: "Offices or manager changed",
  DRAFT_DELETED: "Draft deleted",
  ACCOUNT_DISABLED: "Account revoked",
  ACCOUNT_RESTORED: "Account restored",
  PASSWORD_RESET: "Password reset by admin",
};
