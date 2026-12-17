// Keeps the app itself on the phone, so a producer can add customers with no signal.
// API answers are never stored here.
const CACHE = "return-1";

async function saveApp() {
  const cache = await caches.open(CACHE);
  const html = await (await fetch("/")).text();
  await cache.addAll(["/", ...html.match(/\/assets\/[^"]+/g)]);
}

self.addEventListener("install", (e) => e.waitUntil(saveApp().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("/")));
  } else if (url.pathname.startsWith("/assets/")) {
    e.respondWith(
      caches.match(e.request).then(async (hit) => {
        if (hit) return hit;
        const fresh = await fetch(e.request);
        e.waitUntil(saveApp()); // a new version is out
        return fresh;
      }),
    );
  }
});
