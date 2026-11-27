// Service worker: кэш для работы без интернета.
// При изменении index.html увеличьте номер версии (v1 -> v2), чтобы телефон подтянул обновление.
const CACHE = 'taxi-v4';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // Кэшируем только свои файлы и известные библиотеки; запросы к Google-скрипту идут напрямую
  const url = new URL(req.url);
  const cacheable = url.origin === location.origin ||
    ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname);
  if (!cacheable) return;

  // Страница: сначала сеть (чтобы приходили обновления), без сети - из кэша
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(r => {
          if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
          return r;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Остальное (иконки, Tailwind, шрифты): из кэша, а в фоне обновляем
  e.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req)
        .then(r => {
          if (r && (r.ok || r.type === 'opaque')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return r;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
