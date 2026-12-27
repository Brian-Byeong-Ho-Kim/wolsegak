// 학교 시세 페이지 지도: 첫 화면 지도와 같은 조작(크게 보기·실거래 끄기·내 위치·월세/반전세/전세·집 종류)과
// 같은 방식(지도를 옮기면 보이는 동네의 최근 12개월 실거래를 다시 그림)으로 동작한다.
// 카카오 좌표는 저장·캐시하지 않고 화면에 그릴 때만 실시간으로 조회한다 (카카오 정책).
(async () => {
  const KEY = '6c67906fb926c31e6e09524a74d819c6';
  const wrap = document.getElementById('umapWrap'), hint = document.getElementById('umapHint');
  if (!wrap) return;
  // 첫 화면과 똑같은 지도를 쓴다: 메인 지도(/?appmap=1)를 학교 위치로 열어 이 자리에 넣는다
  {
    const la = parseFloat(wrap.dataset.lat), ln = parseFloat(wrap.dataset.lng), old = document.getElementById('umap');
    if (la && ln && old) {
      const f = document.createElement('iframe');
      f.id = 'umap';
      f.src = '/?appmap=1&lat=' + la + '&lng=' + ln + '&lv=5';
      f.title = (wrap.dataset.name || '학교') + ' 주변 실거래 지도';
      f.setAttribute('allow', 'geolocation');
      f.style.cssText = 'width:100%;border:0;display:block;background:#f1ece6';
      old.replaceWith(f);
      if (hint) { hint.classList.add('emb'); hint.innerHTML = '숫자를 누르면 건물별 거래가, 아무 곳이나 찍으면 그 위치 시세가 보여요. <a href="/map/?lat=' + la + '&lng=' + ln + '&lv=5">💰 예산 지도로 크게 보기 →</a>'; }
      return;
    }
  }
  const { name, addr } = wrap.dataset;
  let lat = parseFloat(wrap.dataset.lat), lng = parseFloat(wrap.dataset.lng);
  wrap.classList.add('sm');
  if (name && lat && lng) window.WsgNearby = Object.assign(window.WsgNearby || {}, { univ: { name, lat, lng } });
  try {
    await new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KEY + '&autoload=false&libraries=services';
      sc.onload = () => kakao.maps.load(res); sc.onerror = rej; document.head.appendChild(sc);
    });
  } catch (e) { hint.textContent = '지도를 불러오지 못했어요.'; return; }
  const LL = (a, b) => new kakao.maps.LatLng(a, b);
  const geocoder = new kakao.maps.services.Geocoder(), places = new kakao.maps.services.Places();
  const kFind = (q, kw) => new Promise(res => { try { const done = (r, st) => res(st === kakao.maps.services.Status.OK && r && r[0] ? { lat: +r[0].y, lng: +r[0].x } : null); kw ? places.keywordSearch(q, done) : geocoder.addressSearch(q, done); } catch (e) { res(null); } });
  if (!isFinite(lat) || !isFinite(lng)) {
    const c = (await kFind((addr || '').replace(/\s*\(.*\)$/, ''))) || (await kFind(name, 1));
    if (!c) { hint.textContent = '학교 위치를 찾지 못했어요.'; return; }
    lat = c.lat; lng = c.lng;
    if (name) window.WsgNearby = Object.assign(window.WsgNearby || {}, { univ: { name, lat, lng } });
  }
  const spos = LL(lat, lng);
  const map = new kakao.maps.Map(document.getElementById('umap'), { center: spos, level: 4 });
  { const ready = () => wrap.classList.add('ready'); kakao.maps.event.addListener(map, 'tilesloaded', ready); setTimeout(ready, 8000); }   // 타일이 그려지면 '불러오는 중' 표시를 걷는다
  window.WsgCctv && WsgCctv.attach(map, wrap);
  window.WsgZoom && WsgZoom.attach(map, wrap);
  window.WsgNearby && WsgNearby.useMap && WsgNearby.useMap(map, wrap);
  map.setMaxLevel(14);
  new kakao.maps.CustomOverlay({ position: spos, content: '<div style="font-size:26px;line-height:1;transform:translateY(-4px)" title="' + name.replace(/"/g, '') + '">🎓</div>', yAnchor: 1, map });

  // 학교에서 500m·1km 거리 원
  for (const [rad, so, fo] of [[500, .7, .07], [1000, .5, .035]]) new kakao.maps.Circle({ center: spos, radius: rad, strokeWeight: 2, strokeColor: '#ff6b3d', strokeOpacity: so, strokeStyle: 'dashed', fillColor: '#ff6b3d', fillOpacity: fo, map });
  for (const [rad, t] of [[500, '500m'], [1000, '1km']]) new kakao.maps.CustomOverlay({ position: LL(lat + rad / 111320, lng), content: '<div class="rlab">' + t + '</div>', xAnchor: .5, yAnchor: .5, zIndex: 3, map });
  // 스카이뷰(위성사진)·로드뷰(거리 사진) 전환 — 카카오맵 기본 기능
  const nB62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const nTok = v => { let n = Math.round(v * 1e7) + 2e9, s = ''; while (n > 0) { s = nB62[n % 62] + s; n = Math.floor(n / 62); } return s || '0'; };
  function naverCenter(lat, lng) { return nTok(lng) + '-' + nTok(lat); }
  const nLand = (p, z) => 'https://fin.land.naver.com/map?center=' + naverCenter(p.getLat(), p.getLng()) + '&zoom=' + Math.max(12, Math.min(z || 17, 18)) + '&tradeTypes=B1-B2&realEstateTypes=A05-A06-A07-C02-A02';
  const dLand = (p, z) => 'https://www.dabangapp.com/map/onetwo?m_lat=' + p.getLat().toFixed(6) + '&m_lng=' + p.getLng().toFixed(6) + '&m_zoom=' + (z || 16);
  window.__zcopy = function (fb) { var sg = ((window.__nvLabel || '').split(' ').slice(1).join(' ') || window.__nvLabel || ''), dg = window.__nvDong || window.__nvDong0 || '', t = dg ? (sg + ' ' + dg).trim() : (fb || sg); try { navigator.clipboard.writeText(t); } catch (e) {} var d = document.createElement('div'); d.textContent = '직방 검색창에 붙여넣기: ' + (t || '지역명'); d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1c1917;color:#fff;padding:9px 14px;border-radius:10px;font:600 13px Pretendard Variable,sans-serif;z-index:99999'; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3500); };
  const zLand = (p, z) => 'https://www.zigbang.com/home/oneroom/map';
  const nLink = (p, z) => '<div class="nlinks">매물보기 : <a class="nlink" title="네이버 부동산: 이 위치 주변으로 열려요" href="' + nLand(p, z) + '" target="_blank" rel="noopener noreferrer">네이버</a>, <a class="nlink" title="다방: 이 위치로 열려요" href="' + dLand(p, z || 18) + '" target="_blank" rel="noopener noreferrer">다방</a></div>';
  function setupMapView(map, wrap, onReset) {
    const bar = document.createElement('div'); bar.className = 'mview';
    bar.innerHTML = '<button type="button" data-v="sky" aria-pressed="false" title="위성 사진으로 보기">🛰 스카이뷰</button><button type="button" data-v="road" aria-pressed="false" title="지도를 누르면 그 자리의 거리 사진을 보여 줘요">🚶 로드뷰</button><button type="button" data-v="reset" title="지도 설정(필터·스카이뷰·로드뷰·창 크기)을 처음 상태로">↺ 초기화</button><span class="mvmsg hide"></span>';
    const panel = document.createElement('div'); panel.className = 'rvpanel hide';
    panel.innerHTML = '<div class="rvgrip" title="위아래로 끌어서 로드뷰 크기 조절"></div><button type="button" class="rvx">✕ 닫기</button><div class="rvbox"></div>';
    wrap.appendChild(bar); wrap.appendChild(panel);
    // 안내 문구(#umapHint)와 겹치지 않게: 버튼 줄은 항상 '지도 아래끝'과 '안내 문구 위'에 맞춘다 (모바일·전체화면 모두)
    const placeBar = () => {
      const m = wrap.querySelector('#umap'), h = wrap.querySelector('#umapHint'); if (!m) return;
            let b = Math.max(0, wrap.clientHeight - (m.offsetTop + m.offsetHeight)) + 26;   // 지도 아래 카카오 로고 줄 위
      if (h && h.offsetParent && getComputedStyle(h).position === 'absolute') b = Math.max(b, wrap.getBoundingClientRect().bottom - h.getBoundingClientRect().top + 8);   // 안내 문구가 지도 위에 떠 있으면 그 위로
      bar.style.bottom = b + 'px';
    };
    placeBar();
    try { const ro = new ResizeObserver(placeBar); ro.observe(wrap); new MutationObserver(placeBar).observe(wrap, { attributes: true, attributeFilter: ['class'] }); const hh = wrap.querySelector('#umapHint'); if (hh) ro.observe(hh); } catch (e) {}
    addEventListener('resize', placeBar);

    // 로드뷰 창 높이 조절 (위쪽 손잡이를 위아래로 끌기)
    const grip = panel.querySelector('.rvgrip'), RK = 'wsg-rvh';
    const setH = r => { r = Math.min(.85, Math.max(.2, r)); panel.style.height = (r * 100) + '%'; return r; };
    try { const v = +localStorage.getItem(RK); if (v) setH(v); } catch {}
    grip.addEventListener('pointerdown', e => { grip.setPointerCapture(e.pointerId); grip.dataset.on = 1; e.preventDefault(); });
    grip.addEventListener('pointermove', e => {
      if (!grip.dataset.on) return; const r = wrap.getBoundingClientRect();
      setH((r.bottom - e.clientY) / r.height); if (rv) rv.relayout();
    });
    const gEnd = () => { if (!grip.dataset.on) return; delete grip.dataset.on; try { localStorage.setItem(RK, parseFloat(panel.style.height) / 100); } catch {} if (rv) rv.relayout(); };
    grip.addEventListener('pointerup', gEnd); grip.addEventListener('pointercancel', gEnd);
  const msg = bar.querySelector('.mvmsg'); let rv = null, rvc = null, mk = null, mkEl = null;
    const say = t => { msg.textContent = t || ''; msg.classList.toggle('hide', !t); };
    const openRv = (ll, face) => {
      if (!rvc) rvc = new kakao.maps.RoadviewClient();
      rvc.getNearestPanoId(ll, 80, id => {
        if (!id) { say('이 근처에는 로드뷰가 없어요. 다른 곳을 눌러 보세요.'); return; }
        say(''); panel.classList.remove('hide');
        if (!rv) rv = new kakao.maps.Roadview(panel.querySelector('.rvbox'));
      if (!mk) {
        mkEl = document.createElement('div'); mkEl.className = 'rvmk'; mkEl.innerHTML = '<i></i><b>🚶</b>';
        mk = new kakao.maps.CustomOverlay({ content: mkEl, xAnchor: .5, yAnchor: .5, zIndex: 50 });
        kakao.maps.event.addListener(rv, 'position_changed', () => { const p = rv.getPosition(); mk.setPosition(p); mk.setMap(map); });
        kakao.maps.event.addListener(rv, 'viewpoint_changed', () => { mkEl.firstChild.style.transform = 'rotate(' + rv.getViewpoint().pan + 'deg)'; });
      }
      mk.setPosition(ll); mk.setMap(map);
        rv.setPanoId(id, ll); setTimeout(() => rv.relayout(), 50);
      if (face) setTimeout(() => {   // 건물(실거래 핀) 쪽을 바라보도록 방향을 맞춘다
        try {
          const pp = rv.getPosition(), dx = (ll.getLng() - pp.getLng()) * Math.cos(pp.getLat() * Math.PI / 180), dy = ll.getLat() - pp.getLat();
          if (Math.abs(dx) + Math.abs(dy) > 1e-7) rv.setViewpoint({ pan: (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360, tilt: 0, zoom: 0 });
        } catch {}
      }, 700);
      });
    };
    bar.addEventListener('click', e => {
      const b = e.target.closest('button[data-v]'); if (!b) return;
    if (b.dataset.v === 'zig') window.__zcopy();
    if (b.dataset.v === 'naver' || b.dataset.v === 'zig' || b.dataset.v === 'dabang') { const z = Math.max(10, Math.min(19, 20 - map.getLevel())); window.open((b.dataset.v === 'naver' ? nLand : b.dataset.v === 'zig' ? zLand : dLand)(map.getCenter(), z), '_blank', 'noopener'); return; }
    if (b.dataset.v === 'reset') {
        bar.querySelectorAll('button[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', 'false'));
        map.setMapTypeId(kakao.maps.MapTypeId.ROADMAP); map.removeOverlayMapTypeId(kakao.maps.MapTypeId.ROADVIEW);
        window.__rvOn = false; say(''); panel.classList.add('hide'); panel.style.height = ''; if (mk) mk.setMap(null);
        try { localStorage.removeItem('wsg-rvh'); localStorage.removeItem('wsg-lw'); } catch {}
        document.documentElement.style.removeProperty('--lw');
        if (onReset) onReset();
        setTimeout(() => map.relayout(), 60); say('설정을 처음 상태로 돌렸어요.'); setTimeout(() => say(''), 2500);
        return;
      }
        const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on);
      if (b.dataset.v === 'sky') map.setMapTypeId(on ? kakao.maps.MapTypeId.HYBRID : kakao.maps.MapTypeId.ROADMAP);
      else {
        window.__rvOn = on;
        if (on) { map.addOverlayMapTypeId(kakao.maps.MapTypeId.ROADVIEW); say('지도의 파란 길을 눌러 보세요.'); }
        else { map.removeOverlayMapTypeId(kakao.maps.MapTypeId.ROADVIEW); say(''); panel.classList.add('hide'); if (mk) mk.setMap(null); }
      }
    });
    window.__rvOpen = ll => openRv(ll, true);
  kakao.maps.event.addListener(map, 'click', e => { if (window.__rvOn) openRv(e.latLng); });
    panel.querySelector('.rvx').onclick = () => { panel.classList.add('hide'); if (mk) mk.setMap(null); };
  }
  // ===== 조작 버튼 (첫 화면 지도와 같은 모양·위치) =====
  const mk = (tag, id, html, attrs) => { const e = document.createElement(tag); if (id) e.id = id; e.innerHTML = html || ''; Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); wrap.appendChild(e); return e; };
  const bFs = mk('button', 'mapFs', '⛶ 크게 보기', { type: 'button', 'aria-label': '지도 전체화면' });
  const bDeals = mk('button', 'mapDeals', '📍 실거래 끄기', { type: 'button', 'aria-pressed': 'true', 'aria-label': '실거래 핀 보기' });
  const bLoc = mk('button', 'mapLoc', '📍 내 위치', { type: 'button', 'aria-label': '내 위치 찾기' });
  const kinds = mk('div', 'dealKinds', '<button type="button" data-k="w" aria-pressed="true" title="보증금 5천만원 이하 월세">월세</button><button type="button" data-k="b" aria-pressed="false" title="보증금 5천만원 초과 월세(반전세)">반전세</button><button type="button" data-k="j" aria-pressed="false" title="월세 없는 전세">전세</button>', { role: 'group', 'aria-label': '거래 종류' });
  const typesEl = mk('div', 'dealTypes', '<button type="button" data-t="0" aria-pressed="true" title="단독·다가구 실거래">단독·다가구</button><button type="button" data-t="1" aria-pressed="true">연립-다세대</button><button type="button" data-t="2" aria-pressed="false">오피스텔</button><button type="button" data-t="3" aria-pressed="false">아파트</button>', { role: 'group', 'aria-label': '집 종류' });
  const msgEl = mk('div', 'dealMsg', '', {}); msgEl.classList.add('hide');
  const dealMsg = t => { msgEl.textContent = t || ''; msgEl.classList.toggle('hide', !t); };

  const dealKinds = new Set(['w']), pinTypes = new Set([0, 1]);
  const kindOf = r => r[4] <= 0 ? 'j' : r[3] > 5000 ? 'b' : 'w';
  let dealOn = true;
  const eok = m => m >= 10000 ? Math.floor(m / 10000) + '억' + (m % 10000 ? ' ' + (m % 10000).toLocaleString() : '') : m.toLocaleString() + '만';
  const dd = v => { v = String(v).padStart(6, '0'); return v.slice(0, 2) + '.' + v.slice(2, 4) + '.' + v.slice(4); };
  const fl = f => f == null ? '-' : f < 0 ? '지하' : f;
  // 건물 연식: 준공연도(국토부 실거래 신고값) 기준으로 올해까지 몇 년 됐는지
  const ageTx = y => { if (!y) return ''; const n = new Date().getFullYear() - y; return ' · ' + (n <= 0 ? '신축' : n + '년 됨') + ' (' + y + '년 준공)'; };
  const TN = ['단독·다가구', '연립-다세대', '오피스텔', '아파트'];
    const escH = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let B = null; try { const b = JSON.parse(localStorage.getItem('wsg:budget') || 'null'); if (b && b.rent > 0) B = b; } catch (e) {}

  // 지도 중심의 시·군·구 찾기 (옮기다 다른 시군구로 넘어가도 이어서 보이도록)
  const SIDO_SHORT = { 서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 충청북도: '충북', 충청남도: '충남', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주', 강원특별자치도: '강원', 전북특별자치도: '전북', 전남광주통합특별시: '전남광주' };
  const SIDO_LONG = Object.fromEntries(Object.entries(SIDO_SHORT).map(([l, sh]) => [sh, l]));
  Object.assign(SIDO_LONG, { 광주: '전남광주통합특별시', 전남: '전남광주통합특별시', 광주광역시: '전남광주통합특별시', 전라남도: '전남광주통합특별시', 강원도: '강원특별자치도', 전라북도: '전북특별자치도', 제주도: '제주특별자치도' });
  const SIDO_ALIAS = { 광주광역시: '전남광주통합특별시', 전라남도: '전남광주통합특별시' };
  let INDEX = null; fetch('/data/index.json').then(r => r.json()).then(j => { INDEX = j; }).catch(() => {});
  const kRegion = (la, ln) => new Promise(res => { try { geocoder.coord2RegionCode(ln, la, (r, st) => { if (st !== kakao.maps.services.Status.OK || !r || !r.length) return res(null); const parts = []; for (const x of r) for (const k of ['region_1depth_name', 'region_2depth_name', 'region_3depth_name']) (x[k] || '').split(/\s+/).filter(Boolean).forEach(t => parts.push(SIDO_LONG[t] || t)); res(parts); }); } catch (e) { res(null); } });
  const matchSgg = parts => {
    if (!INDEX) return null;
    const P = new Set(parts.map(p => SIDO_ALIAS[p] || p)); let best = null, bestN = 0;
    for (const s of INDEX.sgg) { const [sd, ...rest] = s.name.split(' '); if (!P.has(sd)) continue; if (!rest.length) { if (bestN < 1) { best = s.code; bestN = 1; } continue; } if (rest.every(t => P.has(t)) && rest.length + 1 > bestN) { best = s.code; bestN = rest.length + 1; } }
    if (best && bestN > 1) return best;
    for (const [code, dongs] of Object.entries(INDEX.split || {})) if (dongs.some(d => P.has(d) || P.has(d + '동'))) return code;
    return best;
  };
  const pool = async (items, fn, n) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); })); };
  const addrCache = new Map(), sggCache = new Map();
  const loadAddr = code => { if (!addrCache.has(code)) addrCache.set(code, fetch('/data/addr/' + code + '.json').then(r => r.ok ? r.json() : null).catch(() => null)); return addrCache.get(code); };

  // ===== 실거래 핀 =====
  let dealShown = new Map(), dealCode = null, dongPos = null, dealGen = 0, dealPop = null, lastPin = 0, dealT;
  const hideDeals = () => { dealShown.forEach(v => v.ov.setMap(null)); dealShown.clear(); if (dealPop) { dealPop.setMap(null); dealPop = null; } };
  const clearDeals = () => { dealGen++; hideDeals(); dealCode = null; dongPos = null; };
  const refreshDeals = () => { clearTimeout(dealT); dealT = setTimeout(drawDeals, 450); };
  function showDealPop(g, pos) {
    if (dealPop) dealPop.setMap(null);
    const el = document.createElement('div'); el.className = 'kpop';
    const rows = g.deals.map(r => '<div>' + dd(r[7]) + ' · ' + (r[4] <= 0 ? '전세 ' + eok(r[3]) : r[3].toLocaleString() + '/' + r[4] + '만') + ' · ' + Math.round(r[2]) + '㎡ · ' + fl(r[5]) + '층' + ageTx(r[6]) + (r[8] === 2 ? ' · 갱신' : '') + '</div>').join('');
    el.innerHTML = '<span class="x" aria-label="닫기">✕</span><b>' + escH(g.nm || (g.dong + ' ' + g.jb)) + '</b><div style="opacity:.65">' + escH(g.dong + ' ' + g.jb) + ' · ' + TN[g.deals[0][0]] + '</div>' + rows;
    window.__nvDong = g.dong;
    el.querySelector('b').nextElementSibling.insertAdjacentHTML('afterend', nLink(pos));
    window.WsgNearby && WsgNearby.attach && WsgNearby.attach(el, pos);
    el.querySelector('.x').onclick = () => { dealPop.setMap(null); dealPop = null; };
    dealPop = new kakao.maps.CustomOverlay({ position: pos, content: el, yAnchor: 1, clickable: true, zIndex: 60, map }); el.__ov = dealPop;
  }
  async function drawDeals() {
    if (!dealOn) { clearDeals(); dealMsg(''); return; }
    const gen = ++dealGen;
    if (map.getLevel() > 6) { hideDeals(); dealMsg('지도를 동네 단위로 확대하면 실거래가 보여요.'); return; }
    const bounds = map.getBounds(), ctr = map.getCenter(), sw = bounds.getSouthWest(), ne = bounds.getNorthEast();
    const padLat = (ne.getLat() - sw.getLat()) * 0.15, padLng = (ne.getLng() - sw.getLng()) * 0.15;
    const inView = (c, k = 1) => c.lat >= sw.getLat() - padLat * k && c.lat <= ne.getLat() + padLat * k && c.lng >= sw.getLng() - padLng * k && c.lng <= ne.getLng() + padLng * k;
    if (!INDEX) await new Promise(r => setTimeout(r, 600));
    const parts = await kRegion(ctr.getLat(), ctr.getLng());
    if (gen !== dealGen) return;
    const code = (parts && matchSgg(parts)) || wrap.dataset.s || null;
    window.__nvDong = ''; window.__nvDong0 = ((parts || []).filter(t => /[동가읍면리]$/.test(t)).pop()) || '';
    window.__nvCode = code; window.__nvLabel = (((INDEX && INDEX.sgg) || []).find(x => x.code === code) || {}).name || '';
    if (!code) { hideDeals(); dealMsg('이 위치의 시·군·구를 찾지 못했어요.'); return; }
    const d = await loadAddr(code);
    if (gen !== dealGen) return;
    if (!d) { hideDeals(); dealMsg('이 지역은 주소가 있는 실거래 데이터가 아직 없어요.'); return; }
    if (dealCode !== code) { hideDeals(); dongPos = null; dealCode = code; }
    if (!dongPos) {
      dealMsg('동네 위치 찾는 중…');
      const idx = [...new Set(d.rows.map(r => r[1]))], got = [];
      await pool(idx, async i => { const c = await kFind(d.name + ' ' + d.dongs[i]); if (c) got.push([i, c]); }, 8);
      if (gen !== dealGen) return;
      dongPos = new Map(got);
    }
    const dk = new Map([...dongPos].map(([i, c]) => [i, Math.hypot((c.lng - ctr.getLng()) * Math.cos(ctr.getLat() * Math.PI / 180), c.lat - ctr.getLat())]));
    const okDong = new Set([...dongPos].filter(([, c]) => inView(c, 2)).map(([i]) => i));
    [...dk].sort((x, y) => x[1] - y[1]).slice(0, 3).forEach(([i]) => okDong.add(i));   // 많이 확대해도 가까운 동 3곳은 포함
    const groups = new Map(); let total = 0;
    for (const r of d.rows) {
      if (!okDong.has(r[1]) || !r[9] || !pinTypes.has(r[0]) || r[2] > 60 || !dealKinds.has(kindOf(r))) continue;
      total++;
      const key = r[1] + '|' + r[9]; let g = groups.get(key);
      if (!g) groups.set(key, g = { key, dong: d.dongs[r[1]], jb: r[9], nm: r[10] >= 0 ? d.names[r[10]] : '', sgg: d.name, dk: dk.get(r[1]) || 0, deals: [] });
      g.deals.push(r);
    }
    const cap = map.getLevel() <= 2 ? 500 : map.getLevel() <= 3 ? 350 : 150;
    const list = [...groups.values()].sort((a, b) => a.dk - b.dk || b.deals[0][7] - a.deals[0][7]).slice(0, cap);
    const want = new Set(list.map(g => g.key));
    for (const [k, v] of [...dealShown]) if (!want.has(k) || !inView(v.pos, 1)) { v.ov.setMap(null); dealShown.delete(k); }
    const style = (el, d0) => { const jn = d0[4] <= 0, ok = B ? (jn ? d0[3] <= B.dep : (d0[3] <= B.dep && d0[4] <= B.rent)) : null; el.className = 'kdeal' + (jn ? ' jn' : d0[3] > 5000 ? ' bj' : '') + (ok === true ? ' ok' : ok === false ? ' no' : ''); };
    for (const [k, v] of [...dealShown]) if (v.dg) { v.ov.setMap(null); dealShown.delete(k); }
    const dgs = new Map();
    const sg = await (sggCache.get(code) || sggCache.set(code, fetch('/data/sgg/' + code + '.json').then(r => r.ok ? r.json() : null).catch(() => null)).get(code)); if (gen !== dealGen) return;
    const nmIdx = new Map(d.dongs.map((n, i) => [n, i]));
    for (const r0 of (sg ? sg.rows : [])) {
      if (r0[0] !== 0) continue;
      const di = nmIdx.get(sg.dongs[r0[1]]); if (di === undefined || !okDong.has(di)) continue;
      const r = r0.slice(); r[1] = di;
      if (r[2] > 60 || !pinTypes.has(r[0]) || !dealKinds.has(kindOf(r))) continue;
      let g = dgs.get(di); if (!g) dgs.set(di, g = { dong: d.dongs[di], rows: [] });
      g.rows.push(r);
    }
    let dgCount = 0;
    // 지번이 없는 단독·다가구는 동네별로 묶어 표시한다.
    const kdWrap = e => { const w = document.createElement('div'); w.style.cssText = 'padding-top:40px;pointer-events:none;'; w.appendChild(e); return w; };
    const medOf = a => { const x = a.slice().sort((p, q) => p - q); return x[x.length >> 1]; };
    for (const [i, g] of dgs) {
      const c = dongPos.get(i); if (!c || !inView(c, 1)) continue;
      const pos = LL(c.lat, c.lng);
      const rs = g.rows;
      const rr = rs.filter(r => r[4] > 0);
      const el = document.createElement('div'); el.className = 'kdong t0';
      el.innerHTML = '<b>' + TN[0] + '</b> ' + rs.length + '건<div>' + (rr.length ? '월세 ' + medOf(rr.map(r => r[4])) + '만' : '전세 ' + eok(medOf(rs.map(r => r[3])))) + '</div><small>동네 중간값</small>';
      el.onclick = ev => {
        ev.stopPropagation(); lastPin = Date.now();
        if (dealPop) dealPop.setMap(null);
        const all = rs.slice().sort((p, q) => q[7] - p[7]).slice(0, 30);
        const pe = document.createElement('div'); pe.className = 'kpop';
        pe.innerHTML = '<span class="x" aria-label="닫기">✕</span><b>' + escH(g.dong) + ' ' + TN[0] + ' ' + rs.length + '건</b><div style="opacity:.65">단독·다가구 · 지번이 없어 건물은 구분되지 않고, 동네 단위로 묶어 보여 드려요</div>' + all.map(r => '<div>' + dd(r[7]) + ' · ' + (r[4] <= 0 ? '전세 ' + eok(r[3]) : r[3].toLocaleString() + '/' + r[4] + '만') + ' · ' + Math.round(r[2]) + '㎡ · ' + fl(r[5]) + '층' + ageTx(r[6]) + (r[8] === 2 ? ' · 갱신' : '') + '</div>').join('') + (rs.length > 30 ? '<div style="opacity:.6">… 외 ' + (rs.length - 30) + '건</div>' : '');
        window.__nvDong = g.dong;
        pe.querySelector('b').nextElementSibling.insertAdjacentHTML('afterend', nLink(pos, 16));
        window.WsgNearby && WsgNearby.attach && WsgNearby.attach(pe, pos);
        pe.querySelector('.x').onclick = () => { dealPop.setMap(null); dealPop = null; };
        dealPop = new kakao.maps.CustomOverlay({ position: pos, content: pe, yAnchor: 1, clickable: true, zIndex: 60, map }); pe.__ov = dealPop;
      };
      dealShown.set('dg|' + i, { ov: new kakao.maps.CustomOverlay({ position: pos, content: kdWrap(el), xAnchor: .5, yAnchor: 0, clickable: true, zIndex: 15, map }), el, dg: 1, pos: c });
      dgCount++;
    }
    for (const v of dealShown.values()) if (!v.dg) style(v.el, v.g.deals[0]);
    const todo = list.filter(g => !dealShown.has(g.key));
    if (!list.length && !dgCount) { dealMsg('이 화면에는 ' + [...dealKinds].map(k => ({ w: '월세', b: '반전세', j: '전세' })[k]).join('·') + ' 최근 실거래(주소 있는 것)가 없어요. 지도를 옮기거나 다른 종류를 눌러 보세요. 단독·다가구 실거래는 동네 단위로 표시돼요.'); window.WsgPin && WsgPin.done(); return; }
    dealMsg(todo.length ? '실거래 불러오는 중…' : '');
    await pool(todo, async g => {
      if (gen !== dealGen) return;
      const c = (await kFind(g.sgg + ' ' + g.dong + ' ' + g.jb)) || (g.nm ? await kFind(g.sgg + ' ' + g.dong + ' ' + g.nm, 1) : null);
      if (gen !== dealGen || !c || !inView(c, 1)) return;
      const d0 = g.deals[0], jn = d0[4] <= 0, el = document.createElement('div'), pos = LL(c.lat, c.lng);
      style(el, d0);
      el.innerHTML = (jn ? '전세 ' + eok(d0[3]) : d0[3] > 5000 ? '반 ' + eok(d0[3]) + '/' + d0[4] : d0[4] + '만') + (g.deals.length > 1 ? ' <small>외 ' + (g.deals.length - 1) + '</small>' : '');
      el.onclick = ev => { ev.stopPropagation(); lastPin = Date.now(); if (window.__rvOn && window.__rvOpen) { window.__rvOpen(pos); return; } showDealPop(g, pos); };
      dealShown.set(g.key, { ov: new kakao.maps.CustomOverlay({ position: pos, content: el, yAnchor: 1, clickable: true, map }), el, g, pos: c });
    }, 6);
    if (gen !== dealGen) return;
    const kn = [...dealKinds].map(k => ({ w: '월세', b: '반전세', j: '전세' })[k]).join('·');
    dealMsg(dealShown.size ? '이 화면 ' + kn + ' 실거래(최근 12개월, 전용 60㎡ 이하) ' + total.toLocaleString() + '건 · 지도에 ' + dealShown.size + '곳 표시. 지도를 옮기면 새로 보여 드려요.' : '주소를 지도에서 찾지 못했어요.');
    window.WsgPin && WsgPin.done();
  }
  kakao.maps.event.addListener(map, 'idle', refreshDeals);
  setupMapView(map, wrap, () => {
    dealKinds.clear(); dealKinds.add('w'); pinTypes.clear(); pinTypes.add(0); pinTypes.add(1);
    kinds.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', dealKinds.has(b.dataset.k)));
    typesEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', pinTypes.has(+b.dataset.t)));
    if (dealPop) { dealPop.setMap(null); dealPop = null; }
    if (!dealOn) bDeals.onclick(); else drawDeals();
  });
  kakao.maps.event.addListener(map, 'click', e => {
    if (Date.now() - lastPin < 400 || window.__rvOn) return;
    // 말풍선이 열려 있으면 닫기만, 아니면 찍은 곳의 주소와 가까운 실거래를 보여 준다
    if (dealPop || (window.WsgPin && WsgPin.isOpen())) { if (dealPop) { dealPop.setMap(null); dealPop = null; } window.WsgPin && WsgPin.close(); return; }
    window.WsgPin && WsgPin.at(e.latLng.getLat(), e.latLng.getLng());
  });
  window.WsgPin && WsgPin.attach({ map, geocoder, deals: () => dealShown, showDealPop, refresh: refreshDeals });
  // 거래 종류는 하나만 고르는 방식(누른 것만 켜짐). 누르는 즉시 선택 표시와 안내 문구를 바꿔서 적용됐는지 바로 알 수 있게 한다.
  const KN = { w: '월세', b: '반전세', j: '전세' };
  kinds.addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b) return; const k = b.dataset.k;
    dealKinds.clear(); dealKinds.add(k);
    kinds.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === k));
    if (dealPop) { dealPop.setMap(null); dealPop = null; }
    dealMsg(KN[k] + ' 실거래로 바꾸는 중…'); drawDeals();
  });
  typesEl.addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b) return; const t = +b.dataset.t; if (pinTypes.has(t)) { if (pinTypes.size === 1) return; pinTypes.delete(t); } else pinTypes.add(t); b.setAttribute('aria-pressed', pinTypes.has(t)); drawDeals(); });
  bDeals.onclick = () => {
    dealOn = !dealOn; kinds.classList.toggle('hide', !dealOn); typesEl.classList.toggle('hide', !dealOn);
    bDeals.setAttribute('aria-pressed', dealOn); bDeals.textContent = dealOn ? '📍 실거래 끄기' : '📍 실거래 보기';
    drawDeals();
  };
  // 크게 보기
  bFs.onclick = () => {
    const on = !wrap.classList.contains('fs');
    wrap.classList.toggle('fs', on); document.body.classList.toggle('mapfs', on);
    bFs.textContent = on ? '✕ 닫기' : '⛶ 크게 보기'; bFs.setAttribute('aria-label', on ? '전체화면 닫기' : '지도 전체화면');
    setTimeout(() => { map.relayout(); map.setCenter(map.getCenter()); }, 60);
  };
  // 내 위치 (위치는 서버로 보내거나 저장하지 않는다)
  let me = null;
  bLoc.onclick = () => {
    if (!navigator.geolocation) { hint.textContent = '이 브라우저는 위치 찾기를 지원하지 않아요.'; return; }
    bLoc.disabled = true; bLoc.textContent = '📍 찾는 중…';
    navigator.geolocation.getCurrentPosition(p => {
      bLoc.disabled = false; bLoc.textContent = '📍 내 위치';
      const pos = LL(p.coords.latitude, p.coords.longitude);
      if (me) me.setMap(null);
      me = new kakao.maps.CustomOverlay({ position: pos, content: '<div class="medot" title="내 위치"></div>', xAnchor: .5, yAnchor: .5, zIndex: 8, map });
      map.setLevel(4); map.setCenter(pos);
    }, e => { bLoc.disabled = false; bLoc.textContent = '📍 내 위치'; hint.textContent = e && e.code === 1 ? '위치 권한이 꺼져 있어요. 브라우저 주소창의 위치 설정에서 허용해 주세요.' : '내 위치를 찾지 못했어요. 잠시 뒤 다시 눌러 보세요.'; }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  };
  setTimeout(() => map.relayout(), 100);
  matchMedia('(min-width:1024px)').addEventListener('change', () => setTimeout(() => { map.relayout(); map.setCenter(spos); }, 80));
  drawDeals();
})();
