import { API_ORIGIN } from "@/lib/config";
import type { VerifyResultDto } from "@/lib/api/generated/model";

// Server-side verify lookup for the public result page. Deliberately uses plain
// fetch (not the axios client) so /verify/[id] stays SSR/cacheable and
// dependency-light (PRD FR-16/FR-19). Revalidates so a hot ID is served from
// cache during a spike, matching the backend's own Redis cache TTL.
export async function fetchVerifyResult(
  id: string,
): Promise<VerifyResultDto | null> {
  try {
    const res = await fetch(
      `${API_ORIGIN}/api/verify/${encodeURIComponent(id)}`,
      { next: { revalidate: 60 } },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: VerifyResultDto };
    return body.data ?? null;
  } catch {
    return null;
  }
}
