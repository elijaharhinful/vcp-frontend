import { betterAuth } from "better-auth";
import { ORG_LEVELS } from "./enums";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, phoneNumber, twoFactor } from "better-auth/plugins";
import { db, schema } from "@/db";

// Party level of a communicator. Platform admins have the Better Auth role
// "admin"; everyone else is "user" and acts within their organization.
// An officer's role follows the level of their office.
export const COMMS_ROLES = ORG_LEVELS;
export type CommsRole = (typeof COMMS_ROLES)[number];

const siteUrl =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const auth = betterAuth({
  appName: "NPP Verify",
  baseURL: siteUrl,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    // Accounts are created by an admin only (FR-1). No public sign-up.
    disableSignUp: true,
    minPasswordLength: 10,
  },
  user: {
    additionalFields: {
      orgId: { type: "string", required: false, input: false },
      commsRole: { type: "string", required: false, input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 12, // 12 hours
    updateAge: 60 * 60, // refresh daily use without a long-lived token
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: { sameSite: "strict" },
  },
  // Login, code and reset endpoints are rate-limited per IP. Stored in Postgres
  // so limits hold across serverless instances without Redis.
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 300, max: 5 },
      "/sign-in/phone-number": { window: 300, max: 5 },
      "/two-factor/verify-totp": { window: 300, max: 5 },
      "/two-factor/enable": { window: 300, max: 5 },
    },
  },
  plugins: [
    phoneNumber({
      // Officers sign in with phone + password; SMS codes are not used.
      sendOTP: () => {
        throw new Error("SMS one-time codes are not enabled.");
      },
    }),
    twoFactor({ issuer: "NPP Verify", skipVerificationOnEnable: false }),
    admin({ defaultRole: "user", adminRoles: ["admin"] }),
    nextCookies(), // must stay last
  ],
});

export type Session = typeof auth.$Infer.Session;
