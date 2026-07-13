import { VERIFY_HOST } from "@/lib/config";

// The fixed verification line the backend appends to TEXT (FR-8). Rebuilt
// client-side so the share action needs no extra round-trip.
export function verifyLine(id: string): string {
  return `Verify: ${id} · ${VERIFY_HOST}`;
}

export function shareBody(canonicalContent: string, id: string): string {
  return `${canonicalContent}\n\n${verifyLine(id)}`;
}

// Click-to-share deep link (PRD §7.4 / FR-11). Opens the communicator's OWN
// WhatsApp with the finished message pre-filled; the app never sends anything
// itself and needs no WhatsApp Business API.
export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
