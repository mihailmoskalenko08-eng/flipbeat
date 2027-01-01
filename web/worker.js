// These constants are replaced with the exact static build inventory.
const cacheName = "flipbeat-shell-__REVISION__";
const files = __FILES__;
const scope = self.registration.scope;
const urls = new Set(files.map((file) => new URL(file, scope).href));
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(
        [...urls].map((url) => new Request(url, { cache: "reload" })),
      );
      // Switch only after the complete shell is cached. Existing windows keep
      // playing and get the new document on their next launch.
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("flipbeat-shell-") && key !== cacheName)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  url.search = "";
  if (url.href === scope) url.pathname += "index.html";
  if (!urls.has(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(url.href)) || fetch(request);
    })(),
  );
});
