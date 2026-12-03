// Cache-first service worker so the app works at dark sites with no signal.
const CACHE = 'stargaze-v8';
const ASSETS = ['./', 'index.html', 'app.js', 'sky-data.js', 'sky-extra.js', 'insights.js', 'history.js', 'mysteries.js', 'milkyway.js', 'satellite.min.js', 'features.js', 'tour.js', 'logo.svg', 'astronomy.min.js', 'manifest.webmanifest', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.pathname.startsWith('/_vercel/') || u.pathname.startsWith('/api/')) return; // never cache analytics or live data
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  })));
});
