// Service Worker: macht die App offline nutzbar (Cache zuerst, Update im Hintergrund).
const CACHE = 'wecker-v5';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'src/app.js', 'src/sleep.js', 'src/learn.js', 'src/stats.js', 'src/store.js',
  'src/shortcut.js', 'src/night.js', 'src/audio.js', 'src/tips.js', 'src/platform.js', 'src/energy.js', 'src/notes.js', 'src/dial.js', 'src/sounds.js',
  'src/chimes.js', 'src/sun.js', 'src/weather.js', 'src/nightlog.js', 'src/media.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Sofort aus dem Cache antworten, im Hintergrund aktualisieren (nächster Start hat die neue Version).
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request)
        .then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; })
        .catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || (await cache.match('index.html')) || Response.error();
    }),
  );
});
