// 학교별 시세 페이지: 카카오맵에서 학교를 고르거나 목록에서 고르면 지도에 표시
(async () => {
  const KEY = '6c67906fb926c31e6e09524a74d819c6';
  const hint = document.getElementById('umapHint');
  try {
    await new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KEY + '&autoload=false&libraries=services';
      sc.onload = () => kakao.maps.load(res); sc.onerror = rej; document.head.appendChild(sc);
    });
  } catch (e) { hint.textContent = '지도를 불러오지 못했어요. 아래 목록에서 학교를 골라 주세요.'; return; }
  const links = [...document.querySelectorAll('.sido a[data-k]')];
  let geo = {};
  try { geo = await (await fetch('/data/univ_geo.json')).json(); } catch (e) {}
  const LL = (a, b) => new kakao.maps.LatLng(a, b);
  const map = new kakao.maps.Map(document.getElementById('umap'), { center: LL(36.4, 127.8), level: 13 });
  { const w = document.getElementById('umap').parentElement; if (getComputedStyle(w).position === 'static') w.style.position = 'relative'; window.WsgNearby && WsgNearby.useMap && WsgNearby.useMap(map, w); window.WsgZoom && WsgZoom.attach(map, w); }
  const col = m => m == null ? '#78716c' : m < 35 ? '#16a34a' : m < 45 ? '#2563eb' : m < 55 ? '#d97706' : '#dc2626';
  const byKey = new Map(), labels = [];
  // 확대하면, 서로 안 겹치는 학교부터 이름을 보여 준다
  const layout = () => {
    const proj = map.getProjection(), box = document.getElementById('umap'), W = box.clientWidth, H = box.clientHeight, lv = map.getLevel();
    const taken = [], vis = [];
    for (const o of labels) {
      const p = proj.containerPointFromCoords(o.pos);
      if (p.x < -20 || p.y < -10 || p.x > W + 20 || p.y > H + 10) { o.sl.classList.remove('show'); continue; }
      vis.push({ o, x: p.x, y: p.y });
    }
    vis.sort((a, b) => a.o.pr - b.o.pr);
    for (const { o, x, y } of vis) {
      const b = [x - 8, y - 9, x + 10 + o.w, y + 9];
      const hit = lv > 11 || taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
      o.sl.classList.toggle('show', !hit);
      taken.push(hit ? [x - 8, y - 8, x + 8, y + 8] : b);
    }
  };
  const bubble = document.createElement('div'); bubble.className = 'ubub';
  const bov = new kakao.maps.CustomOverlay({ content: bubble, yAnchor: 1.9, clickable: true, zIndex: 20 });
  let sel = null, lastDot = 0;
  const addrOf = k => links.find(a => a.dataset.k === k);
  // 학교를 관심 지역으로 저장/해제 (로그인하면 계정, 아니면 이 기기에 저장)
  let IDX = null, meUser;
  const favKey = x => (x.places || []).join(',') + '|' + (x.dongs || []).join(',');
  const locFav = () => { try { return JSON.parse(localStorage.getItem('wsg-fav') || '[]'); } catch (e) { return []; } };
  async function favObj(o) {
    const [name] = o.a.dataset.k.split('|'), code = o.a.dataset.s;
    if (!IDX) { try { IDX = await (await fetch('/data/index.json')).json(); } catch (e) { IDX = { sgg: [] }; } }
    const s = IDX.sgg.find(x => x.code === code), [sd, ...rest] = (s ? s.name : '').split(' ');
    const sh = { 서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 충청북도: '충북', 충청남도: '충남', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주', 강원특별자치도: '강원', 전북특별자치도: '전북', 전남광주통합특별시: '전남광주' };
    return { places: [code], dongs: [], univ: name, label: name.replace(/대학교/, '대') + (s ? ' · ' + (sh[sd] || sd) + ' ' + rest.join(' ') : '') };
  }
  async function favInit(o, btn, msg) {
    const f = await favObj(o), k = favKey(f);
    const paint = a => { const h = a.some(x => favKey(x) === k); btn.textContent = h ? '★ 관심 지역에 저장됨' : '☆ 관심 지역에 저장'; btn.setAttribute('aria-pressed', h); };
    paint(locFav());
    if (meUser === undefined) { try { meUser = (await (await fetch('/api/me', { cache: 'no-store' })).json()).user || null; } catch (e) { meUser = null; } }
    if (meUser) { try { const r = await fetch('/api/saved', { cache: 'no-store' }); if (r.ok) paint((await r.json()).data.fav || []); } catch (e) {} }
    btn.onclick = async () => {
      btn.disabled = true; msg.textContent = '';
      const upd = a => a.some(x => favKey(x) === k) ? a.filter(x => favKey(x) !== k) : [f, ...a].slice(0, 20);
      try {
        if (!meUser) { const a = upd(locFav()); localStorage.setItem('wsg-fav', JSON.stringify(a)); paint(a); msg.innerHTML = ' <a href="/?login=1">로그인</a>하면 계정에 저장돼요.'; }
        else {
          const cur = (await (await fetch('/api/saved', { cache: 'no-store' })).json()).data || {}, a = upd(cur.fav || []); cur.fav = a;
          const w = await fetch('/api/saved', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: cur }) });
          if (!w.ok) throw 0; try { localStorage.setItem('wsg-fav', JSON.stringify(a)); } catch (e) {} paint(a);
        }
      } catch (e) { msg.textContent = ' 저장하지 못했어요.'; }
      btn.disabled = false;
    };
  }
  const show = o => {
    bubble.innerHTML = `<div class="upop"><b>${o.name}</b><small>${o.m ? '원룸 중간 월세 ' + o.m + '만원' : '거래가 적어 시군구 기준으로 봐요'}</small><br><a href="${o.a.getAttribute('href')}" onclick="location.href=this.href;return false">더 자세히 시세 보기 →</a><br><button type="button" class="ufav">☆ 관심 지역에 저장</button><span class="ufm"></span></div>`;
    favInit(o, bubble.querySelector('.ufav'), bubble.querySelector('.ufm'));
    bov.setPosition(o.pos); bov.setMap(map);
  };
  // 말풍선이 지도 밖으로 잘려 링크를 못 누르는 일이 없도록, 점이 가장자리에 있으면 지도를 살짝 밀어 준다
  const keepInView = pos => {
    try {
      const pt = map.getProjection().containerPointFromCoords(pos), box = document.getElementById('umap');
      const w = box.clientWidth, h = box.clientHeight;
      const dy = pt.y < 130 ? 130 - pt.y : pt.y > h - 30 ? h - 30 - pt.y : 0;
      const dx = pt.x < 120 ? 120 - pt.x : pt.x > w - 120 ? w - 120 - pt.x : 0;
      if (dx || dy) map.panBy(dx, dy);
    } catch (e) {}
  };
  const select = (k, fly) => {
    const o = byKey.get(k); if (!o) return;
    if (sel) { sel.a.classList.remove('sel'); sel.el.classList.remove('on'); }
    sel = o; o.a.classList.add('sel'); o.el.classList.add('on');
    if (fly) { if (map.getLevel() > 5) map.setLevel(4); map.panTo(o.pos); }
    else keepInView(o.pos);
    show(o);
  };
  for (const a of links) {
    const k = a.dataset.k, c = geo[k]; if (!c) continue;
    const m = a.dataset.m ? +a.dataset.m : null;
    const name = a.childNodes[0].textContent.trim();
    const el = document.createElement('div'); el.className = 'ud'; el.style.background = col(m); el.title = name;
    el.onclick = e => { e.stopPropagation(); lastDot = Date.now(); select(k, false); openSchool(k); };
    const pos = LL(c[0], c[1]);
    const sl = document.createElement('span'); sl.className = 'sl'; const short = name.replace(/\(.*\)/, ''); sl.textContent = short; el.appendChild(sl);
    labels.push({ pos, sl, w: short.length * 12.5 + 8, pr: /대학교$/.test(short) ? 0 : 1 });
    new kakao.maps.CustomOverlay({ position: pos, content: el, yAnchor: .5, xAnchor: .5, clickable: true, map });
    byKey.set(k, { a, el, pos, m, name });
    // 목록: 누르면 그 학교 페이지로 이동, PC에서는 마우스를 올리면 지도가 그 학교로 이동
    a.addEventListener('mouseenter', () => { if (matchMedia('(hover:hover)').matches && !picked) select(k, true); });
    // PC 넓은 화면: 학교를 누르면 오른쪽 지도에 그 학교 주변 실거래를 보여 준다 (학교 페이지는 말풍선의 '시세 보기'로)
    a.addEventListener('click', e => {
      if (!matchMedia('(min-width:1024px)').matches || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault(); select(k, true); openSchool(k);
    });
  }

  // ===== 학교 주변 실거래 핀 =====
  // 카카오 좌표는 저장·캐시하지 않고 화면에 그릴 때만 실시간으로 조회한다 (카카오 정책).
  const geocoder = new kakao.maps.services.Geocoder(), places = new kakao.maps.services.Places();
  const kFind = (q, kw) => new Promise(res => { try { const done = (r, st) => res(st === kakao.maps.services.Status.OK && r && r[0] ? { lat: +r[0].y, lng: +r[0].x } : null); kw ? places.keywordSearch(q, done) : geocoder.addressSearch(q, done); } catch (e) { res(null); } });
  const dist = (a, b) => { const R = 6371, d = Math.PI / 180, x = (b.lng - a.lng) * d * Math.cos((a.lat + b.lat) / 2 * d), y = (b.lat - a.lat) * d; return R * Math.hypot(x, y); };
  const dmsg = document.createElement('div'); dmsg.id = 'udeal'; dmsg.className = 'hide'; document.getElementById('umapWrap').appendChild(dmsg);
  const setMsg = t => { dmsg.textContent = t || ''; dmsg.classList.toggle('hide', !t); };
  const addrCache = new Map();
  const loadAddr = c => { if (!addrCache.has(c)) addrCache.set(c, fetch('/data/addr/' + c + '.json').then(r => r.ok ? r.json() : null).catch(() => null)); return addrCache.get(c); };
  let dealOv = [], dealPop = null, dealGen = 0, picked = null;
  const clearDeals = () => { dealGen++; dealOv.forEach(o => o.setMap(null)); dealOv = []; if (dealPop) { dealPop.setMap(null); dealPop = null; } };
  const dd = v => { v = String(v).padStart(6, '0'); return v.slice(0, 2) + '.' + v.slice(2, 4) + '.' + v.slice(4); };
  const eok = m => m >= 10000 ? Math.floor(m / 10000) + '억' + (m % 10000 ? ' ' + (m % 10000).toLocaleString() : '') : m.toLocaleString() + '만';
  const fl = f => f == null ? '-' : f < 0 ? '지하' : f;
  // 건물 연식: 준공연도(국토부 실거래 신고값) 기준으로 올해까지 몇 년 됐는지
  const ageTx = y => { if (!y) return ''; const n = new Date().getFullYear() - y; return ' · ' + (n <= 0 ? '신축' : n + '년 됨') + ' (' + y + '년 준공)'; };
  const TN = ['단독·다가구', '빌라', '오피스텔', '아파트', '단독·다가구'];   // 건물 종류 (방 크기는 면적으로 따로 표시)
  const catOf = r => r[0] === 0 ? (r[2] <= 23 ? 0 : 4) : r[0];
  const escH = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nB62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const nTok = v => { let n = Math.round(v * 1e7) + 2e9, s = ''; while (n > 0) { s = nB62[n % 62] + s; n = Math.floor(n / 62); } return s || '0'; };
  function naverCenter(lat, lng) { return nTok(lng) + '-' + nTok(lat); }
  const nLand = (p, z) => 'https://fin.land.naver.com/map?center=' + naverCenter(p.getLat(), p.getLng()) + '&zoom=' + Math.max(12, Math.min(z || 17, 18)) + '&tradeTypes=B1-B2&realEstateTypes=A05-A06-A07-C02-A02';
  const dLand = (p, z) => 'https://www.dabangapp.com/map/onetwo?m_lat=' + p.getLat().toFixed(6) + '&m_lng=' + p.getLng().toFixed(6) + '&m_zoom=' + (z || 16);
  const nLink = (p, z) => '<div class="nlinks">매물보기 : <a class="nlink" title="네이버 부동산: 이 위치 주변으로 열려요" href="' + nLand(p, z) + '" target="_blank" rel="noopener noreferrer">네이버</a>, <a class="nlink" title="다방: 이 위치로 열려요" href="' + dLand(p, z || 18) + '" target="_blank" rel="noopener noreferrer">다방</a></div>';
  function showDealPop(g, pos) {
    if (dealPop) dealPop.setMap(null);
    const el = document.createElement('div'); el.className = 'kpop';
    const rows = g.deals.map(r => '<div>' + dd(r[7]) + ' · ' + (r[4] <= 0 ? '전세 ' + eok(r[3]) : r[3].toLocaleString() + '/' + r[4] + '만') + ' · ' + Math.round(r[2]) + '㎡ · ' + fl(r[5]) + '층' + ageTx(r[6]) + (r[8] === 2 ? ' · 갱신' : '') + '</div>').join('');
    el.innerHTML = '<span class="x" aria-label="닫기">✕</span><b>' + escH(g.nm || (g.dong + ' ' + g.jb)) + '</b><div style="opacity:.65">' + escH(g.dong + ' ' + g.jb) + ' · ' + TN[catOf(g.deals[0])] + '</div>' + rows;
    window.__nvDong = g.dong;
    el.querySelector('b').nextElementSibling.insertAdjacentHTML('afterend', nLink(pos));
    window.WsgNearby && WsgNearby.attach && WsgNearby.attach(el, pos);
    el.querySelector('.x').onclick = () => { dealPop.setMap(null); dealPop = null; };
    dealPop = new kakao.maps.CustomOverlay({ position: pos, content: el, yAnchor: 1, clickable: true, zIndex: 30, map }); el.__ov = dealPop;
  }
  async function openSchool(k) {
    const o = byKey.get(k); if (!o) return;
    picked = k; clearDeals();
    const gen = dealGen, code = (window.__nvCode = o.a.dataset.s, window.__nvLabel = (((IDX && IDX.sgg) || []).find(x => x.code === o.a.dataset.s) || {}).name || '', o.a.dataset.s), sc = { lat: o.pos.getLat(), lng: o.pos.getLng() };
    map.setLevel(4); map.setCenter(o.pos);
    setTimeout(() => { try { map.panBy(0, Math.round(document.getElementById('umap').clientHeight * 0.24)); } catch (e) {} }, 120);   // 아래 상자들이 보이도록 학교를 위쪽으로
    setMsg(o.name + ' 주변 실거래 찾는 중…');
    const d = await loadAddr(code);
    if (gen !== dealGen) return;
    if (!d) { setMsg(o.name + ': 이 지역은 주소가 있는 실거래 데이터가 아직 없어요.'); return; }
    // 1) 동 중심을 찾아 학교에서 가까운 동만 고른다
    const dongs = [...new Set(d.rows.map(r => r[1]))];
    const cen = await Promise.all(dongs.map(async i => ({ i, c: await kFind(d.name + ' ' + d.dongs[i]) })));
    if (gen !== dealGen) return;
    const near = cen.filter(x => x.c).map(x => ({ i: x.i, km: dist(sc, x.c) })).sort((a, b) => a.km - b.km).filter((x, n) => n < 3 || x.km < 1.5).slice(0, 5);
    const ok = new Set(near.map(x => x.i)), dkm = new Map(near.map(x => [x.i, x.km]));
    // 1-2) 학교 가까운 동 기준으로 종류별(원룸·투룸·빌라·오피스텔·아파트) 시세 상자를 학교 아래에 보여 준다
    try {
      const sgd = await (await fetch('/data/sgg/' + code + '.json')).json();
      if (gen !== dealGen) return;
      // 학교 페이지·판정과 같은 기준: 원룸형 = 아파트 제외 전용 23㎡ 이하, 신규 계약(갱신 제외). 범위만 '학교 가까운 동'으로 좁힌다.
      const nn = new Set(near.map(x => d.dongs[x.i]));
      const CATS = [
        { k: 't0', l: '원룸형', sub: '~23㎡(7평) · 보증금 2천↓', f: r => r[0] !== 3 && r[2] <= 23, dep: 2000 },
        { k: 't4', l: '투룸형', sub: '23~60㎡ · 보증금 5천↓', f: r => r[0] !== 3 && r[2] > 23 && r[2] <= 60, dep: 5000 },
        { k: 't3', l: '아파트', sub: '60㎡ 이하', f: r => r[0] === 3 && r[2] <= 60, dep: Infinity }
      ];
      const qv = (arr, f) => { const x = arr.slice().sort((p, q) => p - q); return x[Math.min(x.length - 1, Math.floor(x.length * f))]; };
      const md = arr => { const x = arr.slice().sort((p, q) => p - q), i = (x.length - 1) / 2; return Math.round((x[Math.floor(i)] + x[Math.ceil(i)]) / 2); };
      const wrapDiv = document.createElement('div'); wrapDiv.className = 'schinfo';
      const rows = sgd.rows.filter(r => r[8] !== 2 && nn.has(sgd.dongs[r[1]]));
      for (const c of CATS) {
        const rs = rows.filter(c.f); if (!rs.length) continue;
        const rr = rs.filter(r => r[4] > 0 && r[3] <= c.dep).map(r => r[4]), jj = rs.filter(r => r[4] <= 0).map(r => r[3]);
        const box = document.createElement('div'); box.className = 'kdong big ' + c.k;
        let h = '<b>' + c.l + '</b>';
        if (rr.length >= 3) h += '<div>월세 ' + md(rr) + '만</div><span>절반이 ' + qv(rr, .25) + '~' + qv(rr, .75) + '만 · ' + rr.length.toLocaleString() + '건</span>';
        else if (rr.length) h += '<div>월세 ' + md(rr) + '만</div><span>' + rr.length + '건</span>';
        if (jj.length >= 3) h += '<span>전세 ' + eok(md(jj)) + ' (' + jj.length + '건)</span>';
        box.innerHTML = h + '<small>' + c.sub + ' · 가까운 동</small>';
        wrapDiv.appendChild(box);
      }
      if (wrapDiv.children.length) dealOv.push(new kakao.maps.CustomOverlay({ position: o.pos, content: wrapDiv, xAnchor: .5, yAnchor: 0, zIndex: 25, map }));
    } catch (e) {}
    // 2) 그 동의 월세 거래(소형, 빌라·오피스텔·아파트)를 건물별로 묶는다
    const groups = new Map(); let total = 0;
    for (const r of d.rows) {
      if (!ok.has(r[1]) || !r[9] || r[2] > 60) continue;
      total++;
      const key = r[1] + '|' + r[9]; let g = groups.get(key);
      if (!g) groups.set(key, g = { dong: d.dongs[r[1]], jb: r[9], nm: r[10] >= 0 ? d.names[r[10]] : '', km: dkm.get(r[1]) || 9, deals: [] });
      g.deals.push(r);
    }
    const list = [...groups.values()].sort((a, b) => a.km - b.km || b.deals[0][7] - a.deals[0][7]).slice(0, 150);   // 학교에서 가까운 동부터
    if (!list.length) { setMsg(o.name + ' 주변에는 최근 12개월 실거래(주소 있는 것)가 없어요. 단독·다가구는 지번이 공개되지 않아 지도에 못 그려요.'); return; }
    // 학교에서 500m·1km 안을 원으로 표시 (가까운 곳 위주로 보도록)
    for (const [rad, op] of [[500, .5], [1000, .3]]) dealOv.push(new kakao.maps.Circle({ center: o.pos, radius: rad, strokeWeight: 2, strokeColor: '#ff6b3d', strokeOpacity: op + .2, strokeStyle: 'dashed', fillColor: '#ff6b3d', fillOpacity: rad === 500 ? .06 : .03, map }));
    for (const [rad, t] of [[500, '500m'], [1000, '1km']]) dealOv.push(new kakao.maps.CustomOverlay({ position: LL(sc.lat + rad / 111320, sc.lng), content: '<div class="rlab">' + t + '</div>', xAnchor: .5, yAnchor: .5, zIndex: 3, map }));
    const band = { 300: 0, 500: 0, 1000: 0 }, bandW = { 500: [], 1000: [] }; let i = 0, shown = 0;
    const work = async () => {
      while (i < list.length) {
        const g = list[i++];
        const c = (await kFind(d.name + ' ' + g.dong + ' ' + g.jb)) || (g.nm ? await kFind(d.name + ' ' + g.dong + ' ' + g.nm, 1) : null);
        if (gen !== dealGen) return;
        if (!c) continue;
        const m = dist(sc, c) * 1000;
        if (m > 1500) continue;   // 학교에서 너무 먼 곳은 그리지 않는다
        for (const b of [300, 500, 1000]) if (m <= b) { band[b] += g.deals.length; if (bandW[b]) g.deals.forEach(r => { if (r[4] > 0) bandW[b].push(r[4]); }); }
        // 학교 선택 페이지에서는 건물별 작은 매물 표시는 그리지 않고, 거리별 건수만 센다(큰 유형별 박스만 지도에)
        shown++;
      }
    };
    await Promise.all(Array.from({ length: 6 }, work));
    if (gen !== dealGen) return;
    const md = a => a.length >= 3 ? ' · 월세 중간 ' + [...a].sort((x, y) => x - y)[a.length >> 1] + '만' : '';
    dmsg.innerHTML = shown ? '<b>' + o.name.replace(/</g, '') + '에서 가까운 실거래</b> (최근 12개월, 60㎡ 이하)<br>300m 안 <b>' + band[300] + '건</b> · 500m 안 <b>' + band[500] + '건</b>' + md(bandW[500]) + ' · 1km 안 <b>' + band[1000] + '건</b>' + md(bandW[1000]) + '<br><small>건물별 거래는 학교 페이지 지도에서 볼 수 있어요. 지번 없는 단독·다가구는 세지 못해요.</small>' : '주소를 지도에서 찾지 못했어요.';
    dmsg.classList.remove('hide');
  }
  // 점을 누른 직후에 지도 클릭 이벤트가 따라와 말풍선을 바로 닫아 버리는 것을 막는다
  kakao.maps.event.addListener(map, 'click', () => { if (Date.now() - lastDot < 400) return; bov.setMap(null); if (dealPop) { dealPop.setMap(null); dealPop = null; } });
  if (!byKey.size) hint.textContent = '학교 위치를 아직 불러오지 못했어요. 아래 목록에서 학교를 골라 주세요.';
  document.getElementById('f').addEventListener('input', () => {
    const vis = links.filter(a => a.style.display !== 'none' && byKey.has(a.dataset.k));
    if (vis.length === 1) select(vis[0].dataset.k, true);
    else if (vis.length > 1 && vis.length < 12) { const b = new kakao.maps.LatLngBounds(); vis.forEach(a => b.extend(byKey.get(a.dataset.k).pos)); map.setBounds(b, 50, 50, 50, 50); }
  });
  kakao.maps.event.addListener(map, 'idle', layout); layout();
  matchMedia('(min-width:1024px)').addEventListener('change', () => setTimeout(() => map.relayout(), 80));

  // 내 위치 찾기 (위치는 서버로 보내거나 저장하지 않는다)
  {
    const wrapEl = document.getElementById('umapWrap'), b = document.createElement('button');
    b.type = 'button'; b.id = 'uLoc'; b.textContent = '📍 내 위치'; wrapEl.appendChild(b);
    let me = null;
    b.onclick = () => {
      if (!navigator.geolocation) { hint.textContent = '이 브라우저는 위치 찾기를 지원하지 않아요.'; return; }
      b.disabled = true; b.textContent = '📍 찾는 중…';
      navigator.geolocation.getCurrentPosition(p => {
        b.disabled = false; b.textContent = '📍 내 위치';
        const pos = new kakao.maps.LatLng(p.coords.latitude, p.coords.longitude);
        if (me) me.setMap(null);
        me = new kakao.maps.CustomOverlay({ position: pos, content: '<div class="medot" title="내 위치"></div>', xAnchor: .5, yAnchor: .5, zIndex: 8, map });
        map.setLevel(5); map.panTo(pos);
      }, e => { b.disabled = false; b.textContent = '📍 내 위치'; hint.textContent = e && e.code === 1 ? '위치 권한이 꺼져 있어요. 브라우저 주소창의 위치 설정에서 허용해 주세요.' : '내 위치를 찾지 못했어요.'; }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
    };
  }
  // 설정 초기화: 검색어 지우고 전국 보기로
  {
    const wrapEl = document.getElementById('umapWrap'), r = document.createElement('button');
    r.type = 'button'; r.id = 'uReset'; r.textContent = '↺ 초기화'; wrapEl.appendChild(r);
    r.onclick = () => {
      const f = document.getElementById('f'); if (f && f.value) { f.value = ''; f.dispatchEvent(new Event('input')); }
      document.querySelectorAll('.kpop').forEach(x => x.remove());
      try { localStorage.removeItem('wsg-lw'); } catch {}
      document.documentElement.style.removeProperty('--lw');
      map.setLevel(13); map.setCenter(LL(36.4, 127.8)); setTimeout(() => map.relayout(), 60);
    };
  }
  setTimeout(() => map.relayout(), 100);
})();
