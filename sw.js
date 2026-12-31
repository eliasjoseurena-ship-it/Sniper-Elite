// Always ask the server for the newest files; use saved copies only when offline.
const CACHE = 'sniper-elite';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Libraries never change in place (a new version gets a new folder), so skip the network
    if (request.url.includes('/vendor/')) {
      const kept = await cache.match(request.url);
      if (kept) return kept;
    }
    try {
      const fresh = await fetch(request.url, { cache: 'no-cache' });
      if (fresh.ok) e.waitUntil(cache.put(request.url, fresh.clone()));
      return fresh;
    } catch (err) {
      const saved = await cache.match(request.url, { ignoreSearch: true });
      if (saved) return saved;
      throw err;
    }
  })());
});
