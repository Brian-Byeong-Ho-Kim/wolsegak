// 공공 CCTV 위치 — 행정안전부 CCTV정보(공공데이터포털)를 주 1회 받아 둔 칸 파일(/data/cctv/t/*.json)을 읽는다.
// WsgCctv.near(lat, lng, r)  : 반경 r m 안 카메라 대수와 가장 가까운 CCTV 거리
// WsgCctv.attach(map, wrap)  : 지도에 「CCTV」 켜기 버튼을 달고, 확대했을 때 위치 점을 그린다
(function () {
  const G = 20, tiles = new Map();
  const meta = fetch('/data/cctv/meta.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  const key = (la, lo) => `${Math.floor(la * G)}_${Math.floor(lo * G)}`;
  function tile(k) {
    if (!tiles.has(k)) tiles.set(k, fetch('/data/cctv/t/' + k + '.json').then(r => r.ok ? r.json() : { k: [], p: [] }).catch(() => ({ k: [], p: [] })));
    return tiles.get(k);
  }
  function hav(a, b, c, d) {
    const R = 6371000, r = x => x * Math.PI / 180, dl = r(c - a), dg = r(d - b);
    const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dg / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  async function around(lat, lng, pad) {
    const ks = new Set();
    for (const dy of [-pad, 0, pad]) for (const dx of [-pad, 0, pad]) ks.add(key(lat + dy, lng + dx));
    const ts = await Promise.all([...ks].map(tile));
    return ts.flatMap(t => t.p.map(p => [p, t.k]));
  }
  async function near(lat, lng, r) {
    if (!(await meta)) return null;
    r = r || 150;
    const pts = await around(lat, lng, 0.004);
    let cams = 0, spots = 0, min = Infinity;
    for (const [p] of pts) { const d = hav(lat, lng, p[0], p[1]); if (d < min) min = d; if (d <= r) { cams += p[2]; spots++; } }
    return { cams, spots, min: Number.isFinite(min) ? min : null, r };
  }

  // 기준점 둘레 칸(약 ±5~10km)의 CCTV 점 [위도, 경도, 대수]
  async function pts(lat, lng) {
    if (!(await meta)) return [];
    return (await around(lat, lng, 0.05)).map(([p]) => p);
  }
  let onNow = false;
  function attach(map, wrap) {
    if (!map || !wrap || wrap.querySelector('.cctvBtn')) return;
    meta.then(m => {
      if (!m) return;
      const css = document.createElement('style');
      css.textContent = '.cctvBtn{position:absolute;left:10px;top:100px;z-index:520;background:#fff;color:#1f1a17;border:1.5px solid #1f1a17;border-radius:10px;padding:7px 11px;font:600 13px/1 var(--font,system-ui,sans-serif);cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.2)}.cctvBtn[aria-pressed=true]{background:#1f1a17;color:#fff}.cctvDot{width:9px;height:9px;border-radius:50%;background:#7c3aed;border:2px solid #fff;box-shadow:0 0 0 1px rgba(124,58,237,.5)}.cctvMsg{position:absolute;left:10px;top:140px;z-index:520;background:rgba(255,255,255,.95);border-radius:8px;padding:5px 9px;font:600 12px/1.3 var(--font,system-ui,sans-serif);box-shadow:0 1px 6px rgba(0,0,0,.2)}';
      document.head.appendChild(css);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cctvBtn'; b.setAttribute('aria-pressed', 'false');
      b.title = '공공 CCTV 위치 (행정안전부 CCTV정보, ' + m.updated + ' 기준)'; b.textContent = 'CCTV';
      const msg = document.createElement('div'); msg.className = 'cctvMsg'; msg.hidden = true;
      const host = wrap.querySelector('.map-canvas') || wrap; host.appendChild(b); host.appendChild(msg);
      let on = false, ovs = [], gen = 0;
      const clear = () => { ovs.forEach(o => o.setMap(null)); ovs = []; };
      async function draw() {
        const my = ++gen; clear();
        if (!on) { msg.hidden = true; return; }
        if (window.WsgPin && WsgPin.isOpen()) { msg.hidden = true; return; }   // 동선을 보는 중에는 동선 위 CCTV만 표시
        if (map.getLevel() > 4) { msg.hidden = false; msg.textContent = '지도를 더 확대하면 CCTV 위치가 보여요'; return; }
        const bd = map.getBounds(), sw = bd.getSouthWest(), ne = bd.getNorthEast();
        const ks = new Set();
        for (let la = Math.floor(sw.getLat() * G); la <= Math.floor(ne.getLat() * G); la++) for (let lo = Math.floor(sw.getLng() * G); lo <= Math.floor(ne.getLng() * G); lo++) ks.add(la + '_' + lo);
        if (ks.size > 9) { msg.hidden = false; msg.textContent = '지도를 더 확대하면 CCTV 위치가 보여요'; return; }
        const ts = await Promise.all([...ks].map(tile));
        if (my !== gen) return;
        let n = 0, cams = 0;
        for (const t of ts) for (const p of t.p) {
          if (p[0] < sw.getLat() || p[0] > ne.getLat() || p[1] < sw.getLng() || p[1] > ne.getLng()) continue;
          if (n >= 800) break;
          const d = document.createElement('div'); d.className = 'cctvDot'; d.title = (t.k[p[3]] || 'CCTV') + ' · ' + p[2] + '대';
          ovs.push(new kakao.maps.CustomOverlay({ position: new kakao.maps.LatLng(p[0], p[1]), content: d, xAnchor: .5, yAnchor: .5, zIndex: 3, map }));
          n++; cams += p[2];
        }
        msg.hidden = false; msg.textContent = n ? `이 화면 공공 CCTV ${n}곳 · ${cams}대` : '이 화면에는 등록된 공공 CCTV가 없어요';
      }
      b.onclick = () => {
        on = onNow = !on; b.setAttribute('aria-pressed', on); wrap.classList.toggle('safeMode', on);
        b.textContent = on ? 'CCTV 끄기' : 'CCTV';
        if (window.WsgPin) WsgPin.close();
        if (window.WsgNearby && WsgNearby.clear) WsgNearby.clear();
        if (window.WsgSafe) WsgSafe.clear();
        draw();
        if (on) { msg.hidden = false; msg.textContent = '집 위치를 지도에서 찍으면 학교·역·정류장·편의점·파출소까지 동선과 CCTV를 보여 드려요'; }
      };
      kakao.maps.event.addListener(map, 'idle', () => { if (on) draw(); });
    });
  }
  window.WsgCctv = { near, attach, meta, pts, isOn: () => onNow };
})();
