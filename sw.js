// ملف الخدمة (Service Worker) لتشغيل لعبة Tahadi Math بدون إنترنت على الآيفون والأندرويد
const CACHE_NAME = 'tahadi-math-v3';

// تخزين الصفحة الرئيسية فور التثبيت
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const candidates = ['./', './index.html', './tahadi_math_duel.html'];
      for (const path of candidates) {
        try {
          const res = await fetch(path, { cache: 'no-cache' });
          if (res && res.ok) {
            await cache.put(path, res.clone());
          }
        } catch (e) {}
      }
    })
  );
  self.skipWaiting();
});

// تنظيف أي كاش قديم عند التحديث
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// دالة مساعدة للبحث عن أي صفحة HTML محفوظة في الكاش مهما كان اسمها
async function matchAnyCachedHtml(request) {
  const cache = await caches.open(CACHE_NAME);

  const direct =
    (await cache.match(request, { ignoreSearch: true })) ||
    (await cache.match('./', { ignoreSearch: true })) ||
    (await cache.match('./index.html', { ignoreSearch: true })) ||
    (await cache.match('./tahadi_math_duel.html', { ignoreSearch: true }));

  if (direct) return direct;

  const keys = await cache.keys();
  for (const req of keys) {
    const res = await cache.match(req);
    const contentType = res && res.headers.get('content-type');
    if (contentType && contentType.includes('text/html')) {
      return res;
    }
  }
  return undefined;
}

// التعامل مع الطلبات عند التشغيل بدون إنترنت
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // عند فتح التطبيق المثبّت على الآيفون أو الأندرويد (مع أو بدون إنترنت)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            // نسخ الاستجابة قبل إرجاعها لتفادي خطأ استهلاك البيانات
            const cloneForReq = response.clone();
            const cloneForRoot = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, cloneForReq);
              cache.put('./', cloneForRoot);
            });
          }
          return response;
        })
        .catch(() => matchAnyCachedHtml(event.request))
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