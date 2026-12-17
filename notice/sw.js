// 뚝딱 안내문 (/MinCheol/notice/) - 오프라인 지원 서비스 워커
// 범위: self.registration.scope = .../MinCheol/notice/
// v20: manifest에 고유 id(/MinCheol/notice/)를 넣어 민철보드와 별도 앱으로 설치되게 하고,
//      start_url·scope를 절대 경로로 명시 → 캐시를 새로 받도록 버전 갱신
const CACHE_NAME = 'ddakddak-notice-v20';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(ASSETS.map((url) =>
        fetch(new Request(url, { cache: 'reload' }))
          .then((res) => (res && res.ok ? cache.put(url, res) : null))
          .catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        // 같은 도메인의 루트 앱 캐시(mincheol-board-*)는 지우지 않는다
        keys.filter((key) => key.startsWith('ddakddak-notice-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (!req.url.startsWith(self.location.origin)) return;

  const scopePath = new URL(self.registration.scope).pathname; // .../MinCheol/notice/
  const url = new URL(req.url);
  // 이 앱 범위(notice/) 밖의 요청은 건드리지 않는다 (루트 민철보드 앱 보호)
  if (!url.pathname.startsWith(scopePath)) return;

  const isHTML = req.mode === 'navigate' ||
    url.pathname === scopePath ||
    url.pathname === scopePath + 'index.html';

  if (isHTML) {
    // 네트워크 우선: 최신 HTML을 받아 캐시에 넣고, 오프라인이면 캐시 사용
    event.respondWith(
      fetch(req.url, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('./', copy.clone());
              cache.put('./index.html', copy);
            });
            return res;
          }
          return caches.match(req, { ignoreSearch: true }).then((cached) => cached || res);
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then((cached) => cached || caches.match('./index.html'))
          .then((cached) => cached || caches.match('./'))
        )
    );
    return;
  }

  // 정적 자산은 캐시 우선
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => new Response('오프라인 상태입니다.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    })
  );
});
