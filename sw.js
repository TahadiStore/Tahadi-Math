const CACHE_NAME = 'tahadi-math-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.add('./').catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // عند فتح التطبيق المثبّت على الآيفون أو الأندرويد بدون إنترنت
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, clone);
            cache.put('./', response.clone());
          });
          return response;
        })
        .catch(() =>
          caches.match(event.request, { ignoreSearch: true })
            .then((res) => res || caches.match('./', { ignoreSearch: true }))
            .then((res) => res || caches.match('./index.html', { ignoreSearch: true }))
            .then((res) => res || caches.match('./tahadi_math_duel.html', { ignoreSearch: true }))
        )
    );
    return;
  }

  // تخزين واسترجاع باقي الملفات (التصميم والخطوط والأيقونة) تلقائياً
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && (response.status === 200 || response.type === 'opaque')) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
