const CACHE_NAME = 'steel-gear-rogue-v14';
const CORE_ASSETS = [
  './manifest.webmanifest',
  './app-icon.svg',
  './vendor/three.min.js',
  './models3d_blender_aaa.js',
  './models3d_hq.js',
  './models3d.js',
  './icons.js',
  './bgm_engine.js',
  './cloud_backend.js',
  './compliance_and_iap.js',
  './privacy.html',
  './story_cartoon.js',
  './standalone.js',
  './mobile_controls.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_ASSETS.map((url) => cache.add(url)))
    ).then(() => self.skipWaiting())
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
  const url = event.request.url || '';
  if (
    url.indexOf('/api/') !== -1 ||
    url.indexOf('/admin') !== -1 ||
    url.indexOf('firebaseio.com') !== -1
  ) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok && res.status === 200) {
          const ct = (res.headers && res.headers.get('content-type')) || '';
          const pathOnly = url.split('?')[0];
          const isJsOrJson = /\.(js|mjs|json|webmanifest|svg)$/i.test(pathOnly);
          const isPoisonedHtml = isJsOrJson && ct.indexOf('text/html') !== -1;
          if (!isPoisonedHtml) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
        }
        return res;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
