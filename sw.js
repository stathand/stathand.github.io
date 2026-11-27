/* Stat'Hand : service worker (utilisé seulement quand l'appli est servie en http/https).
   Stratégie : réponse immédiate depuis le cache (hors ligne au gymnase), mise à jour en arrière-plan.
   Changer CACHE à chaque nouvelle version de l'appli. */
'use strict';
var CACHE = 'stathand-1.2.0';
var FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('stathand-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (hit) {
      var fromCache = hit ? Promise.resolve(hit) : (req.mode === 'navigate' ? cache.match('./index.html') : Promise.resolve(undefined));
      var fromNet = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      }).catch(function () { return null; });
      return fromCache.then(function (cached) {
        if (cached) { e.waitUntil(fromNet); return cached; }
        return fromNet.then(function (res) {
          return res || new Response('Stat’Hand est hors ligne et ce fichier n’est pas encore en cache.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        });
      });
    });
  }));
});
