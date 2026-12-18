/**
 * BenchBuddy Service Worker
 * Offline-first PWA shell with strict relative paths for GitHub Pages subpath hosting.
 * Never intercepts or caches Gemini API requests (generativelanguage.googleapis.com).
 */

const CACHE_NAME = 'benchbuddy-cache-v2.0';
const CDN_CACHE_NAME = 'benchbuddy-cdn-v1';
const ALLOWED_CACHES = new Set([CACHE_NAME, CDN_CACHE_NAME]);

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './db.js',
  './export.js',
  './backup.js',
  './camera.js',
  './vision.js',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

const RUNTIME_CDN_HOSTS = new Set([
  'cdn.tailwindcss.com',
  'cdn.jsdelivr.net',
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        try {
          await cache.addAll(CORE_ASSETS);
        } catch (_err) {
          // Fallback: cache each core asset individually so one transient failure
          // never blocks the rest of the offline shell from caching.
          await Promise.allSettled(
            CORE_ASSETS.map((asset) => cache.add(asset))
          );
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => !ALLOWED_CACHES.has(name))
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET requests.
  if (request.method !== 'GET') {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch (_err) {
    return;
  }

  // Only handle http(s) requests.
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  // CRITICAL: Never intercept or cache Gemini Vision API requests.
  if (
    url.hostname === 'generativelanguage.googleapis.com' ||
    url.hostname.endsWith('.generativelanguage.googleapis.com')
  ) {
    return;
  }

  // Runtime Stale-While-Revalidate cache for CDN assets (Tailwind CSS & JSZip).
  if (RUNTIME_CDN_HOSTS.has(url.hostname)) {
    event.respondWith(staleWhileRevalidate(request, CDN_CACHE_NAME));
    return;
  }

  // Only intercept same-origin requests from here on.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Navigation / HTML documents: Network-first with offline cache fallback.
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(networkFirstDocument(request));
    return;
  }

  // Same-origin app shell & static assets: Cache-first with background refresh.
  event.respondWith(cacheFirstWithRefresh(request, CACHE_NAME));
});

async function networkFirstDocument(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      cache.put(request, networkResponse.clone()).catch(() => {});
    }
    return networkResponse;
  } catch (_err) {
    const cachedDirect = await cache.match(request);
    if (cachedDirect) {
      return cachedDirect;
    }
    const cachedIndex = await cache.match('./index.html');
    if (cachedIndex) {
      return cachedIndex;
    }
    const cachedRoot = await cache.match('./');
    if (cachedRoot) {
      return cachedRoot;
    }
    return new Response('BenchBuddy is offline and the app shell is not cached yet.', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function cacheFirstWithRefresh(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) {
    return networkResponse;
  }

  return new Response('', { status: 504, statusText: 'Offline' });
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const fetchPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await fetchPromise;
  if (networkResponse) {
    return networkResponse;
  }

  return new Response('', { status: 504, statusText: 'Offline' });
}
