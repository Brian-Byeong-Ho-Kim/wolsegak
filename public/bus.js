// 버스정류장 위치 — 국토교통부(TAGO)·서울시 정류소 정보를 매주 받아 둔 칸 파일(/data/bus/t/*.json)에서 가장 가까운 정류장을 찾는다.
// WsgBus.nearest(lat, lng, maxM) → { name, lat, lng, d } | null   (데이터가 아직 없으면 null → 카카오 검색으로 대신)
(function () {
  const G = 20, tiles = new Map();
  const meta = fetch('/data/bus/meta.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const key = (la, lo) => `${Math.floor(la * G)}_${Math.floor(lo * G)}`;
  const tile = k => { if (!tiles.has(k)) tiles.set(k, fetch('/data/bus/t/' + k + '.json').then(r => (r.ok ? r.json() : [])).catch(() => [])); return tiles.get(k); };
  function hav(a, b, c, d) { const R = 6371000, r = x => x * Math.PI / 180, h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  async function nearest(lat, lng, maxM) {
    if (!(await meta)) return null;
    const pad = 0.02, ks = new Set();
    for (const dy of [-pad, 0, pad]) for (const dx of [-pad, 0, pad]) ks.add(key(lat + dy, lng + dx));
    const pts = (await Promise.all([...ks].map(tile))).flat();
    let best = null;
    for (const p of pts) { const d = hav(lat, lng, p[0], p[1]); if (!best || d < best.d) best = { name: p[2] + ' 정류장', lat: p[0], lng: p[1], d }; }
    return best && best.d <= (maxM || 1500) ? best : null;
  }
  window.WsgBus = { nearest, meta };
})();
