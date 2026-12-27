/* 马卡龙坦克大战 — Simple Network-First Service Worker */
var CACHE_NAME = 'macaron-tank-v9';
var ASSETS = [
  './',
  './index.html',
  './style.css?v=8',
  './audio.js?v=4',
  './levels.js?v=6',
  './game.js?v=9',
  './manifest.json',
  './icons/icon.svg?v=9',
  './icons/icon-192.png?v=9',
  './icons/icon-512.png?v=9'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS);
    }).catch(function () {})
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
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).then(function (res) {
      if (res && res.status === 200 && event.request.url.startsWith(self.location.origin)) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, copy);
        }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(event.request).then(function (cached) {
        return cached || caches.match('./index.html');
      });
    })
  );
});
