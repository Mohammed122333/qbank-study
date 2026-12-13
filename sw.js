// Service worker for the web (iPad / Android) version: keeps the app working offline.
// Questions themselves live in IndexedDB on the device, not here.
const CACHE = 'qbank-study-v1';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './app/app.css', './app/app.js',
  './app/icons/icon-192.png', './app/icons/icon-512.png', './app/icons/maskable-512.png', './app/icons/apple-touch-icon.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// stale-while-revalidate: answer from cache at once, refresh the cache in the background
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || (req.mode === 'navigate' ? cache.match('./index.html') : new Response('', { status: 504 }));
  }));
});
