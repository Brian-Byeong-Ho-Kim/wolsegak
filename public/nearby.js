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
    '.nb.load{opacity:.7}',
    '.nbm{display:flex;align-items:center;gap:4px;background:#fff;border:1.5px solid var(--c);border-radius:999px;padding:2px 8px 2px 4px;font:700 11.5px/1.35 "Pretendard Variable",Pretendard,sans-serif;color:#1f1a17;white-space:nowrap;box-shadow:0 1px 5px rgba(0,0,0,.22);cursor:default}',
    '.nbm i{width:16px;height:16px;border-radius:50%;background:var(--c);color:#fff;font:800 10px/16px sans-serif;text-align:center;font-style:normal}',
    '.nbm small{font-weight:600;opacity:.65}',
    '.nbm.s{background:#eef2ff}',
    '.nbm.gt{border-width:2px}',
    '.nbcam{width:11px;height:11px;border-radius:50%;background:#7c3aed;border:2px solid #fff;box-shadow:0 0 0 1px rgba(124,58,237,.6)}',
    '.nb .lg{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:3px;font-size:12px}',
    '.nb .lg span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}',
    '.nb .lg span::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--c)}'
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
  // 동물병원·ATM·무인발급기처럼 찾는 것과 다른 곳은 건너뛴다
  const SKIP = /동물|ATM|atm|무인민원|무인발급/;
  const near = (r, lat, lng, need) => { r = r.filter(x => !SKIP.test(x.place_name + ' ' + (x.category_name || '')) && (!need || need.test(x.category_name || ''))); return r.length ? { name: r[0].place_name, lat: +r[0].y, lng: +r[0].x, d: +r[0].distance || hav(lat, lng, +r[0].y, +r[0].x) } : null; };

  // 학교 정문(기준점): 전국 조사로 정해 둔 장소 이름(/data/univ_gate.json)을 학교 근처에서 찾는다.
  // 목록에 없는 학교는 캠퍼스 위치를 쓴다. 좌표는 저장하지 않는다.
  const gates = new Map();
  let gateNames = null;
  const loadGateNames = () => gateNames || (gateNames = fetch('/data/univ_gate.json').then(r => r.ok ? r.json() : {}).then(j => j.g || {}).catch(() => ({})));
  async function gateOf(u) {
    if (!u || !u.name || !(u.lat && u.lng)) return null;
    const key = u.name;
    if (gates.has(key)) return gates.get(key);
    const base = u.name.replace(/\(.*\)/, '').trim();
    const want = (await loadGateNames())[u.name];
    let g = null;
    if (want) {
      const r = await ask('kw', want, u.lat, u.lng, 5000);
      const hit = r.find(x => x.place_name === want && hav(u.lat, u.lng, +x.y, +x.x) <= 3000) || r.find(x => x.place_name.replace(/\s/g, '') === want.replace(/\s/g, '') && hav(u.lat, u.lng, +x.y, +x.x) <= 3000);
      if (hit) g = { name: base, label: '정문', lat: +hit.y, lng: +hit.x };
    }
    if (!g) g = { name: base, label: '캠퍼스', lat: u.lat, lng: u.lng };
    gates.set(key, g);
    return g;
  }

  const ITEMS = [
    ['cat', 'CS2', '편의점', 800, 1],
    ['cat', 'SW8', '지하철', 2000, 1],
    ['kw', '정류장', '버스', 800, 1, '버스정류장'],
    ['cat', 'PM9', '약국', 1500, 1],
    ['kw', '빨래방', '빨래방', 1500, 1],
    ['cat', 'HP8', '병원', 1500, 0],
    ['cat', 'MT1', '대형마트', 3000, 0],
    ['cat', 'CE7', '카페', 600, 0],
    ['cat', 'BK9', '은행', 1500, 0],
    ['kw', '파출소', '파출소·지구대', 2500, 0, '지구대', 's'],
    ['kw', '119안전센터', '소방·119', 3000, 0, '소방서', 's'],
    ['kw', '주민센터', '주민센터', 2500, 0, '행정복지센터']
  ];

  async function gather(lat, lng) {
    const k = lat.toFixed(4) + ',' + lng.toFixed(4);
    if (mem.has(k)) return mem.get(k);
    const job = (async () => {
      const u = window.WsgNearby && window.WsgNearby.univ;
      const [cctv, gate, ...found] = await Promise.all([
        window.WsgCctv ? WsgCctv.near(lat, lng, 300).catch(() => null) : null,
        gateOf(typeof u === 'function' ? u(lat, lng) : u),
        ...ITEMS.map(async ([kind, arg, label, rad, , alt]) => {
          // 버스정류장은 공공데이터(국토부·서울시) 위치 파일이 있으면 그것으로 — 카카오에는 시내버스 정류장이 거의 없다
          if (label === '버스' && window.WsgBus) { const b = await WsgBus.nearest(lat, lng, Math.max(rad, 1000)).catch(() => null); if (b) return b; }
          const need = label === '버스' ? /교통|정류/ : null;   // 버스는 교통시설(정류장)만
          let r = near(await ask(kind, arg, lat, lng, rad), lat, lng, need);
          if (alt) { const r2 = near(await ask(kind, alt, lat, lng, rad), lat, lng, need); if (r2 && (!r || r2.d < r.d)) r = r2; }
          return r;
        })
      ]);
      return { cctv, gate, found };
    })();
    mem.set(k, job);
    return job;
  }

  // ===== 지도 표시 + 옆 패널 =====
  // 시설마다 색을 다르게: 생활편의는 흰 바탕+색 테두리, 치안은 색 바탕(채움)으로 구분
  const COL = { '편의점': '#16a34a', '지하철': '#2563eb', '버스': '#0891b2', '약국': '#db2777', '빨래방': '#0284c7', '병원': '#e11d48', '대형마트': '#ca8a04', '카페': '#92400e', '은행': '#4f46e5', '주민센터': '#64748b', '파출소·지구대': '#1e3a8a', '소방·119': '#c2410c' };
  const C_CAM = '#7c3aed', C_GATE = '#ff6b3d';
  const ICON = { '파출소·지구대': '경', '소방·119': '119', '대형마트': '마' };
  const css2 = document.createElement('style');
  css2.textContent = [
    '.nbm.s{background:var(--c);color:#fff}.nbm.s i{background:#fff;color:var(--c)}.nbm.s small{opacity:.85}',
    '.nbp{position:absolute;right:10px;top:52px;z-index:530;width:258px;max-height:calc(100% - 130px);overflow:auto;background:#fff;border:1.5px solid #1f1a17;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.22);font:500 12.5px/1.5 "Pretendard Variable",Pretendard,sans-serif;color:#1f1a17;padding:10px 12px}',
    '.nbp.sheet{left:8px;right:8px;width:auto;top:auto;bottom:78px;max-height:42%}',
    '.nbp .hd{display:flex;gap:8px;align-items:flex-start}.nbp .hd b{flex:1;font-size:13.5px;line-height:1.35}.nbp .hd button{border:0;background:none;font-size:15px;cursor:pointer;opacity:.6;padding:0 2px}',
    '.nbp .gate{margin-top:6px;font-weight:700}.nbp .gate em{font-style:normal;color:#c2410c}',
    '.nbp h4{margin:9px 0 2px;font-size:11.5px;letter-spacing:.02em;opacity:.6;font-weight:700}',
    '.nbp .it{display:grid;grid-template-columns:12px 64px 1fr auto;gap:6px;align-items:center;width:100%;border:0;background:none;padding:4px 0;font:inherit;text-align:left;cursor:pointer;color:inherit;border-top:1px solid #f3ece6}',
    '.nbp .it:hover{background:#fff7f1}.nbp .it .dt{width:11px;height:11px;border-radius:50%;border:2.5px solid var(--c);background:#fff}.nbp .it.s .dt{background:var(--c)}',
    '.nbp .it .lb{font-weight:700;white-space:nowrap}.nbp .it .nm{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.7}.nbp .it .d{font-weight:700;white-space:nowrap}',
    '.nbp .src{margin-top:8px;font-size:11px;opacity:.6}',
    '.focusMode .kdeal,.focusMode .kdong,.focusMode .dlab,.focusMode .dcirc,.focusMode .ddot{display:none!important}',
    '.ppin{width:22px;height:22px;border-radius:50% 50% 50% 0;background:#ff6b3d;border:3px solid #fff;transform:rotate(-45deg) translate(4px,-4px);box-shadow:0 2px 6px rgba(0,0,0,.35)}.ppin>.x{display:none}',
    '.nbp .pdeal{margin-top:4px;font-size:12.5px}.nbp .pdeal>div{padding:2px 0}.nbp .pdeal .nlinks,.nbp .pdeal .mlinks{margin:2px 0}',
    '.nbp .pdeal>div:first-child{opacity:.7}',
    '.nbpOpen{position:absolute;left:50%;transform:translateX(-50%);bottom:84px;z-index:531;background:#1f1a17;color:#fff;border:0;border-radius:999px;padding:9px 16px;font:700 13px/1 "Pretendard Variable",Pretendard,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.3);cursor:pointer}',
    '.nb.mini{background:none;border:0;padding:0;margin:6px 0 2px;font-size:12px;color:#c2410c;font-weight:600}'
  ].join('');
  document.head.appendChild(css2);

  let theMap = null, theWrap = null, layer = [], owner = null, watch = null, panel = null, curPos = null;
  function clearMap() { layer.forEach(o => o.setMap(null)); layer = []; owner = null; clearInterval(watch); watch = null; if (panel) panel.hidden = true; if (openBtn) openBtn.hidden = true; if (theWrap) theWrap.classList.remove('focusMode'); }
  function chip(pos, html, s, c, title, z) {
    const d = document.createElement('div'); d.className = 'nbm' + (s ? ' s' : ''); d.style.setProperty('--c', c); d.innerHTML = html; d.title = title || '';
    layer.push(new kakao.maps.CustomOverlay({ position: pos, content: d, xAnchor: .5, yAnchor: 1.2, zIndex: z || 45, map: theMap }));
    return d;
  }
  // 실제 걷는 길: /api/walk (카카오 도보 경로). 같은 구간은 이 페이지 안에서만 기억한다.
  const walkMem = new Map();
  function walkRoute(a, b) {
    const k = [a.lat, a.lng, b.lat, b.lng].map(v => (+v).toFixed(5)).join(',');
    if (!walkMem.has(k)) walkMem.set(k, fetch(`/api/walk?sx=${a.lng}&sy=${a.lat}&ex=${b.lng}&ey=${b.lat}`).then(r => r.ok ? r.json() : null).then(j => j && j.p && j.p.length > 1 ? j : null).catch(() => null));
    return walkMem.get(k);
  }
  // 지도 오른쪽(좁으면 아래)에 붙는 패널. 다른 기능(안심 동선)도 같이 쓴다.
  let onCloseCb = null, openBtn = null;
  function opener() {
    if (!openBtn) {
      openBtn = document.createElement('button'); openBtn.type = 'button'; openBtn.className = 'nbpOpen'; openBtn.hidden = true;
      openBtn.textContent = 'ⓘ 선택한 곳 정보';
      ['click', 'mousedown', 'touchstart'].forEach(ev => openBtn.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
      openBtn.onclick = () => { openBtn.hidden = true; if (panel) panel.hidden = false; };
      theWrap.appendChild(openBtn);
    }
    return openBtn;
  }
  function showPanel(el, title, onClose) {
    if (!theWrap) return null;
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'nbp'; panel.hidden = true;
      ['click', 'mousedown', 'touchstart', 'wheel', 'dblclick'].forEach(ev => panel.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
      theWrap.appendChild(panel);
    }
    panel.classList.toggle('sheet', theWrap.clientWidth < 560);
    panel.innerHTML = `<div class="hd"><b>${esc(title || '이 위치')}</b><button type="button" aria-label="닫기">✕</button></div><div class="bd"></div>`;
    onCloseCb = onClose || null;
    panel.querySelector('.hd button').onclick = () => {
      // 모바일(아래 시트)에서는 정보창만 접고, 고른 건물·핀·동선 표시는 그대로 둔다
      if (panel.classList.contains('sheet')) { panel.hidden = true; opener().hidden = false; return; }
      const cb = onCloseCb; clearMap(); if (cb) cb(); else if (el && el.isConnected) { const x = el.querySelector('.x'); x ? x.click() : 0; }
    };
    if (openBtn) openBtn.hidden = true;
    panel.hidden = false; owner = el;
    clearInterval(watch);
    theWrap.classList.add('focusMode');   // 고른 동안 다른 매물 표시는 숨김
    // 말풍선이 닫히면 패널·표시도 닫는다 (핀은 직접 닫음). 화면 밖으로 나가 잠시 DOM에서 빠지는 건 닫힘이 아님
    if (!(el && el.__pin)) watch = setInterval(() => { if (owner !== el || !el) return; if (el.__ov ? !el.__ov.getMap() : !el.isConnected) clearMap(); }, 600);   // 핀은 직접 닫으므로 감시하지 않음
    return panel.querySelector('.bd');
  }
  function drawMap(el, lat, lng, { gate, found, cctv }) {
    if (!theMap) return;
    const LL = (a, b) => new kakao.maps.LatLng(a, b);
    ITEMS.forEach((it, i) => {
      const r = found[i], s = it[6] === 's'; if (!r || !r.lat || r.d > (s ? 2500 : 700)) return;
      const c = COL[it[2]] || '#ea580c';
      chip(LL(r.lat, r.lng), `<i>${ICON[it[2]] || it[2][0]}</i>${esc(it[2])} <small>${fmtM(r.d)}</small>`, s, c, r.name, s ? 47 : 45);
    });
    let gateChip = null;
    if (gate && hav(lat, lng, gate.lat, gate.lng) <= 6000)
      gateChip = chip(LL(gate.lat, gate.lng), `<i>학</i>${esc(gate.name)} ${gate.label} <small>도보 ${walk(hav(lat, lng, gate.lat, gate.lng))}분</small>`, false, C_GATE, '', 48);
    // 주요 동선(학교 정문·지하철·버스): 먼저 옅은 점선(직선)을 긋고, 실제 걷는 길을 받으면 실선으로 바꾼다
    const line = (to, color, onWalk) => {
      const st = new kakao.maps.Polyline({ map: theMap, path: [LL(lat, lng), LL(to.lat, to.lng)], strokeWeight: 3, strokeColor: color, strokeOpacity: .45, strokeStyle: 'shortdash', zIndex: 40 });
      layer.push(st);
      if (hav(lat, lng, to.lat, to.lng) > 3800) { st.setOptions({ strokeStyle: 'solid', strokeOpacity: .85, strokeWeight: 4 }); return; }
      walkRoute({ lat, lng }, to).then(w => {
        if (owner !== el) return;
        if (!w) { st.setOptions({ strokeStyle: 'solid', strokeOpacity: .85, strokeWeight: 4 }); return; }   // 실패하면 직선 실선
        st.setMap(null);
        layer.push(new kakao.maps.Polyline({ map: theMap, path: w.p.map(p => LL(p[0], p[1])), strokeWeight: 5, strokeColor: color, strokeOpacity: .9, strokeStyle: 'solid', zIndex: 41 }));
        onWalk && onWalk(w);
      });
    };
    const mins = w => Math.max(1, Math.round(w.t / 60));
    if (gateChip) line(gate, C_GATE, w => {
      const sm = gateChip.querySelector('small'); if (sm) sm.textContent = '도보 ' + mins(w) + '분';
      const gl = panel && panel.querySelector('.gate');
      if (gl) gl.innerHTML = `${esc(gate.name)} ${gate.label}까지 걸어서 <em>약 ${mins(w)}분</em> <span style="font-weight:400;opacity:.65">(걷는 길 ${fmtM(w.d)})</span>`;
    });
    ITEMS.forEach((it, i) => {
      const r = found[i]; if (!(r && r.lat && (it[2] === '지하철' || it[2] === '버스') && r.d <= 2000)) return;
      line(r, COL[it[2]], w => { const c = layer.map(o => o.getContent && o.getContent()).find(d => d && d.title === r.name); const sm = c && c.querySelector('small'); if (sm) sm.textContent = '도보 ' + mins(w) + '분'; });
    });
    // 공공 CCTV: 선택한 곳 둘레 300m 원 + 개수 표시 + 그 안의 CCTV 점 (선택하면 바로 보이게)
    if (cctv) {
      layer.push(new kakao.maps.Circle({ map: theMap, center: LL(lat, lng), radius: 300, strokeWeight: 2, strokeColor: C_CAM, strokeOpacity: .7, strokeStyle: 'shortdash', fillColor: C_CAM, fillOpacity: .05, zIndex: 30 }));
      chip(LL(lat + 300 / 111320, lng), `<i>CC</i>CCTV <small>300m 안 ${cctv.cams}대</small>`, true, C_CAM, '행정안전부 공공 CCTV', 46);
    }
    if (window.WsgCctv && WsgCctv.pts) WsgCctv.pts(lat, lng).then(pts => {
      if (owner !== el) return;
      for (const p of pts) {
        if (hav(lat, lng, p[0], p[1]) > 300) continue;
        const d = document.createElement('div'); d.className = 'nbcam'; d.title = '공공 CCTV ' + p[2] + '대';
        layer.push(new kakao.maps.CustomOverlay({ position: LL(p[0], p[1]), content: d, xAnchor: .5, yAnchor: .5, zIndex: 44, map: theMap }));
      }
    }).catch(() => {});
  }
  function renderPanel(bd, lat, lng, { cctv, gate, found }) {
    let h = '';
    if (gate && hav(lat, lng, gate.lat, gate.lng) <= 6000) {
      const d = hav(lat, lng, gate.lat, gate.lng);
      h += `<div class="gate">${esc(gate.name)} ${gate.label}까지 걸어서 <em>약 ${walk(d)}분</em> <span style="font-weight:400;opacity:.65">(직선 ${fmtM(d)})</span></div>`;
    }
    const row = (i) => { const it = ITEMS[i], r = found[i], s = it[6] === 's'; return r ? `<button type="button" class="it${s ? ' s' : ''}" data-i="${i}" style="--c:${COL[it[2]] || '#ea580c'}"><span class="dt"></span><span class="lb">${esc(it[2])}</span><span class="nm">${esc(r.name)}</span><span class="d">${fmtM(r.d)}</span></button>` : ''; };
    const safe = ITEMS.map((it, i) => it[6] === 's' ? row(i) : '').join('');
    const cam = cctv ? `<div class="it s" style="--c:${C_CAM};cursor:default"><span class="dt"></span><span class="lb">CCTV</span><span class="nm">300m 안 공공 CCTV</span><span class="d">${cctv.cams}대</span></div>` : '';
    const life = ITEMS.map((it, i) => it[6] !== 's' ? row(i) : '').join('');
    // 처음에는 정문까지 거리만 보여 주고, 치안·생활편의는 눌러서 펼친다
    h += `<details class="nbmore"><summary style="cursor:pointer;margin:10px 0 2px;font-weight:700;font-size:13px;color:#57534e">주변 치안·생활편의 보기${cctv ? ` · CCTV ${cctv.cams}대` : ''}</summary><h4>치안·안전</h4>${safe + cam || '<div style="opacity:.6">찾지 못했어요</div>'}<h4>생활편의</h4>${life || '<div style="opacity:.6">찾지 못했어요</div>'}`;
    h += '<div class="src">카카오 장소 정보' + (cctv ? ' · CCTV는 행정안전부 공공데이터' : '') + ' · 거리는 직선, 도보 시간은 추정 · 정문·지하철·버스는 실제 걷는 길로(카카오 도보 경로) · 누르면 지도에서 보여요</div></details>';
    bd.innerHTML = h;
    bd.querySelectorAll('button.it').forEach(b => b.onclick = () => { const r = found[+b.dataset.i]; if (r && theMap) theMap.panTo(new kakao.maps.LatLng(r.lat, r.lng)); });
  }

  // el: 말풍선 요소, lat/lng: 건물 위치. 지도가 있으면 생활·치안 정보는 옆 패널과 지도 표시로, 말풍선에는 한 줄만 남긴다.
  // opt: { title, top, bottom, onClose } — top/bottom 은 패널 위·아래에 함께 넣을 요소
  // 고른 곳이 아래 정보 창(휴대폰)이나 옆 창(PC)에 가리지 않게, 보이는 지도 영역 가운데로 옮긴다
  function focusVisible(lat, lng) {
    try {
      if (!theMap || !panel) return;
      const node = theMap.getNode ? theMap.getNode() : theWrap;
      const mr = node.getBoundingClientRect(), pr = panel.getBoundingClientRect();
      let tx = mr.width / 2, ty = mr.height / 2;
      if (pr.width > mr.width * 0.6 && pr.top - mr.top > mr.height * 0.25) ty = Math.max(70, (pr.top - mr.top) / 2);
      else if (pr.left - mr.left > mr.width * 0.4) tx = (pr.left - mr.left) / 2;
      const p = theMap.getProjection().containerPointFromCoords(new kakao.maps.LatLng(lat, lng));
      theMap.panBy(Math.round(p.x - tx), Math.round(p.y - ty));
    } catch (e) {}
  }
  function attach(el, lat, lng, opt) {
    if (!el || !(window.kakao && kakao.maps && kakao.maps.services)) return;
    if (lat && typeof lat.getLat === 'function') { lng = lat.getLng(); lat = lat.getLat(); }
    opt = opt || {};
    if (theMap && theWrap) {
      clearMap(); curPos = { lat, lng };
      const tEl = el.querySelector('.ad') || el.querySelector('b');
      let title = opt.title || (tEl ? tEl.textContent.trim() : '이 위치');
      // 건물 말풍선이면: 지도에는 핀만 남기고, 말풍선 내용은 패널로 옮긴다 (닫기 버튼은 숨긴 채 남겨 둠)
      let moved = null;
      if (!el.__pin && el.classList.contains('kpop')) {
        moved = document.createElement('div'); moved.className = 'pdeal';
        [...el.childNodes].forEach(n => { if (n.nodeType === 1 && (n.classList.contains('x') || n === tEl)) return; moved.appendChild(n); });
        if (tEl) tEl.remove();
        el.className = 'ppin';
      }
      const bd = showPanel(el, title, opt.onClose);
      if (moved) bd.appendChild(moved);
      const fac = document.createElement('div'); fac.innerHTML = '<div style="opacity:.7;margin-top:6px">주변 생활·치안 시설 찾는 중…</div>';
      if (opt.top) bd.appendChild(opt.top);
      bd.appendChild(fac);
      if (opt.bottom) bd.appendChild(opt.bottom);
      setTimeout(() => focusVisible(lat, lng), 120);
      gather(lat, lng).then(d => { if (owner !== el) return; if (!opt.title) { const t2 = el.querySelector('.ad') || el.querySelector('b'); if (t2) panel.querySelector('.hd b').textContent = t2.textContent.trim(); } renderPanel(fac, lat, lng, d); drawMap(el, lat, lng, d); })
        .catch(() => { fac.textContent = '주변 정보를 불러오지 못했어요.'; });
      return;
    }
    // 지도 패널을 쓸 수 없는 곳: 말풍선 안에 짧게
    const nb = document.createElement('div'); nb.className = 'nb load'; nb.textContent = '주변 정보 찾는 중…';
    const after = el.querySelector('.nlinks') || (el.querySelector('b') && el.querySelector('b').nextElementSibling);
    after ? after.insertAdjacentElement('afterend', nb) : el.appendChild(nb);
    gather(lat, lng).then(d => {
      const main = ITEMS.map((it, i) => it[4] && d.found[i] ? `<span>${it[2]} <b>${fmtM(d.found[i].d)}</b></span>` : '').filter(Boolean);
      nb.classList.remove('load'); nb.innerHTML = main.length ? `<div class="row">${main.join('')}</div>` : '주변 정보를 찾지 못했어요.';
    }).catch(() => { nb.textContent = '주변 정보를 불러오지 못했어요.'; });
  }
  // 지금 지도의 기준 학교 정문(없으면 null)
  function gate() { const u = window.WsgNearby && window.WsgNearby.univ; return gateOf(typeof u === 'function' ? u() : u); }
  window.WsgNearby = Object.assign(window.WsgNearby || {}, { attach, gate, clear: clearMap, showPanel, current: () => (owner && curPos ? { lat: curPos.lat, lng: curPos.lng, el: owner } : null), setTitle(t) { if (panel) panel.querySelector('.hd b').textContent = t; }, hasPanel: () => !!(theMap && theWrap), useMap(m, wrap) { theMap = m; theWrap = wrap || (m && m.getNode && m.getNode().parentElement) || null; } });
})();
