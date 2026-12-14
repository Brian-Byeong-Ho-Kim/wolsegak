// 월세각 — 역 주변 시세 (/station/, /station/{역}/ 공용)
// 원칙
// - 카카오 결과(좌표·장소)는 저장하지 않는다. 화면을 볼 때만 조회한다.
// - 저장이 허용된 공공 좌표 파일(예: 주소정보 위치정보요약DB)로 만든 /data/geo/{시군구}.json 이 있으면 그 좌표를 먼저 쓴다.
// - 집계가 끝나기 전에는 '확정' 숫자처럼 보이지 않게 한다: 잠정 표시, 0건·차이 문장 숨김.
(function () {
'use strict';
var KEY = '6c67906fb926c31e6e09524a74d819c6';
var $ = function (s) { return document.querySelector(s); };
var R = [300, 650, 1000];
var RN = ['300m 안', '300~650m', '650m~1km'], RW = ['약 5분', '약 5~10분', '약 10~15분'];
var RC = ['#e11d48', '#f59e0b', '#2563eb'];
var RATE = 0.06;                 // 보증금 환산 전환율(연) — 메인 판정과 같은 기본값
var BASE_DEP = 1000;             // 환산 기준 보증금(만원)
var FIRST = 120;                 // 먼저 위치를 찾을 지번 수(빠른 첫 화면)
var KT = ['단독·다가구', '연립·다세대', '오피스텔', '아파트'];
var VIEW = {
  one:  { name: '원룸형 월세', col: '원룸형 월세 중앙값', f: function (r) { return r[0] !== 3 && r[2] <= 23 && r[4] > 0 && r[3] <= 2000 && r[8] !== 2; }, unit: 'rent', m: 'wolse', ar: '0-23', basis: '원룸형 = 아파트를 뺀 전용 23㎡(7평) 이하, 보증금 2천만원 이하 월세' },
  two:  { name: '투룸형 월세', col: '투룸형 월세 중앙값', f: function (r) { return r[0] !== 3 && r[2] > 23 && r[2] <= 60 && r[4] > 0 && r[3] <= 5000 && r[8] !== 2; }, unit: 'rent', m: 'wolse', ar: '23-36,36-60', basis: '투룸형 = 아파트를 뺀 전용 23~60㎡, 보증금 5천만원 이하 월세' },
  jeon: { name: '소형 전세', col: '소형 전세 중앙값', f: function (r) { return r[0] !== 3 && r[2] <= 40 && r[4] === 0 && r[8] !== 2; }, unit: 'dep', m: 'jeonse', ar: '0-23,23-36,36-60', basis: '소형 전세 = 아파트를 뺀 전용 40㎡ 이하 전세' }
};
var TYPES = { all: { name: '빌라·오피스텔', f: function () { return true; } }, villa: { name: '연립·다세대', f: function (r) { return r[0] === 1; } }, off: { name: '오피스텔', f: function (r) { return r[0] === 2; } } };
var view = 'one', ttype = 'all', st = null, gen = 0, loading = false, period = '';
var map = null, places, geocoder, overlays = [], circles = [], pop = null, stMk = null;
var B = [], DONG = [], NEAR = [], AGG = null;   // AGG: 미리 집계한 거리 구간 통계(좌표 없음)
var STATIONS = null;
function geoIdx() { return getJSON('/data/geo/index.json').then(function (d) { return d && d.codes || null; }); }
function aggFor(slug) { if (!slug) return Promise.resolve(null); return getJSON('/data/sagg/index.json').then(function (ix) { return ix && ix.slugs && ix.slugs.indexOf(slug) >= 0 ? getJSON('/data/sagg/' + encodeURIComponent(slug) + '.json') : null; }); }
function prefetch(c) { if (!c) return; getJSON('/data/sgg/' + c + '.json'); getJSON('/data/addr/' + c + '.json'); geoIdx(); }

// ── 작은 도구
function med(a) { if (!a.length) return null; var x = a.slice().sort(function (p, q) { return p - q; }), i = (x.length - 1) / 2; return (x[Math.floor(i)] + x[Math.ceil(i)]) / 2; }
function eok(m) { m = Math.round(m); return m >= 10000 ? (Math.floor(m / 10000) + '억' + (m % 10000 ? ' ' + (m % 10000).toLocaleString() + '만' : '')) : m.toLocaleString() + '만'; }
function fmtV(v) { return VIEW[view].unit === 'dep' ? eok(v) + '원' : Math.round(v) + '만원'; }
function adj(r) { return r[4] + (r[3] - BASE_DEP) * RATE / 12; }     // 보증금 1,000만원으로 맞춘 월세
function dist(a, b) { var t = Math.PI / 180, dLa = (b.lat - a.lat) * t, dLo = (b.lng - a.lng) * t; var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLo / 2) * Math.sin(dLo / 2); return 2 * 6371000 * Math.asin(Math.sqrt(h)); }
function ringOf(d) { return d <= R[0] ? 0 : d <= R[1] ? 1 : d <= R[2] ? 2 : -1; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function msg(t) { $('#msg').textContent = t; }
function prog(t) { var p = $('#prog'); if (t) { p.textContent = t; p.classList.remove('hide'); } else p.classList.add('hide'); }
async function pool(items, fn, n) { var i = 0; async function w() { while (i < items.length) { var k = i++; await fn(items[k], k); } } await Promise.all(Array.from({ length: Math.min(n, items.length) }, w)); }
var cache = {};
function getJSON(u) { if (!cache[u]) cache[u] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return cache[u]; }
function loadKakao() {
  return new Promise(function (res, rej) {
    if (window.kakao && kakao.maps && kakao.maps.Map) return res();
    var sc = document.createElement('script');
    sc.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KEY + '&autoload=false&libraries=services';
    sc.onload = function () { kakao.maps.load(res); }; sc.onerror = rej; document.head.appendChild(sc);
  });
}
function region(lat, lng) { return new Promise(function (res) { geocoder.coord2RegionCode(lng, lat, function (r, s) { res(s === kakao.maps.services.Status.OK ? (r.find(function (x) { return x.region_type === 'B'; }) || null) : null); }); }); }
function addr(q) { return new Promise(function (res) { geocoder.addressSearch(q, function (r, s) { res(s === kakao.maps.services.Status.OK && r[0] ? { lat: +r[0].y, lng: +r[0].x } : null); }); }); }
function kw(q, opt) { return new Promise(function (res) { places.keywordSearch(q, function (r, s) { res(s === kakao.maps.services.Status.OK ? r : []); }, opt || {}); }); }

// ── 자동완성: 역 목록(OpenStreetMap 기반 stations.json)에서 부분 일치·초성 검색
var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
function cho(s) { var o = ''; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i) - 0xAC00; o += (c >= 0 && c < 11172) ? CHO[Math.floor(c / 588)] : s[i]; } return o; }
function isCho(q) { return /^[ㄱ-ㅎ]+$/.test(q); }
function loadStations() { return getJSON('/data/stations.json').then(function (d) { if (d && d.list) { STATIONS = d.list; STATIONS.forEach(function (s) { s.base = s.n.replace(/역$/, ''); s.c = cho(s.base); }); } return STATIONS; }); }
function suggest(q) {
  q = (q || '').replace(/\s+/g, '').replace(/역$/, '');
  if (!q || !STATIONS) return [];
  var ch = isCho(q), out = [];
  STATIONS.forEach(function (s) {
    var sc = -1;
    if (ch) { if (s.c.indexOf(q) === 0) sc = 2; else if (s.c.indexOf(q) > 0) sc = 1; }
    else if (s.base === q) sc = 4; else if (s.base.indexOf(q) === 0) sc = 3; else if (s.base.indexOf(q) > 0) sc = 2; else if (cho(q) === q.replace(/[^ㄱ-ㅎ]/g, '') && s.c.indexOf(q) >= 0) sc = 1;
    if (sc >= 0) out.push({ s: s, sc: sc + Math.min(s.lines.length, 3) * .25 + (/^(서울|경기|인천)/.test(s.region) ? .4 : 0) });   // 노선 많고 수도권인 역을 먼저
  });
  out.sort(function (a, b) { return b.sc - a.sc || a.s.base.length - b.s.base.length; });
  return out.slice(0, 8).map(function (x) { return x.s; });
}
var acIdx = -1, acList = [];
function showAC(list) {
  var box = $('#ac'); acList = list; acIdx = -1;
  if (!list.length) { box.classList.add('hide'); $('#q').setAttribute('aria-expanded', 'false'); return; }
  box.innerHTML = list.map(function (s, i) { return '<li role="option" id="ac' + i + '" data-i="' + i + '"><b>' + esc(s.n) + '</b><small>' + esc(s.region) + (s.lines.length ? ' · ' + esc(s.lines.slice(0, 4).join(', ')) : '') + '</small></li>'; }).join('');
  box.classList.remove('hide'); $('#q').setAttribute('aria-expanded', 'true');
}
function acMove(d) { if (!acList.length) return; acIdx = (acIdx + d + acList.length) % acList.length; [].forEach.call($('#ac').children, function (li, i) { li.classList.toggle('on', i === acIdx); }); $('#q').setAttribute('aria-activedescendant', 'ac' + acIdx); }
function fromList(s) { return { name: s.n, slug: s.slug, pos: { lat: s.lat, lng: s.lng }, lines: s.lines || [], addr: s.region, sgg: s.sgg }; }

