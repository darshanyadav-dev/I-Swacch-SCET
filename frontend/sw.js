const CACHE_NAME = 'iswachh-scet-v1';
const APP_SHELL = [
  '/',
  '/scan',
  '/floor',
  '/admin',
  '/css/styles.css',
  '/js/api.js',
  '/js/offline-queue.js',
  '/js/scan.js',
  '/js/floor.js',
  '/js/admin.js',
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => null)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.url.includes('/api/') || request.url.includes('/uploads/')) {
    return;
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => null);
        return response;
      })
      .catch(() => caches.match(request))
  );
});
