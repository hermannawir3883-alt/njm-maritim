/* Service worker NJM Marine — aset statis cache-dulu + segarkan di latar.
 * Permintaan ke Google Apps Script (script.google.com / googleusercontent) TIDAK PERNAH di-cache. */
var VERSI = 'njm-1.0.0';
var INTI = ["./", "./index.html", "./manifest.json", "./css/style.css?v=1.0.0", "./js/config.js?v=1.0.0", "./js/bersama.js?v=1.0.0", "./js/qr.js?v=1.0.0", "./js/ikon.js?v=1.0.0", "./js/inti.js?v=1.0.0", "./js/komponen.js?v=1.0.0", "./js/shell.js?v=1.0.0", "./js/hal-masuk.js?v=1.0.0", "./js/hal-dasbor.js?v=1.0.0", "./js/hal-master.js?v=1.0.0", "./js/hal-job.js?v=1.0.0", "./js/hal-review.js?v=1.0.0", "./js/hal-cetak.js?v=1.0.0", "./js/hal-arsip.js?v=1.0.0", "./js/hal-stok.js?v=1.0.0", "./js/hal-keuangan.js?v=1.0.0", "./js/hal-laporan.js?v=1.0.0", "./js/hal-pengaturan.js?v=1.0.0", "./js/demo.js?v=1.0.0", "./js/app.js?v=1.0.0", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return Promise.all(INTI.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { }); })); }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSI; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/script\.google\.com|googleusercontent\.com|accounts\.google\.com|oauth2\.googleapis\.com|drive\.google\.com|docs\.google\.com/.test(url.hostname)) return;   // API & berkas: selalu langsung ke jaringan
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) { var k = r.clone(); caches.open(VERSI).then(function (c) { c.put('./index.html', k); }); return r; }).catch(function () { return caches.match('./index.html').then(function (r) { return r || caches.match('./'); }); }));
    return;
  }
  var bolehCache = url.origin === self.location.origin || /fonts\.(googleapis|gstatic)\.com/.test(url.hostname);
  if (!bolehCache) return;
  e.respondWith(caches.open(VERSI).then(function (c) {
    return c.match(req).then(function (ada) {
      var jaringan = fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(function () { return ada; });
      return ada || jaringan;
    });
  }));
});