// ── 역 찾기 (목록에 없으면 카카오 장소 검색: 화면용 조회만)
async function search(q) {
  q = (q || '').trim(); if (!q) return;
  if (!/역$/.test(q)) q += '역';
  $('#q').value = q; showAC([]); $('#picks').classList.add('hide');
  await loadStations();
  if (STATIONS) {
    var base = q.replace(/역$/, '');
    var ex = STATIONS.filter(function (s) { return s.base === base; });
    if (ex.length === 1) return pick(fromList(ex[0]));
    if (ex.length > 1) return choose(ex.map(fromList));
    var sg = suggest(base); if (sg.length === 1) return pick(fromList(sg[0]));
  }
  msg('역을 찾는 중…');
  try { await loadKakao(); } catch (e) { msg('지도를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.'); return; }
  initK();
  var r = await kw(q, { category_group_code: 'SW8', size: 15 });
  var groups = [];
  r.forEach(function (p) {
    var nm = p.place_name.split(' ')[0], line = p.place_name.slice(nm.length).trim(), pos = { lat: +p.y, lng: +p.x };
    var g = groups.find(function (x) { return x.name === nm && dist(x.pos, pos) < 600; });
    if (g) { if (line && g.lines.indexOf(line) < 0) g.lines.push(line); }
    else groups.push({ name: nm, lines: line ? [line] : [], pos: pos, addr: (p.road_address_name || p.address_name || '').split(' ').slice(0, 2).join(' ') });
  });
  if (!groups.length) { msg('「' + q + '」을(를) 찾지 못했어요. 역 이름을 다시 확인해 주세요.'); return; }
  var exact = groups.filter(function (g) { return g.name === q; });
  if (exact.length === 1) return pick(exact[0]);
  var list = exact.length ? exact : groups;
  if (list.length === 1) return pick(list[0]);
  choose(list);
}
function choose(list) {
  var box = $('#picks'); box.innerHTML = '';
  list.slice(0, 8).forEach(function (g) {
    var b = document.createElement('button'); b.type = 'button';
    b.innerHTML = '<b></b><small></small>'; b.querySelector('b').textContent = g.name; b.querySelector('small').textContent = g.addr + (g.lines.length ? ' · ' + g.lines.join(', ') : '');
    b.onclick = function () { pick(g); }; box.appendChild(b);
  });
  box.classList.remove('hide'); msg('어느 역인지 골라 주세요.');
}
function initK() { places = places || new kakao.maps.services.Places(); geocoder = geocoder || new kakao.maps.services.Geocoder(); }

