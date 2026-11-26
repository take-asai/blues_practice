// Offline support: the app files are cached; index.html is fetched fresh when online (so updates arrive by themselves)
const VER = 'blues-renshuu-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VER).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VER; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function networkFirst(req, ms) {
  return new Promise(function (resolve) {
    let done = false;
    const fallback = function () { return caches.match(req, { ignoreSearch: true }).then(function (r) { return r || caches.match('index.html'); }); };
    const timer = setTimeout(function () { if (!done) fallback().then(function (r) { if (r && !done) { done = true; resolve(r); } }); }, ms);
    fetch(req).then(function (res) {
      clearTimeout(timer);
      if (res && res.ok) { const copy = res.clone(); caches.open(VER).then(function (c) { c.put(req, copy); }); }
      if (!done) { done = true; resolve(res); }
    }).catch(function () {
      clearTimeout(timer);
      if (!done) fallback().then(function (r) { done = true; resolve(r || Response.error()); });
    });
  });
}
function staleWhileRevalidate(req) {
  return caches.open(VER).then(function (c) {
    return c.match(req).then(function (hit) {
      const net = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
      return hit || net;
    });
  });
}
self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) { e.respondWith(networkFirst(req, 3000)); return; }
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) { if (res && res.ok) { const copy = res.clone(); caches.open(VER).then(function (c) { c.put(req, copy); }); } return res; });
    }));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(staleWhileRevalidate(req));
});
