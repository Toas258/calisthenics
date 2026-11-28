// Service Worker: macht die App offline nutzbar (Cache zuerst, Update im Hintergrund).
const CACHE = 'calisthenics-v6';
// Die Gesichtserkennung (MediaPipe, ~12 MB) liegt in einem eigenen Cache: erst bei der ersten
// Nutzung geladen, danach nie neu – die Dateien ändern sich nur mit einer neuen Versionsnummer.
const VENDOR_CACHE = 'mediapipe-0.10.35';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'src/app.js', 'src/exercises.js', 'src/workout.js', 'src/progress.js', 'src/store.js',
  'src/motivation.js', 'src/goals.js', 'src/figures.js', 'src/repcounter.js', 'src/facecam.js',
  'src/quests.js', 'src/programs.js', 'src/poster.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== VENDOR_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/vendor/')) {
    e.respondWith(
      caches.open(VENDOR_CACHE).then(async (cache) => {
        const hit = await cache.match(e.request, { ignoreSearch: true });
        if (hit) return hit;
        const res = await fetch(e.request);
        // Schreiben am Leben halten, sonst kann Safari den Worker mitten in den 12 MB beenden.
        if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
        return res;
      }),
    );
    return;
  }
  // Sofort aus dem Cache antworten, im Hintergrund aktualisieren (nächster Start hat die neue Version).
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      // Am HTTP-Cache vorbei, damit nach einem Update keine alten und neuen Dateien gemischt werden.
      const net = fetch(e.request, { cache: 'no-cache' })
        .then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; })
        .catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const res = await net;
      if (res) return res;
      // Offline-Fallback nur für Seitenaufrufe, nie für Skripte.
      if (e.request.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }),
  );
});
