// Client-safe copies of the database enums (the schema module pulls in
// drizzle, which has no place in a browser bundle). domain-schema.ts builds
// its pgEnums from these, so the two can never drift.

export const ORG_LEVELS = ["HQ", "CONSTITUENCY", "POLLING_STATION"] as const;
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
] as const;

export type OrgLevel = (typeof ORG_LEVELS)[number];
export type CommFormat = (typeof COMM_FORMATS)[number];
export type CommStatus = (typeof COMM_STATUSES)[number];
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const LEVEL_LABEL: Record<OrgLevel, string> = {
  HQ: "National HQ",
  CONSTITUENCY: "Constituency",
  POLLING_STATION: "Polling station",
};

export const FORMAT_LABEL: Record<CommFormat, string> = { TEXT: "Text", IMAGE: "Image flyer", PDF: "PDF letter" };

export const AUDIT_LABEL: Record<AuditAction, string> = {
  DRAFTED: "Drafted",
  SUBMITTED: "Sent for approval",
  APPROVED: "Approved",
  PUBLISHED: "Published",
  REVOKED: "Revoked",
  ACCOUNT_CREATED: "Account created",
  ACCOUNT_DISABLED: "Account revoked",
};
