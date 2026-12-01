const CACHE_NAME = "support-group-app-v6";
const ASSETS = [
  "./",
  "./index.html",
  "./register.html",
  "./login.html",
  "./forgot-password.html",
  "./reset-password.html",
  "./admin.html",
  "./manifest.json",
  "./assets/app-icon.svg",
  "./assets/apc-logo.png",
  "./assets/kwara-state-logo.png",
  "./assets/governor-meeting.png",
  "./assets/governor-portrait.png",
  "./assets/sa-portrait.png",
  "./css/tokens.css",
  "./css/base.css",
  "./css/components.css",
  "./js/data.js",
  "./js/ui.js",
  "./js/config.js",
  "./js/api.js",
  "./js/site-config.js",
  "./js/pages/index.page.js",
  "./js/pages/register.page.js",
  "./js/pages/login.page.js",
  "./js/pages/forgot-password.page.js",
  "./js/pages/reset-password.page.js",
  "./js/pages/member.page.js",
  "./js/pages/info.page.js",
  "./js/pages/leader.page.js",
  "./js/pages/admin.page.js",
  "./pages/leader.html",
  "./pages/admin.html",
  "./pages/member.html",
  "./pages/info.html"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin || requestUrl.pathname.startsWith("/api/")) return;
  if (requestUrl.pathname === "/reset-password.html") return;
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;

    try {
      const response = await fetch(event.request);
      if (response.ok && new URL(event.request.url).origin === self.location.origin) {
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response.clone())));
      }
      return response;
    } catch (error) {
      if (event.request.mode === "navigate") {
        const offlinePage = await caches.match("./index.html");
        if (offlinePage) return offlinePage;
      }
      console.warn("Offline request could not be served from cache.", event.request.url, error);
      return new Response("This page is not available offline.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});
