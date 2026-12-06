// 안심 동선 — 「CCTV」를 켠 채 지도에서 집 위치를 찍으면
// 학교 정문·지하철역·버스정류장·편의점·파출소까지 동선을 실선으로 긋고, 학교·지하철역 동선은 양옆 100m, 그 밖은 60m 안 공공 CCTV 대수를 센다.
// 동선은 직선(실제 걷는 길과 다를 수 있음). 카카오 장소 결과는 화면에 보이는 동안만 메모리에 둔다.
(function () {
  const css = document.createElement('style');
  css.textContent = [
    '.sroute-lb{background:#fff;border:2px solid var(--c);border-radius:8px;padding:2px 7px;font:700 11.5px/1.4 "Pretendard Variable",Pretendard,sans-serif;color:#1f1a17;white-space:nowrap;box-shadow:0 1px 5px rgba(0,0,0,.25)}',
    '.sroute-lb i{font-style:normal;color:var(--c)}',
    '.scam{width:9px;height:9px;border-radius:50%;background:#7c3aed;border:2px solid #fff;box-shadow:0 0 0 1px rgba(124,58,237,.6)}',
    '.safeMode .kdeal,.safeMode .kdong,.safeMode .dlab,.safeMode .dcirc{display:none!important}',
    '.sfl{margin-top:6px}',
    '.sfl .r{display:grid;grid-template-columns:10px 1fr auto;gap:2px 8px;align-items:baseline;padding:6px 0;border-top:1px solid #f1e6de;font-size:12.5px}',
    '.sfl .dot{width:10px;height:10px;border-radius:50%;background:var(--c);align-self:center}',
    '.sfl .t{font-weight:700;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sfl .t small{font-weight:500;opacity:.65;margin-left:4px}',
    '.sfl .c{font-weight:700;color:#7c3aed;white-space:nowrap}',
    '.sfl .c.z{color:#b45309}',
    '.sfl .s{grid-column:2/4;font-size:12px;opacity:.7}',
    '.sfl .e{font-size:12px;opacity:.65;padding:4px 0}',
    '.sfl .src{margin-top:4px;font-size:11px;opacity:.6;line-height:1.45}'
  ].join('');
  document.head.appendChild(css);

  const BUF = 60, BUF_MAIN = 100;   // 동선 양옆 몇 m 안의 CCTV를 셀지 (학교·지하철역 동선은 더 넓게)
  const DEST = [
    { k: 'school', label: '학교', color: '#ff6b3d' },
    { k: 'sw', label: '지하철역', cat: 'SW8', r: 2000, color: '#2563eb' },
    { k: 'bus', label: '버스정류장', kw: ['정류장', '버스정류장'], r: 1000, color: '#16a34a' },
    { k: 'cs', label: '편의점', cat: 'CS2', r: 800, color: '#d97706' },
    { k: 'po', label: '파출소·지구대', kw: ['파출소', '지구대'], r: 3000, color: '#1e3a8a' }
  ];
  let ovs = [], gen = 0, places = null;
  const P = () => places || (places = new kakao.maps.services.Places());
  const LL = (a, b) => new kakao.maps.LatLng(a, b);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtM = m => m < 1000 ? Math.round(m / 10) * 10 + 'm' : (m / 1000).toFixed(1) + 'km';
  const walk = m => Math.max(1, Math.round(m * 1.3 / 67));
  function hav(a, b, c, d) {
    const R = 6371000, r = x => x * Math.PI / 180, dl = r(c - a), dg = r(d - b);
    const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dg / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  // 점 p 와 선분 a→b 사이 거리(m) — 짧은 거리라 평면 근사
  function segDist(p, a, b) {
    const k = Math.cos(a[0] * Math.PI / 180), M = 111320;
    const ax = 0, ay = 0, bx = (b[1] - a[1]) * k * M, by = (b[0] - a[0]) * M, px = (p[1] - a[1]) * k * M, py = (p[0] - a[0]) * M;
    const L = bx * bx + by * by; let t = L ? ((px - ax) * bx + (py - ay) * by) / L : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - t * bx, py - t * by);
  }
  function ask(kind, arg, lat, lng, radius) {
    return new Promise(res => {
      try {
        const opt = { location: LL(lat, lng), radius, sort: kakao.maps.services.SortBy.DISTANCE };
        const done = (r, st) => res(st === kakao.maps.services.Status.OK && r && r.length ? r : []);
        kind === 'cat' ? P().categorySearch(arg, done, opt) : P().keywordSearch(arg, done, opt);
      } catch (e) { res([]); }
    });
  }
  async function findDest(d, lat, lng) {
    if (d.k === 'school') {
      const g = window.WsgNearby && WsgNearby.gate ? await WsgNearby.gate().catch(() => null) : null;
      if (!g) return null;
      const dist = hav(lat, lng, g.lat, g.lng);
      return dist <= 6000 ? { name: g.name + ' ' + g.label, lat: g.lat, lng: g.lng, d: dist } : null;
    }
    if (d.k === 'bus' && window.WsgBus) { const b = await WsgBus.nearest(lat, lng, d.r).catch(() => null); if (b) return b; }
    const lists = d.cat ? [await ask('cat', d.cat, lat, lng, d.r)] : await Promise.all(d.kw.map(w => ask('kw', w, lat, lng, d.r)));
    let best = null;
    const okCat = d.k === 'bus' ? (x => /교통|정류/.test(x.category_name || '')) : (() => true);   // 버스는 교통시설(정류장)만
    for (const r of lists) for (const x of r.filter(okCat).slice(0, 3)) {
      const dist = hav(lat, lng, +x.y, +x.x);
      if (!best || dist < best.d) best = { name: x.place_name, lat: +x.y, lng: +x.x, d: dist };
    }
    return best;
  }

  function clear() { gen++; ovs.forEach(o => o.setMap(null)); ovs = []; }

  // map 위에 동선을 그리고, 결과 목록을 host 안에 그린다
  async function plan(map, lat, lng, host) {
    clear();
    const my = gen;
    if (host) host.innerHTML = '<div class="e">학교·역·정류장·편의점·파출소 찾는 중…</div>';
    const [found, pts] = await Promise.all([
      Promise.all(DEST.map(d => findDest(d, lat, lng).catch(() => null))),
      window.WsgCctv && WsgCctv.pts ? WsgCctv.pts(lat, lng).catch(() => []) : []
    ]);
    if (my !== gen) return;
    const start = [lat, lng], bounds = new kakao.maps.LatLngBounds(), shown = new Set();
    bounds.extend(LL(lat, lng));
    // 집·학교 정문·지하철역 둘레 300m: 원을 그리고 그 안의 공공 CCTV도 모두 점으로 표시
    const AREA = 300, around = [];
    const ring = (name, la, lo, color) => {
      let cams = 0;
      ovs.push(new kakao.maps.Circle({ map, center: LL(la, lo), radius: AREA, strokeWeight: 2, strokeColor: color, strokeOpacity: .8, strokeStyle: 'dashed', fillColor: color, fillOpacity: .07, zIndex: 40 }));
      for (const p of pts) {
        if (hav(la, lo, p[0], p[1]) > AREA) continue;
        cams += p[2];
        const key = p[0] + ',' + p[1];
        if (!shown.has(key)) {
          shown.add(key);
          const dot = document.createElement('div'); dot.className = 'scam'; dot.title = '공공 CCTV ' + p[2] + '대';
          ovs.push(new kakao.maps.CustomOverlay({ position: LL(p[0], p[1]), content: dot, xAnchor: .5, yAnchor: .5, zIndex: 52, map }));
        }
      }
      around.push({ name, cams, color });
    };
    ring('집 주변', lat, lng, '#ff6b3d');
    DEST.forEach((d, i) => { const f = found[i]; if (f && (d.k === 'school' || d.k === 'sw')) ring(d.label + ' 주변', f.lat, f.lng, d.color); });
    const rows = [];
    DEST.forEach((d, i) => {
      const f = found[i];
      if (!f) { rows.push({ d, f: null }); return; }
      const end = [f.lat, f.lng];
      let cams = 0, spots = 0;
      const buf = d.k === 'school' || d.k === 'sw' ? BUF_MAIN : BUF;
      for (const p of pts) {
        if (segDist(p, start, end) > buf) continue;
        cams += p[2]; spots++;
        const key = p[0] + ',' + p[1];
        if (!shown.has(key)) {
          shown.add(key);
          const dot = document.createElement('div'); dot.className = 'scam'; dot.title = '공공 CCTV ' + p[2] + '대';
          ovs.push(new kakao.maps.CustomOverlay({ position: LL(p[0], p[1]), content: dot, xAnchor: .5, yAnchor: .5, zIndex: 52, map }));
        }
      }
      ovs.push(new kakao.maps.Polyline({ map, path: [LL(lat, lng), LL(f.lat, f.lng)], strokeWeight: 5, strokeColor: d.color, strokeOpacity: .85, strokeStyle: 'solid', zIndex: 50 }));
      const lb = document.createElement('div'); lb.className = 'sroute-lb'; lb.style.setProperty('--c', d.color);
      lb.innerHTML = `<i>●</i> ${esc(d.label)} ${walk(f.d)}분 · CCTV ${cams}대`;
      lb.title = f.name;
      ovs.push(new kakao.maps.CustomOverlay({ position: LL(f.lat, f.lng), content: lb, xAnchor: .5, yAnchor: 1.4, zIndex: 54, map }));
      bounds.extend(LL(f.lat, f.lng));
      rows.push({ d, f, cams, spots });
    });
    try { map.setBounds(bounds, 60, 40, 60, 40); } catch (e) {}
    if (!host) return rows;
    const any = rows.some(r => r.f);
    const aroundHtml = around.map(a => `<div class="r" style="--c:${a.color}"><span class="dot"></span><span class="t">${esc(a.name)}<small>반경 ${AREA}m</small></span><span class="c${a.cams ? '' : ' z'}">CCTV ${a.cams}대</span></div>`).join('');
    host.innerHTML = (any ? rows.map(({ d, f, cams, spots }) => f
      ? `<div class="r" style="--c:${d.color}"><span class="dot"></span><span class="t">${esc(d.label)}<small>${esc(f.name)}</small></span><span class="c${cams ? '' : ' z'}">CCTV ${cams}대</span><span class="s">${fmtM(f.d)} · 걸어서 약 ${walk(f.d)}분${spots ? ' · 동선 위 ' + spots + '곳' : ' · 동선 위 공공 CCTV 없음'}</span></div>`
      : `<div class="r" style="--c:#d6d3d1"><span class="dot"></span><span class="t">${esc(d.label)}</span><span class="c z">-</span><span class="s">${d.k === 'school' ? '이 지도에는 기준 학교가 없어요' : '가까운 곳을 찾지 못했어요'}</span></div>`).join('')
      : '<div class="e">주변 시설을 찾지 못했어요.</div>')
      + aroundHtml
      + `<div class="src">동선은 직선 기준이라 실제 걷는 길과 다를 수 있어요. CCTV는 학교·지하철역 동선은 양옆 ${BUF_MAIN}m, 그 밖의 동선은 ${BUF}m, 집·학교·지하철역 주변은 반경 ${AREA}m 안의 공공 CCTV(행정안전부)만 셌고, 민간·건물 CCTV는 빠져 있어요.</div>`;
    return rows;
  }

  window.WsgSafe = { plan, clear };
})();
