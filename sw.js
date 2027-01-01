// These constants are replaced with the exact static build inventory.
const cacheName = "flipbeat-shell-10bbb21492b4fb07";
const files = ["app.js","art.svg","equalizer.js","icon-192.png","icon-512.png","icon.png","index.html","licenses/@fontsource-manrope-LICENSE.txt","licenses/lucide-static-LICENSE.txt","licenses/music-metadata-LICENSE.txt.txt","manifest.webmanifest","node_modules/@fontsource/manrope/600.css","node_modules/@fontsource/manrope/800.css","node_modules/@fontsource/manrope/files/manrope-cyrillic-600-normal.woff2","node_modules/@fontsource/manrope/files/manrope-cyrillic-800-normal.woff2","node_modules/@fontsource/manrope/files/manrope-cyrillic-ext-600-normal.woff2","node_modules/@fontsource/manrope/files/manrope-cyrillic-ext-800-normal.woff2","node_modules/@fontsource/manrope/files/manrope-extra-600-normal.woff2","node_modules/@fontsource/manrope/files/manrope-extra-800-normal.woff2","node_modules/@fontsource/manrope/files/manrope-greek-600-normal.woff2","node_modules/@fontsource/manrope/files/manrope-greek-800-normal.woff2","node_modules/@fontsource/manrope/files/manrope-latin-600-normal.woff2","node_modules/@fontsource/manrope/files/manrope-latin-800-normal.woff2","node_modules/@fontsource/manrope/files/manrope-latin-ext-600-normal.woff2","node_modules/@fontsource/manrope/files/manrope-latin-ext-800-normal.woff2","node_modules/@fontsource/manrope/files/manrope-vietnamese-600-normal.woff2","node_modules/@fontsource/manrope/files/manrope-vietnamese-800-normal.woff2","node_modules/lucide-static/icons/arrow-down-up.svg","node_modules/lucide-static/icons/arrow-left.svg","node_modules/lucide-static/icons/audio-lines.svg","node_modules/lucide-static/icons/audio-waveform.svg","node_modules/lucide-static/icons/blend.svg","node_modules/lucide-static/icons/check.svg","node_modules/lucide-static/icons/circle-help.svg","node_modules/lucide-static/icons/ellipsis.svg","node_modules/lucide-static/icons/expand.svg","node_modules/lucide-static/icons/folder-plus.svg","node_modules/lucide-static/icons/heart.svg","node_modules/lucide-static/icons/layout-grid.svg","node_modules/lucide-static/icons/library.svg","node_modules/lucide-static/icons/list-music.svg","node_modules/lucide-static/icons/list-x.svg","node_modules/lucide-static/icons/list.svg","node_modules/lucide-static/icons/moon.svg","node_modules/lucide-static/icons/pencil.svg","node_modules/lucide-static/icons/play.svg","node_modules/lucide-static/icons/plus.svg","node_modules/lucide-static/icons/repeat.svg","node_modules/lucide-static/icons/rotate-ccw.svg","node_modules/lucide-static/icons/search.svg","node_modules/lucide-static/icons/shuffle.svg","node_modules/lucide-static/icons/skip-back.svg","node_modules/lucide-static/icons/skip-forward.svg","node_modules/lucide-static/icons/sliders-horizontal.svg","node_modules/lucide-static/icons/trash-2.svg","node_modules/lucide-static/icons/user-round.svg","node_modules/lucide-static/icons/volume-2.svg","node_modules/lucide-static/icons/volume-x.svg","node_modules/lucide-static/icons/x.svg","offline.js","reader.js","style.css","tags.js","touch.png"];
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
