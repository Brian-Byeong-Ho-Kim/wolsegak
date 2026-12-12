// 역 주변 시세 — 노선도에서 역 고르기
// 노선도는 OpenStreetMap 역 좌표로 우리가 직접 그린다(공식 노선도 그림을 쓰지 않음).
(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); };
var box = $('#lineMap'); if (!box) return;
var DATA = null, ST = {}, city = null, line = -1, VB = null, anim = null;
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var DV = ($('#lines').dataset.v || Date.now());   // 데이터가 바뀌면 주소가 바뀌어 예전 노선 자료를 쓰지 않게
Promise.all([fetch('/data/lines.json?v=' + DV).then(function (r) { return r.ok ? r.json() : null; }), fetch('/data/stations.json?v=' + DV).then(function (r) { return r.ok ? r.json() : null; })]).then(function (x) {
  DATA = x[0]; if (!DATA || !x[1]) { $('#lines').classList.add('hide'); return; }
  x[1].list.forEach(function (s) { ST[s.slug] = s; });
  $('#cityTabs').innerHTML = DATA.cities.map(function (c, i) { return '<button type="button" data-c="' + i + '" aria-pressed="' + (i === 0) + '">' + esc(c.name) + '</button>'; }).join('');
  var want = (location.hash.match(/city=(\w+)/) || [])[1], ci = Math.max(0, DATA.cities.findIndex(function (c) { return c.id === want; }));
  setCity(ci);
}).catch(function () { $('#lines').classList.add('hide'); });

