// Plays offline. Fresh files win when there is a connection, so there is no version to bump.
const CACHE = 'nonet';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/engine.js', 'js/bank.js', 'js/scenes.js', 'js/fx.js', 'js/sheet.js',
  ...['zen-antique', 'marcellus', 'yeseva-one', 'titan-one', 'bricolage-grotesque', 'archivo-black'].map(f => `fonts/${f}.woff2`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { signal: AbortSignal.timeout(4000) });
      if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch (err) {
      const kept = await cache.match(e.request, { ignoreSearch: true });
      if (kept) return kept;
      throw err;
    }
  })());
});
