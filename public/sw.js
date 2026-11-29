// 월세각 서비스워커: 설치 가능한 앱 조건을 채우고, 오프라인일 때 안내 화면만 보여 준다.
// 실거래·공고 데이터는 항상 새로 받아서(캐시하지 않음) 오래된 시세가 보이지 않게 한다.
const V = 'wsg-offline-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.add('/offline.html')).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
});
