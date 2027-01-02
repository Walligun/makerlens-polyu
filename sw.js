/**
 * MakerLens v5.0 — Offline-First PWA Service Worker
 * PolyU Industrial Centre (IC) IE Maker Lab Solutions Challenge 2026/27 (Entry IEML-CHA-22)
 *
 * Ensures bench tablets & student smartphones in PolyU IC basement bays retain instant
 * access to tool locations, machine SOP safety gates, CV offcut sizing, Best-of-4 2D
 * multi-sheet nesting, kerf-compensated SVG/DXF export, and scannable bench QR deep-links.
 */
const CACHE_NAME = 'makerlens-v50';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './js/nesting-and-qr.js',
  './assets/makerlens_nb3_2k_hero.jpg',
  './hardware/esp32_led_beacon.ino',
  './hardware/raspi_opencv_kiosk.py'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first with background refresh; ignoreSearch supports bench QR deep-links (?tab=copilot&zone=A1)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cachedResponse) => {
      const networkFetch = fetch(req)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || networkFetch;
    })
  );
});
