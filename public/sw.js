// VCP service worker (TRD §7). Two jobs:
//  1. Precache the app shell so /verify and the landing open instantly, even
//     offline (NFR "Offline resilience").
//  2. Runtime-cache verify result pages stale-while-revalidate so a previously
//     checked ID still shows its last-known result on a degraded network. The
//     page itself renders a "may be out of date" note when served from cache.

const SHELL_CACHE = "vcp-shell-v1";
const RUNTIME_CACHE = "vcp-runtime-v1";
const SHELL = ["/", "/verify", "/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Never cache API calls or cross-origin requests.
  if (url.origin !== self.location.origin) return;

  // Verify result pages: stale-while-revalidate.
  if (url.pathname.startsWith("/verify/")) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // App shell / navigations: cache-first with network fallback to /offline.
  if (request.mode === "navigate") {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).catch(() => caches.match("/offline")),
      ),
    );
  }
});

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}
