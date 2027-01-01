const CACHE = 'mybible-static-v1';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new URL('./', self.registration.scope));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('mybible-static-') && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\/api\/library(?:\/b[a-f0-9]{24})?$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      try {
        const response = await fetch(request);
        if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
        return response;
      } catch {
        if (cached) return cached;
        throw new Error('This book is not available offline yet.');
      }
    })());
    return;
  }
  if (url.pathname.includes('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(new URL('./', self.registration.scope), response.clone());
        }
        return response;
      } catch {
        return (await caches.match(request)) || (await caches.match(new URL('./', self.registration.scope)));
      }
    })());
    return;
  }
  if (url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      const fresh = fetch(request).then(async (response) => {
        if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
        return response;
      }).catch(() => cached);
      return cached || fresh;
    })());
  }
});
