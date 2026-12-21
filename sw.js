var CACHE = 'yawmi-v31';
var ASSETS = ['./', 'index.html', 'pages/schedule.html', 'pages/tasks.html',
  'pages/study.html', 'pages/notes.html', 'styles.css?v=28',
  'js/motion.js?v=1', 'js/anim.js?v=4',
  'js/store.js?v=18', 'js/sync.js?v=2', 'js/today.js?v=16', 'js/schedule.js?v=14', 'js/tasks.js?v=13', 'js/study.js?v=17', 'js/notes.js?v=13',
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
  var url = new URL(e.request.url);
  if (url.pathname.indexOf('/data/') !== -1) {
    e.respondWith(fetch(e.request).then(function (res) {
      if (res.ok && !res.redirected) {
        var clone = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, clone); });
      }
      return res;
    }).catch(function () { return caches.match(e.request); }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    var network = fetch(e.request).then(function (res) {
      if (res.ok && !res.redirected && url.origin === location.origin) {
        var clone = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, clone); });
      }
      return res;
    }).catch(function () { return hit; });
    return hit || network;
  }));
});
