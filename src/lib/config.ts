// Single source for the two origins the app talks to. The verify origin is the
// one baked into published communications (TRD §11), kept in one place so a
// future custom domain is one change.
export const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_ORIGIN ?? "http://localhost:5001";

export const VERIFY_ORIGIN =
  process.env.NEXT_PUBLIC_VERIFY_ORIGIN ?? "http://localhost:3000";

// Host without scheme, matching the fixed verify line the backend renders.
export const VERIFY_HOST = VERIFY_ORIGIN.replace(/^https?:\/\//, "");