// ── 역을 골랐을 때
async function pick(g) {
  // 검색 페이지에서 고른 역은 그 역 페이지로 바로 이동 (결과가 첫 화면에 오도록)
  if (!window.__ST && g.slug) { location.href = '/station/' + encodeURIComponent(g.slug) + '/'; return; }
  var my = ++gen; st = g; B = []; DONG = []; NEAR = []; loading = true; AGG = null;
  aggFor(g.slug).then(function (x) { if (my === gen && x) { AGG = x; period = x.period || period; render(); } });
  $('#picks').classList.add('hide'); showAC([]);
  $('#res').classList.remove('hide'); $('#dongCard').classList.add('hide'); $('#acts').classList.add('hide');
  $('#stName').textContent = g.name; $('#stLines').textContent = [g.addr].concat(g.lines.length ? [g.lines.join(' · ')] : []).join(' · ');
  $('#q').value = g.name;
  if (!window.__ST) {
    var u = g.slug ? '/station/' + encodeURIComponent(g.slug) + '/' : '/station/?q=' + encodeURIComponent(g.name);
    try { history.replaceState(null, '', u); } catch (e) {}
    document.title = g.name + ' 주변 원룸 월세 시세 | 월세각';
  }
  msg(g.name + ' 주변 실거래를 모으는 중이에요.');
  render();
  prefetch(g.sgg);   // 역이 속한 시군구 자료는 지도·동네 확인과 동시에 미리 받는다
  try { await loadKakao(); } catch (e) { msg('지도를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.'); loading = false; render(); return; }
  initK(); drawMap(g);
  prog('주변 동네 확인 중…');
  // 1) 1km 안을 220m 간격으로 찍어 걸친 법정동 확인
  var pts = [], step = 220, dLat = step / 111320, dLng = step / (111320 * Math.cos(g.pos.lat * Math.PI / 180));
  for (var i = -5; i <= 5; i++) for (var j = -5; j <= 5; j++) { var p = { lat: g.pos.lat + i * dLat, lng: g.pos.lng + j * dLng }, d = dist(g.pos, p); if (d <= R[2] + 60) pts.push({ p: p, d: d }); }
  var dm = {};
  await pool(pts, async function (x) {
    var rg = await region(x.p.lat, x.p.lng); if (!rg || my !== gen) return;
    var k = rg.code.slice(0, 5) + '|' + rg.region_3depth_name + (rg.region_4depth_name ? ' ' + rg.region_4depth_name : '');
    var o = dm[k] || (dm[k] = { sgg: rg.code.slice(0, 5), name: rg.region_3depth_name, name4: rg.region_4depth_name || '', minD: 1e9 });
    o.minD = Math.min(o.minD, x.d);
  }, 12);
  if (my !== gen) return;
  var dongs = Object.keys(dm).map(function (k) { return dm[k]; }).sort(function (a, b) { return a.minD - b.minD; });
  var codes = Array.from(new Set(dongs.map(function (d) { return d.sgg; })));
  prog('실거래 불러오는 중…');
  var sg = {}, ad = {}, geo = {};
  await Promise.all(codes.map(async function (c) { var x = await Promise.all([getJSON('/data/sgg/' + c + '.json'), getJSON('/data/addr/' + c + '.json'), geoIdx().then(function (gi) { return gi && gi.indexOf(c) >= 0 ? getJSON('/data/geo/' + c + '.json') : null; })]); sg[c] = x[0]; ad[c] = x[1]; geo[c] = x[2]; }));
  if (my !== gen) return;
  var any = codes.map(function (c) { return sg[c]; }).filter(Boolean)[0];
  period = any && any.from && any.to ? any.from.slice(0, 4) + '.' + any.from.slice(4, 6) + '~' + any.to.slice(0, 4) + '.' + any.to.slice(4, 6) : '최근 12개월';
  var findIdx = function (arr, d) { if (!arr) return -1; var a = arr.indexOf(d.name); if (a < 0 && d.name4) a = arr.indexOf(d.name + ' ' + d.name4); if (a < 0 && d.name4) a = arr.indexOf(d.name4); return a; };
  dongs.forEach(function (d) {
    var s = sg[d.sgg], i = findIdx(s && s.dongs, d);
    d.rows = i < 0 ? [] : s.rows.filter(function (r) { return r[1] === i; });
    d.label = d.name4 ? d.name + ' ' + d.name4 : d.name;
    d.sggName = s ? s.name.split(' ').slice(-1)[0] : '';
  });
  DONG = dongs.filter(function (d) { return d.rows.length; });
  NEAR = DONG.filter(function (d) { return d.minD <= R[1]; });
  if (!NEAR.length) NEAR = DONG.slice(0, 1);
  $('#dongCard').classList.remove('hide'); $('#acts').classList.remove('hide'); renderDongs(); renderJudge();
  // 2) 위치를 찾을 땅(지번 본번 단위). 연립·다세대·오피스텔, 전용 60㎡ 이하.
  var lots = [], seen = {}, recent = 0;
  codes.forEach(function (c) { var a = ad[c]; if (a && a.months && a.months.length) recent = Math.max(recent, +(a.months[Math.max(0, a.months.length - 3)] + '01').slice(2)); });
  dongs.forEach(function (d) {
    var a = ad[d.sgg], i = findIdx(a && a.dongs, d); if (i < 0) return;
    var gl = geo[d.sgg] && geo[d.sgg].lots;
    a.rows.forEach(function (r) {
      if (r[1] !== i || r[0] === 3 || r[2] > 60 || !r[9]) return;
      var lot = String(r[9]).split('-')[0], k = d.sgg + '|' + i + '|' + lot;
      if (!seen[k]) {
        var c = gl && gl[a.dongs[i] + '|' + r[9]];   // 공공 좌표 캐시(동 이름|지번)
        seen[k] = { q: a.name + ' ' + d.label + ' ' + r[9], q2: a.name + ' ' + d.label + ' ' + lot, lot: lot, rows: [], sgg: d.sgg, dongLabel: d.label, order: d.minD, recent: 0, pre: c ? { lat: c[0], lng: c[1] } : null };
        lots.push(seen[k]);
      }
      seen[k].rows.push(r); if (r[7] >= recent) seen[k].recent++;
    });
  });
  // 공공 좌표 캐시가 있는 땅은 바로 반영
  lots.forEach(function (b) { if (b.pre) place(b, b.pre, g); });
  var todo = lots.filter(function (b) { return !b.pre; });
  // 가까운 동네 → 최근 3개월 거래 많은 땅 → 전체 거래 많은 땅 순서
  todo.sort(function (a, b) { return Math.round(a.order / 250) - Math.round(b.order / 250) || b.recent - a.recent || b.rows.length - a.rows.length; });
  if (todo.length > 900) todo = todo.slice(0, 900);
  var total = lots.length - todo.length + todo.length, done = lots.length - todo.length;
  var first = todo.slice(0, FIRST), rest = todo.slice(FIRST);
  var step1 = function (b) { return lookup(b, g, my).then(function () { done++; }); };
  prog('건물 위치 찾는 중 ' + done + '/' + total);
  await pool(first, step1, 20);
  if (my !== gen) return;
  render(); prog(AGG ? '지도 점 불러오는 중 ' + done + '/' + total : '집계 중 ' + done + '/' + total + ' · 숫자가 바뀔 수 있어요');
  var last = done;
  await pool(rest, function (b) { return step1(b).then(function () { if (my === gen && done - last >= 60) { last = done; prog(AGG ? '지도 점 불러오는 중 ' + done + '/' + total : '집계 중 ' + done + '/' + total + ' · 숫자가 바뀔 수 있어요'); render(); } }); }, 10);
  if (my !== gen) return;
  loading = false; prog(''); render();
  msg(g.name + ' 주변 집계를 마쳤어요. 위 버튼으로 집 크기·종류를 바꿔 볼 수 있어요.');
}
async function lookup(b, g, my) {
  if (my !== gen) return;
  var c = await addr(b.q);
  if (!c && b.q2 !== b.q) c = await addr(b.q2);
  if (c && my === gen) place(b, c, g);
}
function place(b, c, g) { var d = dist(g.pos, c), rg = ringOf(d); if (rg < 0) return; b.lat = c.lat; b.lng = c.lng; b.dist = d; b.ring = rg; B.push(b); if (map) addDot(b); }

