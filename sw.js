// Stargaze service worker: cache-first for offline use, with an in-app "update ready" prompt.
// __BUILD__ is replaced with the git commit SHA by the Vercel build (see vercel.json),
// so every deploy gets a fresh cache and triggers the update prompt.
const BUILD = '__BUILD__';
const CACHE = 'stargaze-b-' + BUILD;
const ASSETS = ['./', 'index.html', 'app.js', 'features.js', 'probes.js', 'zoom.js', 'satellites.js', 'journey.js', 'live.js', 'planes.js', 'worlds.js', 'moon.js', 'logbook.js', 'darksky.js', 'news.js', 'sounds.js', 'sheets.js', 'tour.js', 'sky-data.js', 'sky-extra.js', 'insights.js', 'history.js', 'mysteries.js', 'scifi.js', 'milkyway.js',
  'astronomy.min.js', 'satellite.min.js', 'version.js', 'manifest.webmanifest', 'logo.svg', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })));
    // older versions (before the update prompt existed) can't show the prompt, so take over right away for them
    const keys = await caches.keys();
    if (keys.some(k => /^stargaze-v\d+$/.test(k))) self.skipWaiting();
  })());
});
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;                                        // Wikipedia, weather etc. go straight to the network
  if (u.pathname.startsWith('/_vercel/') || u.pathname.startsWith('/api/')) return; // never cache analytics or live data
  // pages are matched without their ?query so shared links work offline too
  const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.match(key, { ignoreSearch: e.request.mode === 'navigate' }).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('index.html'))));
});
