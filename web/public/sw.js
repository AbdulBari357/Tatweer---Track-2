// Keeps the app itself on the phone, so a producer can add customers with no signal.
// API answers are never stored here.
const CACHE = "return-2";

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
        const copy = fresh.clone();
        e.waitUntil(saveApp().then(() => caches.open(CACHE)).then((c) => c.put(e.request, copy))); // a new version, font or picture
        return fresh;
      }),
    );
  }
});
