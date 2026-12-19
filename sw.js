var CACHE = 'yawmi-v6';
var ASSETS = ['./', 'index.html', 'pages/schedule.html', 'pages/tasks.html',
  'pages/study.html', 'pages/notes.html', 'styles.css?v=5',
  'js/store.js?v=5', 'js/today.js?v=5', 'js/schedule.js?v=5', 'js/tasks.js?v=5', 'js/study.js?v=5', 'js/notes.js?v=5',
  'data/lectures.json', 'data/deadlines.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      if (res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    }).catch(function () {
      /* ignoreSearch: lectures.json is fetched with a ?v=<timestamp>
         cache-buster, so an exact match would miss offline and the
         schedule would come up empty. */
      return caches.match(e.request, { ignoreSearch: true });
    })
  );
});