// ── 화면
function rowsIn(i) { var V = VIEW[view], T = TYPES[ttype], out = []; B.forEach(function (b) { if (b.ring === i) b.rows.forEach(function (r) { if (V.f(r) && T.f(r)) out.push(r); }); }); return out; }
function render() {
  if (!st) return;
  var V = VIEW[view], rent = V.unit === 'rent';
  if (AGG) return renderAgg();
  var rs = [0, 1, 2].map(rowsIn);
  $('#rings').innerHTML = rs.map(function (a, i) {
    var main, sub = '', cnt;
    if (!B.length && loading) { main = '집계 중'; cnt = ''; }
    else if (a.length >= 5) {
      main = fmtV(med(a.map(rent ? function (r) { return r[4]; } : function (r) { return r[3]; })));
      if (rent) sub = '<span class="adj">보증금 1,000만원 환산 ' + Math.round(med(a.map(adj))) + '만원</span>';
      else sub = '';
      cnt = a.length.toLocaleString() + '건' + (loading ? ' · 집계 중' : '');
    } else { main = loading ? '집계 중' : (a.length ? '거래 적음' : '거래 없음'); cnt = a.length ? a.length + '건' : (loading ? '' : '0건'); }
    return '<div class="ring r' + (i + 1) + (loading ? ' tent' : '') + '"><span class="t">' + RN[i] + '<br>' + RW[i] + '</span><b>' + main + '</b>' + sub + '<em>' + cnt + '</em></div>';
  }).join('');
  // 거리별 비교 문장: 집계가 끝난 뒤에만, 양쪽 15건 이상일 때만, 같은 보증금(환산) 기준
  var sv = $('#save');
  if (loading) { sv.classList.add('hide'); }
  else {
    var ok = rs.map(function (a) { return a.length >= 15 ? a : null; });
    var near = ok[0] ? 0 : ok[1] ? 1 : -1, far = ok[2] ? 2 : ok[1] ? 1 : -1;
    if (near >= 0 && far > near) {
      sv.classList.remove('hide');
      if (rent) {
        var mN = med(ok[near].map(adj)), mF = med(ok[far].map(adj)), dd = Math.round(mN - mF);
        var raw = Math.round(med(ok[near].map(function (r) { return r[4]; })) - med(ok[far].map(function (r) { return r[4]; })));
        sv.classList.toggle('flat', Math.abs(dd) < 2);
        sv.innerHTML = '보증금을 1,000만원으로 맞춰 비교하면, ' + TYPES[ttype].name + ' ' + V.name + ' 계약 중앙값이 ' + RN[near] + '은 <b>' + Math.round(mN) + '만원</b>, ' + RN[far] + '는 <b>' + Math.round(mF) + '만원</b>이에요. ' +
          (Math.abs(dd) < 2 ? '거리에 따른 차이가 거의 없어요.' : (dd > 0 ? '역에서 먼 구간이 <b>월 ' + dd + '만원</b> 낮아요.' : '역에서 먼 구간이 오히려 <b>월 ' + (-dd) + '만원</b> 높아요.')) +
          ' <span class="note">(보증금을 맞추지 않은 계약 월세로는 ' + (raw >= 0 ? raw + '만원 차이' : '먼 쪽이 ' + (-raw) + '만원 높음') + '. 건물 연식·층·관리비는 반영 안 됨)</span>';
      } else {
        var jN = med(ok[near].map(function (r) { return r[3]; })), jF = med(ok[far].map(function (r) { return r[3]; })), jd = jN - jF;
        sv.classList.toggle('flat', Math.abs(jd) < 500);
        sv.innerHTML = TYPES[ttype].name + ' 소형 전세 계약 중앙값이 ' + RN[near] + '은 <b>' + eok(jN) + '원</b>, ' + RN[far] + '는 <b>' + eok(jF) + '원</b>이에요.' + (Math.abs(jd) < 500 ? ' 거리에 따른 차이가 크지 않아요.' : '');
      }
    } else { sv.classList.add('hide'); }
  }
  $('#basis').innerHTML = '<b>기준</b> · ' + V.basis + ' · ' + TYPES[ttype].name + ' · 신규 계약(갱신 제외) · ' + (period || '최근 12개월') + ' 국토교통부 신고분 · 관리비 제외. 거리는 역 출입구가 아닌 역 중심에서 잰 <b>직선거리</b>라 실제 걷는 거리와 달라요. 위치를 알 수 있는 연립·다세대·오피스텔 거래만 거리별로 나눴어요(단독·다가구는 아래 동네별 표). 건물 위치는 볼 때만 찾고 저장하지 않아요.';
  $('#dongCol').textContent = V.col; renderDongs(); renderJudge();
  overlays.forEach(function (o) { var n = o.__b.rows.filter(function (r) { return V.f(r) && TYPES[ttype].f(r); }).length; o.__el.style.opacity = n ? 1 : .2; });
  if (pop && pop.__b) showPop(pop.__b);
}
// 미리 집계된 역: 확정 숫자를 바로 보여 준다 (지도 점은 뒤에서 따로 불러옴)
function renderAgg() {
  var V = VIEW[view], rent = V.unit === 'rent', cells = AGG.r[view + '.' + ttype] || [[0], [0], [0]];
  $('#rings').innerHTML = cells.map(function (c, i) {
    var n = c[0], main, sub = '';
    if (n >= 5) { main = rent ? c[1] + '만원' : eok(c[1]) + '원'; if (rent) sub = '<span class="adj">보증금 1,000만원 환산 ' + Math.round(c[2]) + '만원</span>'; }
    else main = n ? '거래 적음' : '거래 없음';
    return '<div class="ring r' + (i + 1) + '"><span class="t">' + RN[i] + '<br>' + RW[i] + '</span><b>' + main + '</b>' + sub + '<em>' + n.toLocaleString() + '건</em></div>';
  }).join('');
  var sv = $('#save'), ok = cells.map(function (c) { return c[0] >= 15 ? c : null; });
  var near = ok[0] ? 0 : ok[1] ? 1 : -1, far = ok[2] ? 2 : ok[1] ? 1 : -1;
  if (near >= 0 && far > near) {
    sv.classList.remove('hide');
    if (rent) {
      var mN = ok[near][2], mF = ok[far][2], dd = Math.round(mN - mF), raw = Math.round(ok[near][1] - ok[far][1]);
      sv.classList.toggle('flat', Math.abs(dd) < 2);
      sv.innerHTML = '보증금을 1,000만원으로 맞춰 비교하면, ' + TYPES[ttype].name + ' ' + V.name + ' 계약 중앙값이 ' + RN[near] + '은 <b>' + Math.round(mN) + '만원</b>, ' + RN[far] + '는 <b>' + Math.round(mF) + '만원</b>이에요. ' +
        (Math.abs(dd) < 2 ? '거리에 따른 차이가 거의 없어요.' : (dd > 0 ? '역에서 먼 구간이 <b>월 ' + dd + '만원</b> 낮아요.' : '역에서 먼 구간이 오히려 <b>월 ' + (-dd) + '만원</b> 높아요.')) +
        ' <span class="note">(보증금을 맞추지 않은 계약 월세로는 ' + (raw >= 0 ? raw + '만원 차이' : '먼 쪽이 ' + (-raw) + '만원 높음') + '. 건물 연식·층·관리비는 반영 안 됨)</span>';
    } else {
      var jd = ok[near][1] - ok[far][1]; sv.classList.toggle('flat', Math.abs(jd) < 500);
      sv.innerHTML = TYPES[ttype].name + ' 소형 전세 계약 중앙값이 ' + RN[near] + '은 <b>' + eok(ok[near][1]) + '원</b>, ' + RN[far] + '는 <b>' + eok(ok[far][1]) + '원</b>이에요.' + (Math.abs(jd) < 500 ? ' 거리에 따른 차이가 크지 않아요.' : '');
    }
  } else sv.classList.add('hide');
  $('#basis').innerHTML = '<b>기준</b> · ' + V.basis + ' · ' + TYPES[ttype].name + ' · 신규 계약(갱신 제외) · ' + (AGG.period || period) + ' 국토교통부 신고분 · 관리비 제외. 거리는 역 중심에서 잰 <b>직선거리</b>(건물 위치: 행정안전부 주소정보, ' + AGG.made + ' 집계)라 실제 걷는 거리와 달라요. 연립·다세대·오피스텔 거래만 거리별로 나눴어요(단독·다가구는 아래 동네별 표).';
  $('#dongCol').textContent = V.col; renderDongs(); renderJudge();
  overlays.forEach(function (o) { var n = o.__b.rows.filter(function (r) { return V.f(r) && TYPES[ttype].f(r); }).length; o.__el.style.opacity = n ? 1 : .2; });
  if (pop && pop.__b) showPop(pop.__b);
}
function renderDongs() {
  var V = VIEW[view], rent = V.unit === 'rent';
  $('#dongs').innerHTML = DONG.map(function (d) {
    var a = d.rows.filter(V.f), v = a.map(rent ? function (r) { return r[4]; } : function (r) { return r[3]; });
    var m = a.length >= 5 ? fmtV(med(v)) : (a.length ? '거래 적음' : '–');
    var w = d.minD < 80 ? '역 바로 앞' : '약 ' + (Math.round(d.minD / 50) * 50) + 'm부터';
    return '<tr><td>' + esc(d.label) + ' <small style="color:var(--sub)">' + esc(d.sggName) + '</small></td><td>' + w + '</td><td><b>' + m + '</b></td><td>' + a.length.toLocaleString() + '건</td></tr>';
  }).join('') || '<tr><td colspan="4">이 주변 동네의 거래 자료가 없어요.</td></tr>';
}
// ── 판정 연결: 역 주변 동네 + 고른 조건을 넘긴다
function judgeURL(o) {
  var V = VIEW[view], p = new URLSearchParams();
  var near = NEAR.length ? NEAR : DONG.slice(0, 1);
  var sggs = Array.from(new Set(near.map(function (d) { return d.sgg; })));
  p.set('s', sggs.join(',')); p.set('d', near.map(function (d) { return d.label; }).join(','));
  p.set('m', o.m || V.m); p.set('ar', o.ar || V.ar);
  if (o.dep != null) p.set('dep', o.dep); if (o.rent != null) p.set('rent', o.rent); if (o.fee > 0) p.set('fee', o.fee);
  if (o.a) p.set('a', o.a); if (o.t != null) p.set('t', o.t);
  p.set('from', 'station'); if (st) { p.set('stn', st.name); if (st.slug) p.set('sts', st.slug); }
  return '/?' + p.toString();
}
function marketURL() {
  // 판정 없이 시세만: 역 주변 동네를 골라 둔 채 메인의 「시세·예산」 화면으로
  var V = VIEW[view], p = new URLSearchParams(), near = NEAR.length ? NEAR : DONG.slice(0, 1);
  p.set('s', Array.from(new Set(near.map(function (d) { return d.sgg; }))).join(',')); p.set('d', near.map(function (d) { return d.label; }).join(','));
  p.set('m', V.m); p.set('ar', V.ar); p.set('v', 'b'); p.set('from', 'station');
  if (st) { p.set('stn', st.name); if (st.slug) p.set('sts', st.slug); }
  return '/?' + p.toString();
}
function renderJudge() {
  if (!st) return;
  if ($('#mktLink') && (NEAR.length || DONG.length)) $('#mktLink').href = marketURL();
  var V = VIEW[view];
  $('#jRentWrap').classList.toggle('hide', V.unit !== 'rent');
  $('#jHint').textContent = (NEAR.length ? NEAR.map(function (d) { return d.label; }).join('·') + ' ' : '') + V.name + ' 실거래와 비교해요. 관리비는 실거래 신고에 없어서 비교엔 빠지고, 실제 월 부담(월세+관리비)과 관리비가 큰지 함께 알려 드려요.';
}
function bandOf(a) { return a <= 23 ? '0-23' : a <= 36 ? '23-36' : a <= 60 ? '36-60' : '60-85'; }
function drawMap(g) {
  var LL = function (a, b) { return new kakao.maps.LatLng(a, b); };
  if (!map) {
    map = new kakao.maps.Map($('#smap'), { center: LL(g.pos.lat, g.pos.lng), level: innerWidth < 560 ? 6 : 5 });
    map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
    kakao.maps.event.addListener(map, 'click', function () { if (pop) { pop.setMap(null); pop = null; } });
  }
  overlays.forEach(function (o) { o.setMap(null); }); overlays = []; circles.forEach(function (c) { c.setMap(null); }); circles = [];
  if (pop) { pop.setMap(null); pop = null; } if (stMk) stMk.setMap(null);
  map.setCenter(LL(g.pos.lat, g.pos.lng)); map.setLevel(innerWidth < 560 ? 6 : 5);
  R.slice().reverse().forEach(function (r, i) {
    var c = new kakao.maps.Circle({ center: LL(g.pos.lat, g.pos.lng), radius: r, strokeWeight: 2, strokeColor: RC[2 - i], strokeOpacity: .8, strokeStyle: 'dash', fillColor: RC[2 - i], fillOpacity: .04 });
    c.setMap(map); circles.push(c);
  });
  var el = document.createElement('div'); el.className = 'stmk'; el.textContent = '🚇 ' + g.name;
  stMk = new kakao.maps.CustomOverlay({ position: LL(g.pos.lat, g.pos.lng), content: el, yAnchor: 1.4, zIndex: 6 }); stMk.setMap(map);
  B.forEach(addDot);
}
function addDot(b) {
  var el = document.createElement('div'); el.className = 'bdot'; el.style.background = RC[b.ring]; el.title = b.dongLabel + ' ' + b.lot + '번지 일대';
  var o = new kakao.maps.CustomOverlay({ position: new kakao.maps.LatLng(b.lat, b.lng), content: el, zIndex: 3 });
  o.__b = b; o.__el = el; o.setMap(map); overlays.push(o);
  el.addEventListener('click', function (e) { e.stopPropagation(); showPop(b); });
  var V = VIEW[view]; el.style.opacity = b.rows.some(function (r) { return V.f(r) && TYPES[ttype].f(r); }) ? 1 : .2;
}
// 팝업: 위에서 고른 집 크기·종류·기준(신규 계약 등)에 맞는 거래만 보여 주고, 각 거래를 바로 판정할 수 있게
function showPop(b) {
  if (pop) pop.setMap(null);
  var V = VIEW[view], T = TYPES[ttype];
  var all = b.rows.filter(function (r) { return V.f(r) && T.f(r); }).sort(function (x, y) { return y[7] - x[7]; });
  var rows = all.slice(0, 6);
  var el = document.createElement('div'); el.className = 'bpop';
  el.innerHTML = '<button class="x" aria-label="닫기">×</button><b></b><div class="ps">' + RN[b.ring] + ' · 역 중심에서 직선 ' + Math.round(b.dist / 10) * 10 + 'm · ' + esc(T.name + ' ' + V.name) + ' ' + all.length + '건</div>' +
    (rows.length ? rows.map(function (r) {
      var d = String(r[7]), when = '20' + d.slice(0, 2) + '.' + d.slice(2, 4);
      var u = judgeURL({ dep: r[3], rent: r[4] > 0 ? r[4] : null, a: r[2], t: r[0], ar: bandOf(r[2]), m: r[4] > 0 ? 'wolse' : 'jeonse' });
      return '<div class="pr"><span>' + KT[r[0]] + ' ' + r[2] + '㎡ · ' + (r[4] > 0 ? '월세 ' + eok(r[3]) + '/' + r[4] + '만' : '전세 ' + eok(r[3])) + ' <i>' + when + '</i></span><a class="pj" href="' + u + '" title="이 거래 조건으로 판정">판정</a></div>';
    }).join('') : '<div class="ps">이 일대에는 고른 조건(' + esc(V.name) + ')에 맞는 거래가 없어요.</div>') +
    (all.length > 6 ? '<div class="ps">외 ' + (all.length - 6) + '건</div>' : '') +
    '<a class="pm" href="' + marketURL() + '">📊 이 동네 시세 자세히 보기</a>';
  el.querySelector('b').textContent = b.dongLabel + ' ' + b.lot + '번지 일대';
  el.querySelector('.x').onclick = function () { pop.setMap(null); pop = null; };
  // 카카오 지도가 누르기(드래그) 신호를 가로채 링크가 안 열리던 문제: 팝업 안에서는 지도에 신호를 넘기지 않고, 버튼은 직접 이동시킨다
  ['mousedown', 'touchstart', 'pointerdown', 'dblclick', 'wheel'].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
  el.addEventListener('click', function (e) {
    e.stopPropagation();
    var a = e.target.closest('a[href]'); if (a) { e.preventDefault(); location.href = a.getAttribute('href'); }
  });
  pop = new kakao.maps.CustomOverlay({ position: new kakao.maps.LatLng(b.lat, b.lng), content: el, yAnchor: 1.08, zIndex: 9 }); pop.__b = b; pop.setMap(map);
  // 팝업이 지도 밖으로 잘리면(위·좌우) 지도를 옮겨 팝업 전체가 보이게 → 버튼을 누를 수 있게
  requestAnimationFrame(function () {
    var m = $('#smap').getBoundingClientRect(), r = el.getBoundingClientRect(), dx = 0, dy = 0;
    if (r.top < m.top + 8) dy = r.top - m.top - 8;
    if (r.left < m.left + 8) dx = r.left - m.left - 8; else if (r.right > m.right - 8) dx = r.right - m.right + 8;
    if (dx || dy) map.panBy(dx, dy);
  });
}

