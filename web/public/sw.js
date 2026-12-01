/* global self, caches, URL, fetch, setTimeout */
const CACHE_NAME = 'cc-shell-v1';
const API_CACHE = 'cc-api-v1';
const API_MAX_ENTRIES = 80;
const API_SLOW_MS = 6000;

// The page registers this worker as /sw.js?api=<origin> when the API is on another origin.
const apiOrigin = (() => {
  try {
    return new URL(self.location.href).searchParams.get('api') || self.location.origin;
  } catch {
    return self.location.origin;
  }
})();

// Only public listings that are the same for every visitor. Product detail, chat, account and
// merchant endpoints can differ per user, so they are never stored.
const CACHEABLE_API = /^\/api\/v1\/(products\/search|categories|zones|branches\/(nearby|map)|exchange-rates\/current)$/;

async function trimApiCache(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - API_MAX_ENTRIES)).map((k) => cache.delete(k)));
}

/**
 * Network first, so prices are fresh whenever the phone is online. When the network fails, or is
 * slower than API_SLOW_MS and a saved copy exists, the saved copy is shown instead (a weak
 * mobile connection is the normal case, not the exception).
 */
async function apiNetworkFirst(event) {
  const request = event.request;
  const cache = await caches.open(API_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      event.waitUntil(cache.put(request, copy).then(() => trimApiCache(cache)));
    }
    return res;
  });
  if (!cached) return network;
  return Promise.race([network, new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), API_SLOW_MS))]).catch(() => cached);
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== API_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === apiOrigin && CACHEABLE_API.test(url.pathname)) {
    event.respondWith(apiNetworkFirst(event));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/index.html')));
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname === '/icon.svg' || url.pathname === '/manifest.webmanifest') {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        });
      }),
    );
  }
});

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'Cambodia Commerce';
  const body = data.body || 'New price or shop update';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon.svg',
      badge: '/icon.svg',
    }),
  );
});
