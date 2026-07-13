// Token storage for the communicator app. The axios mutator reads
// `vcp_access_token` from localStorage on every request; we keep the refresh
// token alongside it. Client-only (guards against SSR access).

const ACCESS_KEY = "vcp_access_token";
const REFRESH_KEY = "vcp_refresh_token";

export function setTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function clearTokens(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}