// 좌표 → 그림 좌표 (위도 보정)
var K = 1000;
function px(s) { return [(s.lng - 124) * Math.cos(36.5 * Math.PI / 180) * K, (39 - s.lat) * K]; }
function bbox(slugs, pad, trim) {
  var xs = [], ys = [];
  slugs.forEach(function (g) { var s = ST[g]; if (!s) return; var p = px(s); xs.push(p[0]); ys.push(p[1]); });
  if (!xs.length) return null;
  xs.sort(function (a, b) { return a - b; }); ys.sort(function (a, b) { return a - b; });
  var t = trim ? Math.floor(xs.length * trim) : 0;
  var x0 = xs[t], x1 = xs[xs.length - 1 - t], y0 = ys[t], y1 = ys[ys.length - 1 - t];
  var w = Math.max(x1 - x0, 8), h = Math.max(y1 - y0, 8), p = Math.max(w, h) * (pad || .08);
  // 화면 비율(가로:세로 = 4:3, 휴대폰 1:1)에 맞춰 넓힌다
  var ar = box.clientWidth < 560 ? 1 : 4 / 3, cw = w + 2 * p, ch = h + 2 * p, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (cw / ch > ar) ch = cw / ar; else cw = ch * ar;
  return [cx - cw / 2, cy - ch / 2, cw, ch];
}
function setVB(v, now) {
  if (!v) return;
  if (anim) cancelAnimationFrame(anim);
  var svg = box.querySelector('svg'); if (!svg) return;
  var from = VB || v, t0 = performance.now(), D = now ? 0 : 380;
  (function step(t) {
    var k = D ? Math.min(1, (t - t0) / D) : 1, e = 1 - Math.pow(1 - k, 3);
    VB = from.map(function (a, i) { return a + (v[i] - a) * e; });
    svg.setAttribute('viewBox', VB.join(' '));
    var sc = VB[2] / box.clientWidth;   // 화면 1px 당 그림 단위 → 굵기·글자 크기 고정
    svg.style.setProperty('--u', sc);
    if (k < 1) anim = requestAnimationFrame(step);
  })(t0);
}
function setCity(i) {
  city = DATA.cities[i]; line = -1; box.classList.remove('sel');
  $('#cityTabs').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.c === i); });
  $('#lineChips').innerHTML = city.lines.map(function (l, j) { return '<button type="button" data-l="' + j + '" aria-pressed="false" style="--lc:' + esc(l.color) + '"><i></i>' + esc(l.name) + '</button>'; }).join('');
  draw();
  var all = []; city.lines.forEach(function (l) { all = all.concat(l.s); });
  VB = null; setVB(bbox(all, .04, .06), true);
  $('#lineList').innerHTML = '<p class="hint">노선을 누르면 그 노선의 역이 순서대로 나와요. 노선도의 역(점)을 눌러도 돼요.</p>';
  try { history.replaceState(null, '', '#city=' + city.id); } catch (e) {}
}
function draw() {
  var segs = '', dots = '', seen = {};
  city.lines.forEach(function (l, j) {
    [l.s].concat(l.br || []).forEach(function (seq) {
      var pts = seq.map(function (g) { return ST[g] ? px(ST[g]).map(function (v) { return v.toFixed(1); }).join(',') : null; }).filter(Boolean).join(' ');
      segs += '<polyline class="ln" data-l="' + j + '" points="' + pts + '" style="stroke:' + esc(l.color) + '"/>';
    });
    l.s.concat.apply(l.s, l.br || []).forEach(function (g) {
      if (seen[g] || !ST[g]) return; seen[g] = 1; var p = px(ST[g]);
      dots += '<g class="st" data-s="' + esc(g) + '" transform="translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')"><circle r="1"/><text x="0" y="0">' + esc(ST[g].n.replace(/역$/, '')) + '</text><title>' + esc(ST[g].n) + '</title></g>';
    });
  });
  box.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(city.name) + ' 노선도"><g class="lns">' + segs + '</g><g class="sts">' + dots + '</g></svg>';
}
function setLine(j) {
  if (j !== line) setLine.reg = '';
  line = j; var l = city.lines[j];
  $('#lineChips').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.l === j); });
  box.classList.add('sel');
  box.querySelectorAll('.ln').forEach(function (p) { p.classList.toggle('on', +p.dataset.l === j); });
  var on = {}; l.s.concat.apply(l.s, l.br || []).forEach(function (g) { on[g] = 1; });
  box.querySelectorAll('.st').forEach(function (g) { g.classList.toggle('on', !!on[g.dataset.s]); });
  setVB(bbox(l.s.concat.apply(l.s, l.br || []), .08));
  // 여러 시도를 지나는 노선(예: 수도권 1호선)은 지역별로 나눠 볼 수 있게
  var allS = l.s.concat.apply(l.s, l.br || []), sido = [];
  allS.forEach(function (g) { var r = ST[g] && ST[g].region.split(' ')[0]; if (r && sido.indexOf(r) < 0) sido.push(r); });
  var item = function (g) { var s = ST[g]; return s ? '<li><a href="/station/' + encodeURIComponent(g) + '/"><i></i>' + esc(s.n) + '<small>' + esc(s.region.split(' ').slice(1).join(' ')) + (s.lines.length > 1 ? ' · 환승' : '') + '</small></a></li>' : ''; };
  var reg = setLine.reg && sido.indexOf(setLine.reg) >= 0 ? setLine.reg : '';
  var inReg = function (g) { return !reg || (ST[g] && ST[g].region.indexOf(reg) === 0); };
  var regBar = sido.length > 1 ? '<div class="regs" role="group" aria-label="지역">' + [''].concat(sido).map(function (r) { return '<button type="button" data-r="' + esc(r) + '" aria-pressed="' + (r === reg) + '">' + (r ? esc(r) : '전체') + '</button>'; }).join('') + '</div>' : '';
  var main = l.s.filter(inReg), brs = (l.br || []).map(function (b) { return b.filter(inReg); }).filter(function (b) { return b.length; });
  $('#lineList').innerHTML = '<h3 style="--lc:' + esc(l.color) + '"><i></i>' + esc(l.name) + ' <small>' + (main.length + brs.reduce(function (n, b) { return n + b.length; }, 0)) + '개 역' + (reg ? ' · ' + esc(reg) : '') + '</small></h3>' + regBar +
    (main.length ? '<ol class="seq" style="--lc:' + esc(l.color) + '">' + main.map(item).join('') + '</ol>' : '') +
    brs.map(function (b) { return '<p class="brh">갈래 노선</p><ol class="seq br" style="--lc:' + esc(l.color) + '">' + b.map(item).join('') + '</ol>'; }).join('');
  if (reg) { setVB(bbox(allS.filter(inReg), .1)); box.querySelectorAll('.st.on').forEach(function (g) { if (!inReg(g.dataset.s)) g.classList.remove('on'); }); }
}
$('#cityTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-c]'); if (b) setCity(+b.dataset.c); });
$('#lineChips').addEventListener('click', function (e) { var b = e.target.closest('button[data-l]'); if (!b) return; if (+b.dataset.l === line) { line = -1; box.classList.remove('sel'); setCity(DATA.cities.indexOf(city)); } else setLine(+b.dataset.l); });
box.addEventListener('click', function (e) {
  var g = e.target.closest('.st'); if (g) { location.href = '/station/' + encodeURIComponent(g.dataset.s) + '/'; return; }
  var p = e.target.closest('.ln'); if (p) setLine(+p.dataset.l);
});
$('#lineList').addEventListener('click', function (e) { var b = e.target.closest('.regs button'); if (!b || line < 0) return; setLine.reg = b.dataset.r; setLine(line); });
$('#lineAll').addEventListener('click', function () { if (city) { box.classList.remove('sel'); setCity(DATA.cities.indexOf(city)); } });
addEventListener('resize', function () { if (VB) setVB(VB, true); });
})();
