// Single source for the public origin used in the fixed verify line, QR codes
// and metadata (TRD section 11): a custom domain later is one env change.
export function siteOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

export function verifyHost(): string {
  return siteOrigin().replace(/^https?:\/\//, "");
}

export const PILOT_LINE =
  "Pilot. Only messages issued through this platform can be verified here.";
