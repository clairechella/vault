/* Vault service worker: keeps the app working with no internet.
   Your money data is never touched here. It lives in the browser's local storage. */
const SHELL = 'vault-shell-v1', FONTS = 'vault-fonts-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Serve from the cache straight away, then refresh the cache in the background.
function staleWhileRevalidate(req, cacheName, fallbackKey) {
  return caches.open(cacheName).then(cache =>
    cache.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      if (hit) { net.catch(() => {}); return hit; }
      return net.then(res => res || (fallbackKey ? cache.match(fallbackKey) : undefined) || Response.error());
    })
  );
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(staleWhileRevalidate(req, FONTS));
  } else if (url.origin === self.location.origin) {
    e.respondWith(staleWhileRevalidate(req, SHELL, req.mode === 'navigate' ? 'index.html' : undefined));
  }
});
