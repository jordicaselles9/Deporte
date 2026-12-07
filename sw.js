/* ==========================================================================
   TENSOR — Service Worker (Network-First + Offline Cache Fallback)
   100% relative paths for GitHub Pages subpath compatibility.
   Strictly Network-Only for api.github.com and non-GET requests.
   ========================================================================== */

const CACHE_NAME = 'tensor-pwa-v1';

const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './js/data-catalog.js',
  './js/science.js',
  './js/db.js',
  './js/demo-data.js',
  './js/svg-body.js',
  './js/charts.js',
  './js/modals.js',
  './js/views.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Strict Network-Only for GitHub API & any cross-origin endpoints (never serve stale Gist data)
  if (url.origin !== self.location.origin || url.hostname === 'api.github.com') {
    return;
  }

  // Network-First with Cache Fallback for local TENSOR assets (always picks up fresh GitHub Pages deploys)
  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.ok && networkRes.type === 'basic') {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        })
      )
  );
});
