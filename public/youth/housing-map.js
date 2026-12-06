const youthDirectory = fetch('/youth/notices.json').then(r => {
  if (!r.ok) throw Error('공고 자료 오류');
  return r.json();
}).catch(() => []);
const noticeId = n => new URL(n.url).searchParams.get('panId');
const summaryUrl = n => {
  const p = new URLSearchParams({id:noticeId(n), title:n.title, region:n.region, posted:n.posted, end:n.end, url:n.url});
  return '/youth/notice/?' + p;
};
function rememberNotice(n) {
  try { sessionStorage.setItem('notice:' + noticeId(n), JSON.stringify(n)); } catch {}
}
// 카카오 지도 SDK를 한 번만 불러온다(메인 지도와 같은 키·도메인).
const YOUTH_KAKAO_KEY = '6c67906fb926c31e6e09524a74d819c6';
let kakaoMapReady;
function loadKakaoMap() {
  if (window.kakao && kakao.maps && kakao.maps.Map) return Promise.resolve();
  return kakaoMapReady || (kakaoMapReady = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + YOUTH_KAKAO_KEY + '&autoload=false';
    sc.onload = () => kakao.maps.load(res);
    sc.onerror = () => { kakaoMapReady = null; rej(new Error('kakao sdk')); };
    document.head.appendChild(sc);
  }));
}
// opts.full: 부모 높이를 가득 채우는 큰 지도(청년주거 목록). 없으면 320px 단일 지도(공고 요약).
(function(){
  const st = document.createElement('style');
  st.textContent = '.hm{position:relative}.hm-full{height:100%}.hm-box{width:100%;border-radius:12px;background:#f1f0ee}.hm-full .hm-box{height:100%;border-radius:0}.hm select{margin-bottom:10px}.hm-empty{display:grid;place-items:center;height:100%;min-height:80px;padding:24px;text-align:center;color:#62584f;font-size:15px}.hm-cap{background:#fff;border:1px solid #eadbcf;border-radius:12px;padding:10px 14px;display:flex;flex-direction:column;gap:2px;font-size:14px;line-height:1.45;margin-top:8px}.hm-full .hm-cap{position:absolute;left:12px;right:12px;bottom:12px;z-index:5;margin:0;box-shadow:0 6px 20px rgba(0,0,0,.15)}.hm-cap[hidden]{display:none}.hm-cap span{color:#62584f}.hm-label{background:#85401f;color:#fff;font-size:12px;font-weight:700;padding:4px 9px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.25)}';
  document.head.appendChild(st);
})();
let housingCtl = null;
function resetHousingMap() { if (housingCtl) housingCtl.reset(); }
function focusNoticeOnMap(id) {
  if (housingCtl) housingCtl.focus(id);
}
function showHousingMap(host, entries, region, opts) {
  opts = opts || {};
  host.replaceChildren(); housingCtl = null;
  const sites = entries.flatMap(n => (n.sites || []).filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lon)).map(s => ({...s, notice:n, nid:noticeId(n)})));
  host.classList.add('hm'); host.classList.toggle('hm-full', !!opts.full);
  if (!sites.length) {
    const empty = document.createElement('div'); empty.className = 'hm-empty';
    empty.textContent = region + ' · 확인된 공급 단지 좌표가 없습니다. 상세 주소는 공고 원문에서 확인하세요.';
    host.append(empty);
    return;
  }
  const box = document.createElement('div');
  box.className = 'hm-box'; box.setAttribute('role', 'img'); box.setAttribute('aria-label', '공급 단지 위치 지도');
  if (!opts.full) box.style.height = '320px';
  const cap = document.createElement('div'); cap.className = 'hm-cap'; cap.hidden = true;
  const sel = opts.full ? null : document.createElement('select');
  if (sel) {
    sel.setAttribute('aria-label', '지도에 표시할 공급 단지');
    sites.forEach((s, i) => sel.add(new Option((s.name || s.notice.title) + ' · ' + s.address, i)));
    host.append(sel);
  }
  host.append(box, cap);
  let map, markers = [], label, cur = -1;
  const bounds = () => { const b = new kakao.maps.LatLngBounds(); sites.forEach(s => b.extend(new kakao.maps.LatLng(s.lat, s.lon))); return b; };
  function show(i, pan) {
    const s = sites[i]; cur = i;
    cap.hidden = false; cap.replaceChildren();
    const t = document.createElement('b'); t.textContent = s.name || s.notice.title;
    const a = document.createElement('span'); a.textContent = s.address + (s.area ? ' · ' + s.area + '㎡' : '');
    const l = document.createElement('a'); l.textContent = '공고 요약·지도 보기'; l.href = summaryUrl(s.notice); l.onclick = () => rememberNotice(s.notice);
    cap.append(t, a, l);
    if (sel) sel.selectedIndex = i;
    if (!map) return;
    const pos = new kakao.maps.LatLng(s.lat, s.lon);
    markers.forEach((m, k) => m.setZIndex(k === i ? 10 : 1));
    if (label) label.setMap(null);
    const el = document.createElement('div'); el.className = 'hm-label'; el.textContent = s.name || '선택한 단지';
    label = new kakao.maps.CustomOverlay({ position: pos, content: el, yAnchor: 2.4, zIndex: 20 }); label.setMap(map);
    if (pan) map.panTo(pos);
    if (opts.full) document.querySelectorAll('article.hl').forEach(x => x.classList.remove('hl'));
    if (opts.full && pan !== 'quiet') {
      const card = document.querySelector('article[data-nid="' + s.nid + '"]');
      if (card) { card.classList.add('hl'); if (pan === false) card.scrollIntoView({behavior:'smooth', block:'nearest'}); }
    }
  }
  loadKakaoMap().then(() => {
    const first = sites[0];
    map = new kakao.maps.Map(box, { center: new kakao.maps.LatLng(first.lat, first.lon), level: 4 });
    window.WsgZoom && WsgZoom.attach(map, box.closest('.mapPane') || box.parentElement || box);
    map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
    markers = sites.map((s, i) => {
      const m = new kakao.maps.Marker({ position: new kakao.maps.LatLng(s.lat, s.lon), map });
      if (opts.full) kakao.maps.event.addListener(m, 'click', () => show(i, false));
      return m;
    });
    if (opts.full && sites.length > 1) map.setBounds(bounds(), 60, 60, 60, 60);
    show(0, 'quiet');
    if (opts.onMove) {
      const mapped = new Set(sites.map(s => s.nid));
      kakao.maps.event.addListener(map, 'idle', () => {
        const b = map.getBounds();
        opts.onMove(new Set(sites.filter(s => b.contain(new kakao.maps.LatLng(s.lat, s.lon))).map(s => s.nid)), mapped);
      });
    }
    const d = host.closest('details');
    if (d) d.addEventListener('toggle', () => { if (d.open) { map.relayout(); map.setCenter(markers[Math.max(cur, 0)].getPosition()); } });
    window.addEventListener('resize', () => map.relayout());
  }).catch(() => { box.className = 'hm-box hm-empty'; box.textContent = '지도를 불러오지 못했어요. 상세 주소는 공고 원문에서 확인하세요.'; });
  if (sel) sel.onchange = () => show(sel.selectedIndex, true);
  if (!opts.full) cap.hidden = false;
  housingCtl = { reset() { if (map && sites.length > 1) map.setBounds(bounds(), 60, 60, 60, 60); else if (map) { map.setLevel(4); map.setCenter(new kakao.maps.LatLng(sites[0].lat, sites[0].lon)); } }, focus(id) {
    const i = sites.findIndex(s => s.nid === id);
    if (i < 0) return;
    if (map) { map.setLevel(4); show(i, true); }
    else show(i, true);
  } };
}
