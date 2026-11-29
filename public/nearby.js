// 건물 주변 생활 정보 — 지도 말풍선에 「학교 정문까지 도보」, 편의점·지하철·약국·빨래방 등 가장 가까운 곳을 붙인다.
// 카카오 장소 검색을 말풍선을 열 때만 실시간으로 조회하고, 결과는 이 페이지가 열려 있는 동안만 메모리에 둔다(저장·캐시 파일 없음).
// 도보 시간은 직선거리 × 1.3(골목 우회) ÷ 분속 67m 로 추정한다.
(function () {
  const css = document.createElement('style');
  css.textContent = [
    '.nb{margin:8px 0 6px;padding:8px 10px;border-radius:10px;background:#fff7f1;border:1px solid #f6dccb;font-size:12.5px;line-height:1.55;color:#3b302a;white-space:normal}',
    '.nb .gate{font-weight:700;color:#1f1a17;font-size:13px}',
    '.nb .gate em{font-style:normal;color:#c2410c}',
    '.nb .row{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:3px}',
    '.nb .row span{white-space:nowrap}',
    '.nb .row b,.nb .li b{display:inline;font-weight:700;color:#1f1a17;margin:0;font-size:inherit}',
    '.nb .li{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}',
    '.nb details{margin-top:4px}.nb summary{cursor:pointer;color:#c2410c;font-weight:600;list-style:none}.nb summary::-webkit-details-marker{display:none}',
    '.nb .src{margin-top:4px;font-size:11px;opacity:.6}',
    '.nb.load{opacity:.7}'
  ].join('');
  document.head.appendChild(css);

  const mem = new Map();
  let places = null;
  const P = () => places || (places = new kakao.maps.services.Places());
  const walk = m => Math.max(1, Math.round(m * 1.3 / 67));
  const fmtM = m => m >= 1000 ? (m / 1000).toFixed(1) + 'km' : Math.round(m / 10) * 10 + 'm';
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function hav(a, b, c, d) {
    const R = 6371000, r = x => x * Math.PI / 180, dl = r(c - a), dg = r(d - b);
    const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dg / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function ask(kind, arg, lat, lng, radius) {
    return new Promise(res => {
      try {
        const opt = { location: new kakao.maps.LatLng(lat, lng), radius, sort: kakao.maps.services.SortBy.DISTANCE };
        const done = (r, st) => res(st === kakao.maps.services.Status.OK && r && r.length ? r : []);
        kind === 'cat' ? P().categorySearch(arg, done, opt) : P().keywordSearch(arg, done, opt);
      } catch (e) { res([]); }
    });
  }
  const near = (r, lat, lng) => r.length ? { name: r[0].place_name, d: +r[0].distance || hav(lat, lng, +r[0].y, +r[0].x) } : null;

  // 학교 정문: 「○○대학교 정문」을 학교 근처에서 찾고, 없으면 학교 위치를 쓴다
  const gates = new Map();
  async function gateOf(u) {
    if (!u || !u.name || !(u.lat && u.lng)) return null;
    const key = u.name;
    if (gates.has(key)) return gates.get(key);
    const base = u.name.replace(/\(.*\)/, '').trim();
    const r = await ask('kw', base + ' 정문', u.lat, u.lng, 3000);
    // 같은 이름의 다른 캠퍼스 정문이 잡히지 않도록 학교 위치에서 2.5km 안의 것만 쓴다
    const hit = r.find(x => /정문/.test(x.place_name) && x.place_name.replace(/\s/g, '').includes(base.replace(/대학교$/, '').replace(/\s/g, '')) && hav(u.lat, u.lng, +x.y, +x.x) <= 2500);
    const g = hit ? { name: base, label: '정문', lat: +hit.y, lng: +hit.x } : { name: base, label: '캠퍼스', lat: u.lat, lng: u.lng };
    gates.set(key, g);
    return g;
  }

  const ITEMS = [
    ['cat', 'CS2', '편의점', 800, 1],
    ['cat', 'SW8', '지하철', 2000, 1],
    ['kw', '버스정류장', '버스', 600, 1],
    ['cat', 'PM9', '약국', 1500, 1],
    ['kw', '빨래방', '빨래방', 1500, 1],
    ['cat', 'HP8', '병원', 1500, 0],
    ['cat', 'MT1', '대형마트', 3000, 0],
    ['cat', 'CE7', '카페', 600, 0],
    ['cat', 'BK9', '은행', 1500, 0],
    ['kw', '파출소', '파출소·지구대', 2500, 0, '지구대'],
    ['kw', '주민센터', '주민센터', 2500, 0, '행정복지센터']
  ];

  async function gather(lat, lng) {
    const k = lat.toFixed(4) + ',' + lng.toFixed(4);
    if (mem.has(k)) return mem.get(k);
    const job = (async () => {
      const u = window.WsgNearby && window.WsgNearby.univ;
      const [cctv, gate, ...found] = await Promise.all([
        window.WsgCctv ? WsgCctv.near(lat, lng, 150).catch(() => null) : null,
        gateOf(typeof u === 'function' ? u() : u),
        ...ITEMS.map(async ([kind, arg, , rad, , alt]) => {
          let r = near(await ask(kind, arg, lat, lng, rad), lat, lng);
          if (alt) { const r2 = near(await ask(kind, alt, lat, lng, rad), lat, lng); if (r2 && (!r || r2.d < r.d)) r = r2; }
          return r;
        })
      ]);
      return { cctv, gate, found };
    })();
    mem.set(k, job);
    return job;
  }

  function render(nb, lat, lng, { cctv, gate, found }) {
    let h = '';
    if (gate && hav(lat, lng, gate.lat, gate.lng) <= 6000) {
      const d = hav(lat, lng, gate.lat, gate.lng);
      h += `<div class="gate">${esc(gate.name)} ${gate.label}까지 걸어서 <em>약 ${walk(d)}분</em> <span style="font-weight:400;opacity:.7">(직선 ${fmtM(d)})</span></div>`;
    }
    const line = (i, show) => {
      const it = ITEMS[i], r = found[i];
      return r ? `<span title="${esc(r.name)}">${it[2]} <b>${fmtM(r.d)}</b>${show ? ' · 도보 ' + walk(r.d) + '분' : ''}</span>` : '';
    };
    const main = ITEMS.map((it, i) => it[4] ? line(i, false) : '').filter(Boolean);
    const more = ITEMS.map((it, i) => !it[4] && found[i] ? `<div class="li" title="${esc(found[i].name)}">${it[2]} <b>${fmtM(found[i].d)}</b> · ${esc(found[i].name)}</div>` : '').filter(Boolean);
    const names = ITEMS.map((it, i) => it[4] && found[i] ? `<div class="li" title="${esc(found[i].name)}">${it[2]} · ${esc(found[i].name)}</div>` : '').filter(Boolean);
    if (cctv) main.unshift(cctv.cams ? `<span title="공공 CCTV (행정안전부)">CCTV <b>${cctv.r}m 안 ${cctv.cams}대</b></span>` : `<span title="공공 CCTV (행정안전부)">CCTV ${cctv.r}m 안 없음${cctv.min ? ' · 가장 가까운 ' + fmtM(cctv.min) : ''}</span>`);
    h += main.length ? `<div class="row">${main.join('')}</div>` : (gate ? '' : '<div>주변 정보를 찾지 못했어요.</div>');
    if (more.length || names.length) h += `<details><summary>주변 더 보기 ▾</summary>${names.join('')}${more.join('')}</details>`;
    h += '<div class="src">카카오 장소 정보' + (cctv ? ' · CCTV는 행정안전부 공공데이터' : '') + ' · 거리는 직선 기준, 도보 시간은 추정치</div>';
    nb.classList.remove('load'); nb.innerHTML = h;
  }

  // el: 말풍선 요소, lat/lng: 건물 위치. 매물 링크 줄 아래(없으면 주소 줄 아래)에 붙인다.
  function attach(el, lat, lng) {
    if (!el || !(window.kakao && kakao.maps && kakao.maps.services)) return;
    if (lat && typeof lat.getLat === 'function') { lng = lat.getLng(); lat = lat.getLat(); }
    const nb = document.createElement('div'); nb.className = 'nb load'; nb.textContent = '주변 생활 정보 찾는 중…';
    const after = el.querySelector('.nlinks') || (el.querySelector('b') && el.querySelector('b').nextElementSibling);
    after ? after.insertAdjacentElement('afterend', nb) : el.appendChild(nb);
    gather(lat, lng).then(d => render(nb, lat, lng, d)).catch(() => { nb.textContent = '주변 정보를 불러오지 못했어요.'; });
  }
  // 지금 지도의 기준 학교 정문(없으면 null)
  function gate() { const u = window.WsgNearby && window.WsgNearby.univ; return gateOf(typeof u === 'function' ? u() : u); }
  window.WsgNearby = Object.assign(window.WsgNearby || {}, { attach, gate });
})();
