const CACHE_NAME = 'steel-gear-rogue-v9';
const CORE_ASSETS = [
  '../index.html',
  './manifest.webmanifest',
  './app-icon.svg',
  './firebase_config.json',
  './vendor/three.min.js',
  './models3d_blender_aaa.js',
  './models3d_hq.js',
  './models3d.js',
  './icons.js',
  './bgm_engine.js',
  './cloud_backend.js',
  './story_cartoon.js',
  './standalone.js',
  './mobile_controls.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (
    event.request.url.indexOf('/api/') !== -1 ||
    event.request.url.indexOf('/admin') !== -1 ||
    event.request.url.indexOf('firebaseio.com') !== -1
  ) {
    return; // Never cache live backend API, admin console, or Firebase requests
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
