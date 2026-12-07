var CACHE_NAME = 'spendly-tracker-v3';
var ASSETS = [
  './',
  './index.html',
  './favicon.svg',
  './manifest.webmanifest',
  './styles/tokens.css',
  './styles/main.css',
  './src/js/constants.js',
  './src/js/currency.js',
  './src/js/calculations.js',
  './src/js/storage.js',
  './src/js/ui.js',
  './src/js/charts.js',
  './src/js/views/transactionModal.js',
  './src/js/views/dashboard.js',
  './src/js/views/transactions.js',
  './src/js/views/budgets.js',
  './src/js/views/analytics.js',
  './src/js/views/profile.js',
  './src/js/app.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
          .map(function (k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  if (event.request.url.indexOf('api.frankfurter.app') !== -1) return;
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      return cached || fetch(event.request);
    })
  );
});
