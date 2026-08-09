const CACHE = 'solglob-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './assets/vendor/d3.v7.9.0.min.js',
  './assets/vendor/topojson-client.v3.1.0.min.js',
  './assets/vendor/versor.v0.2.0.min.js',
  './assets/data/solar-eclipses.v1.js?schema=3',
  './assets/data/country-codes.v7.14.0.json',
  './assets/data/countries-110m.v2.0.2.json',
  './assets/data/countries-50m.v2.0.2.json'
];
self.addEventListener('install', event => {
  const freshRequests = ASSETS.map(url => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(freshRequests)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