// ── 이벤트
var qEl = $('#q'), acT;
qEl.addEventListener('input', function () {
  clearTimeout(acT);
  acT = setTimeout(async function () {
    await loadStations();
    if (STATIONS) showAC(suggest(qEl.value));
  }, 80);
});
qEl.addEventListener('focus', function () { loadStations(); });
qEl.addEventListener('keydown', function (e) {
  if ($('#ac').classList.contains('hide')) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); acMove(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); acMove(-1); }
  else if (e.key === 'Enter' && acIdx >= 0) { e.preventDefault(); pick(fromList(acList[acIdx])); }
  else if (e.key === 'Escape') showAC([]);
});
$('#ac').addEventListener('mousedown', function (e) { var li = e.target.closest('li[data-i]'); if (!li) return; e.preventDefault(); pick(fromList(acList[+li.dataset.i])); });
document.addEventListener('click', function (e) { if (!e.target.closest('.srchw')) showAC([]); });
$('#f').addEventListener('submit', function (e) { e.preventDefault(); search(qEl.value); });
document.querySelectorAll('.ex button').forEach(function (b) { b.onclick = function () { search(b.dataset.q); }; });
$('#views').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-v]'); if (!b) return; view = b.dataset.v;
  this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
  render();
});
$('#ttypes').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-t]'); if (!b) return; ttype = b.dataset.t;
  this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
  render();
});
// ── 본 방 조건: 결과 위에 늘 두고, 넣은 값은 다른 역에서도 그대로
var JK = 'wsg-stj';
try { var j0 = JSON.parse(localStorage.getItem(JK) || '{}'); ['dep', 'rent', 'fee'].forEach(function (k) { if (j0[k] != null && j0[k] !== '') $('#j' + k[0].toUpperCase() + k.slice(1)).value = j0[k]; }); } catch (e) {}
function numOf(id) { var v = $(id).value.replace(/[,\s]/g, '').replace(/만원?$/, ''); return v === '' ? null : +v; }
function saveJ() { try { localStorage.setItem(JK, JSON.stringify({ dep: $('#jDep').value, rent: $('#jRent').value, fee: $('#jFee').value })); } catch (e) {} }
['#jDep', '#jRent', '#jFee'].forEach(function (id) { $(id).addEventListener('input', function () { $('#jMsg').textContent = ''; saveJ(); }); });
$('#judge').addEventListener('submit', function (e) {
  e.preventDefault();
  var dep = numOf('#jDep'), rent = numOf('#jRent'), fee = numOf('#jFee'), V = VIEW[view];
  if (dep == null || !(dep >= 0) || (V.unit === 'rent' && !(rent > 0))) { $('#jMsg').textContent = V.unit === 'rent' ? '보증금과 월세를 만원 단위로 적어 주세요. (관리비는 선택)' : '전세 보증금을 만원 단위로 적어 주세요.'; (dep == null ? $('#jDep') : $('#jRent')).focus(); return; }
  if (fee != null && !(fee >= 0)) { $('#jMsg').textContent = '관리비는 만원 단위 숫자로 적어 주세요.'; $('#jFee').focus(); return; }
  if (!NEAR.length && !DONG.length) { $('#jMsg').textContent = '주변 거래를 아직 모으는 중이에요. 잠시 뒤 다시 눌러 주세요.'; return; }
  saveJ();
  location.href = judgeURL({ dep: dep, rent: V.unit === 'rent' ? rent : null, fee: V.unit === 'rent' ? fee : null });
});
// 조건 칸이 화면 밖으로 나가면 「조건 바꾸기」 버튼을 띄운다
(function () {
  var fab = $('#condFab'), cond = $('#cond'); if (!fab || !cond || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (es) { fab.classList.toggle('hide', es[0].isIntersecting || $('#res').classList.contains('hide')); }).observe(cond);
  fab.addEventListener('click', function () { cond.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(function () { $('#jDep').focus({ preventScroll: true }); }, 400); });
})();

addEventListener('resize', function () { if (map) map.relayout(); });
// 시작: 역별 페이지면 그 역으로, 아니면 ?q=
if (window.__ST) { var s0 = window.__ST; prefetch(s0.sgg); loadKakao().catch(function () {}); pick({ name: s0.n, slug: s0.slug, pos: { lat: s0.lat, lng: s0.lng }, lines: s0.lines || [], addr: s0.region, sgg: s0.sgg }); }
else { var q0 = new URLSearchParams(location.search).get('q'); if (q0) search(q0); }
})();
