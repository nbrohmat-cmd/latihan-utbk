/* sw.js — service worker: aset statis cache-dulu + segarkan di latar; navigasi jaringan-dulu; API GAS TIDAK pernah di-cache.
 * Naikkan VERSI setiap rilis agar HP pengguna mengambil berkas baru. */
var VERSI = 'utbk-1.1.0';
var ASET = ['./', './index.html', './manifest.json', './css/app.css?v=1.1.0',
  './js/config.js?v=1.1.0', './js/ikon.js?v=1.1.0', './js/inti.js?v=1.1.0', './js/grafik.js?v=1.1.0', './js/hal-siswa.js?v=1.1.0',
  './js/ujian.js?v=1.1.0', './js/hal-ortu.js?v=1.1.0', './js/hal-admin.js?v=1.1.0', './js/app.js?v=1.1.0',
  './ikon/icon-192.png', './ikon/icon-512.png', './ikon/favicon.png', './ikon/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSI; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                              // POST ke GAS: langsung ke jaringan
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return;           // API GAS tidak pernah di-cache
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) { var k = r.clone(); caches.open(VERSI).then(function (c) { c.put('./index.html', k); }); return r; })
      .catch(function () { return caches.match('./index.html'); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    var jar = fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) { var k = r.clone(); caches.open(VERSI).then(function (c) { c.put(req, k); }); } return r; }).catch(function () { return hit; });
    return hit || jar;
  }));
});
