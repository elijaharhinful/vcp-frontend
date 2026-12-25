// Client-safe helpers for the click-to-share flow. The app never sends
// anything itself: it opens the officer's own WhatsApp with the text filled in.

/** The public result page for one message, as a full link WhatsApp turns blue. */
export function verifyUrl(id: string, host: string): string {
  const scheme = /^(localhost|127\.|192\.168\.)/.test(host) ? "http" : "https";
  return `${scheme}://${host}/verify/${id}`;
}

/**
 * Fixed ending of every shared message. The ID keeps its own line because
 * screenshots kill links: people must still be able to type it.
 */
export function verifyLine(id: string, host: string): string {
  return `Verify: ${id}\nTap to check: ${verifyUrl(id, host)}`;
}

export function shareBody(canonicalContent: string, id: string, host: string): string {
  return `${canonicalContent}\n\n${verifyLine(id, host)}`;
}

/** Where to go after sign-in: only pages inside the communicator app, never another site. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !/^\/communicator(\/[A-Za-z0-9/_-]*)?$/.test(next)) return "/communicator";
  return next;
}

/** A link an author can send to approvers: sign in, then land on the message. */
export function approvalLink(origin: string, id: string): string {
  return `${origin}/login?next=${encodeURIComponent(`/communicator/${id}`)}`;
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Accra",
  });
}

export function formatDate(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Accra" });
}

/** "21 Dec" this year, "21 Dec 2025" otherwise: keeps table date columns narrow. */
export function formatShortDate(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear();
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "Africa/Accra",
  });
}
