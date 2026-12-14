// 역 주변 시세 — 카카오 지도 위에 지하철 노선을 그려서 역 고르기
// 노선 모양·역 위치: OpenStreetMap(ODbL), 노선 색: 운영기관 노선 색. 공식 노선도 그림은 쓰지 않는다.
(function () {
'use strict';
var KEY = '6c67906fb926c31e6e09524a74d819c6';
var $ = function (s) { return document.querySelector(s); };
var box = $('#lineMap'); if (!box) return;
var DATA = null, ST = {}, city = null, line = -1, map = null, polys = [], marks = [], CNT = {};
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function loadKakao() {
  return new Promise(function (res, rej) {
    if (window.kakao && kakao.maps && kakao.maps.Map) return res();
    var ex = document.querySelector('script[src*="dapi.kakao.com/v2/maps/sdk.js"]');
    var done = function () { kakao.maps.load(res); };
    if (ex) { if (window.kakao && kakao.maps) return done(); ex.addEventListener('load', done); return; }
    var sc = document.createElement('script');
    sc.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KEY + '&autoload=false&libraries=services';
    sc.onload = done; sc.onerror = rej; document.head.appendChild(sc);
  });
}
var DV = ($('#lines').dataset.v || Date.now());
Promise.all([
  fetch('/data/lines.json?v=' + DV).then(function (r) { return r.ok ? r.json() : null; }),
  fetch('/data/stations.json?v=' + DV).then(function (r) { return r.ok ? r.json() : null; }),
  loadKakao()
]).then(function (x) {
  DATA = x[0]; if (!DATA || !x[1]) { $('#lines').classList.add('hide'); return; }
  x[1].list.forEach(function (s) { ST[s.slug] = s; });
  box.innerHTML = '<div id="lmapK"></div>';
  map = new kakao.maps.Map($('#lmapK'), { center: new kakao.maps.LatLng(37.55, 126.98), level: 8 });
  map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
  kakao.maps.event.addListener(map, 'zoom_changed', labels);
  $('#cityTabs').innerHTML = DATA.cities.map(function (c, i) { return '<button type="button" data-c="' + i + '" aria-pressed="' + (i === 0) + '">' + esc(c.name) + '</button>'; }).join('');
  var want = (location.hash.match(/city=(\w+)/) || [])[1], ci = Math.max(0, DATA.cities.findIndex(function (c) { return c.id === want; }));
  setCity(ci);
}).catch(function () { box.innerHTML = '<p class="hint" style="padding:16px">지도를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>'; });

var LL = function (s) { return new kakao.maps.LatLng(s.lat, s.lng); };
function fit(slugs, trim) {
  var pts = slugs.map(function (g) { return ST[g]; }).filter(Boolean);
  if (!pts.length) return;
  if (trim) {   // 너무 먼 끝 역은 빼고 화면을 잡는다
    var num = function (a, b) { return a - b; };
    var la = pts.map(function (s) { return s.lat; }).sort(num), ln = pts.map(function (s) { return s.lng; }).sort(num), t = Math.floor(pts.length * trim);
    var a0 = la[t], a1 = la[la.length - 1 - t], b0 = ln[t], b1 = ln[ln.length - 1 - t];
    pts = pts.filter(function (s) { return s.lat >= a0 && s.lat <= a1 && s.lng >= b0 && s.lng <= b1; });
  }
  var b = new kakao.maps.LatLngBounds(); pts.forEach(function (s) { b.extend(LL(s)); });
  map.setBounds(b, 20, 20, 20, 20);
}
function labels() {
  var lv = map.getLevel();
  box.classList.toggle('lv-near', lv <= 5);    // 가까이: 모든 역 이름
  box.classList.toggle('lv-mid', lv <= 7);     // 중간: 환승역 이름
}
function clear() { polys.forEach(function (p) { p.setMap(null); }); marks.forEach(function (m) { m.setMap(null); }); polys = []; marks = []; }
function stItem(g) { var s = ST[g]; return s ? '<li><a href="/station/' + encodeURIComponent(g) + '/" data-s="' + esc(g) + '"><i></i>' + esc(s.n) + '<small>' + esc(s.region.split(' ').slice(1).join(' ')) + (s.lines.length > 1 ? ' · 환승' : '') + '</small></a></li>' : ''; }
function setCity(i) {
  city = DATA.cities[i]; line = -1; box.classList.remove('sel');
  $('#cityTabs').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.c === i); });
  $('#lineChips').innerHTML = city.lines.map(function (l, j) { return '<button type="button" data-l="' + j + '" aria-pressed="false" style="--lc:' + esc(l.color) + '"><i></i>' + esc(l.name) + '</button>'; }).join('');
  draw();
  var all = []; city.lines.forEach(function (l) { all = all.concat(l.s); });
  var core = city.id === 'capital' ? all.filter(function (g) { return ST[g] && /^서울/.test(ST[g].region); }) : all;
  if (city.id === 'capital') map.setLevel(8, { anchor: new kakao.maps.LatLng(37.548, 126.99) }), map.setCenter(new kakao.maps.LatLng(37.548, 126.99)); else fit(all, .05); labels();
  $('#lineList').innerHTML = '<p class="hint">역을 누르면 그 역 시세로 가요. 노선 이름을 누르면 지도에서 그 노선만 보여요.</p>' + city.lines.map(function (l, j) {
    return '<section class="lsec"><h3 style="--lc:' + esc(l.color) + '"><button type="button" class="lh" data-l="' + j + '"><i></i>' + esc(l.name) + '</button> <small>' + l.s.length + '개 역</small></h3><ol class="seq" style="--lc:' + esc(l.color) + '">' + l.s.map(stItem).join('') + '</ol></section>';
  }).join('');
  try { history.replaceState(null, '', '#city=' + city.id); } catch (e) {}
}
function isLoop(l) {
  var a = ST[l.s[0]], b = ST[l.s[l.s.length - 1]];
  return !!(a && b && l.s.length >= 20 && Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 88) < 3.5);
}
function draw() {
  clear(); CNT = {}; var col = {};
  city.lines.forEach(function (l) { var seen = {}; l.s.concat.apply(l.s, l.br || []).forEach(function (g) { if (!seen[g]) { seen[g] = 1; CNT[g] = (CNT[g] || 0) + 1; if (!col[g]) col[g] = l.color; } }); });
  city.lines.forEach(function (l, j) {
    [l.s].concat(l.br || []).forEach(function (seq, k) {
      var path = seq.map(function (g) { return ST[g] ? LL(ST[g]) : null; }).filter(Boolean);
      if (k === 0 && isLoop(l)) path.push(path[0]);
      var p = new kakao.maps.Polyline({ path: path, strokeWeight: 5, strokeColor: l.color, strokeOpacity: .9, strokeStyle: 'solid' });
      p.setMap(map); p.__l = j; polys.push(p);
      kakao.maps.event.addListener(p, 'click', function () { setLine(j); });
    });
  });
  Object.keys(CNT).sort(function (a, b) { return CNT[a] - CNT[b]; }).forEach(function (g) {
    var s = ST[g]; if (!s) return;
    var el = document.createElement('a'); el.href = '/station/' + encodeURIComponent(g) + '/';
    el.className = 'kst' + (CNT[g] > 1 ? ' xf' : '') + (CNT[g] > 2 ? ' hub' : ''); el.dataset.s = g; el.style.setProperty('--sc', col[g]);
    el.innerHTML = '<i></i><span>' + esc(s.n.replace(/역$/, '')) + '</span>'; el.title = s.n + (CNT[g] > 1 ? ' (환승)' : '');
    var o = new kakao.maps.CustomOverlay({ position: LL(s), content: el, xAnchor: .5, yAnchor: .5, zIndex: CNT[g] > 1 ? 4 : 3, clickable: true });
    o.setMap(map); o.__g = g; marks.push(o);
  });
}
function setLine(j) {
  if (j !== line) setLine.reg = '';
  line = j; var l = city.lines[j];
  $('#lineChips').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.l === j); });
  box.classList.add('sel');
  polys.forEach(function (p) { p.setOptions({ strokeOpacity: p.__l === j ? 1 : .15, strokeWeight: p.__l === j ? 7 : 4 }); });
  var allS = l.s.concat.apply(l.s, l.br || []), on = {}; allS.forEach(function (g) { on[g] = 1; });
  // 여러 시도를 지나는 노선(예: 수도권 1호선)은 지역별로 나눠 볼 수 있게
  var sido = []; allS.forEach(function (g) { var r = ST[g] && ST[g].region.split(' ')[0]; if (r && sido.indexOf(r) < 0) sido.push(r); });
  var reg = setLine.reg && sido.indexOf(setLine.reg) >= 0 ? setLine.reg : '';
  var inReg = function (g) { return !reg || (ST[g] && ST[g].region.indexOf(reg) === 0); };
  marks.forEach(function (m) { m.getContent().classList.toggle('on', !!on[m.__g] && inReg(m.__g)); });
  fit(allS.filter(inReg));
  var regBar = sido.length > 1 ? '<div class="regs" role="group" aria-label="지역">' + [''].concat(sido).map(function (r) { return '<button type="button" data-r="' + esc(r) + '" aria-pressed="' + (r === reg) + '">' + (r ? esc(r) : '전체') + '</button>'; }).join('') + '</div>' : '';
  var main = l.s.filter(inReg), brs = (l.br || []).map(function (b) { return b.filter(inReg); }).filter(function (b) { return b.length; });
  $('#lineList').innerHTML = '<p class="hint"><button type="button" class="linkbtn" id="lineBack">← 전체 노선 보기</button></p><h3 style="--lc:' + esc(l.color) + '"><i></i>' + esc(l.name) + ' <small>' + (main.length + brs.reduce(function (n, b) { return n + b.length; }, 0)) + '개 역' + (reg ? ' · ' + esc(reg) : '') + '</small></h3>' + regBar +
    (main.length ? '<ol class="seq" style="--lc:' + esc(l.color) + '">' + main.map(stItem).join('') + '</ol>' : '') +
    brs.map(function (b) { return '<p class="brh">갈래 노선</p><ol class="seq br" style="--lc:' + esc(l.color) + '">' + b.map(stItem).join('') + '</ol>'; }).join('');
}
function allLines() { if (city) setCity(DATA.cities.indexOf(city)); }
$('#cityTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-c]'); if (b) setCity(+b.dataset.c); });
$('#lineChips').addEventListener('click', function (e) { var b = e.target.closest('button[data-l]'); if (!b) return; if (+b.dataset.l === line) allLines(); else setLine(+b.dataset.l); });
$('#lineList').addEventListener('click', function (e) {
  if (e.target.closest('#lineBack')) { allLines(); return; }
  var h = e.target.closest('.lh'); if (h) { setLine(+h.dataset.l); $('#lines').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  var b = e.target.closest('.regs button'); if (!b || line < 0) return; setLine.reg = b.dataset.r; setLine(line);
});
$('#lineAll').addEventListener('click', allLines);
// 목록의 역에 마우스를 올리면 지도에서 그 역을 강조 (학교 목록과 같은 방식)
$('#lineList').addEventListener('mouseover', function (e) {
  if (!map) return;
  var a = e.target.closest('a[data-s]');
  marks.forEach(function (m) { var c = m.getContent(); if (c.classList.contains('hl')) { c.classList.remove('hl'); m.setZIndex(CNT[m.__g] > 1 ? 4 : 3); } });
  if (!a) return;
  var m = marks.find(function (x) { return x.__g === a.dataset.s; }); if (!m) return;
  m.getContent().classList.add('hl'); m.setZIndex(9);
  if (!map.getBounds().contain(m.getPosition())) map.panTo(m.getPosition());
});
addEventListener('resize', function () { if (map) map.relayout(); });
})();
