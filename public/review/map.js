// 동네 리뷰 쓰기 화면의 지도: 리뷰가 모인 동네(개수)와 지금 고른 동네를 보여 준다.
// 동네 위치는 카카오 주소 검색으로 그때그때 찾고 저장하지 않는다(카카오 정책).
(function () {
'use strict';
var KEY = '6c67906fb926c31e6e09524a74d819c6';
var box = document.getElementById('rmap'), pop = document.getElementById('rpop'); if (!box) return;
var map = null, geocoder = null, marks = {}, cur = null, SG = {}, LIST = [];
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function loadKakao() {
  return new Promise(function (res, rej) {
    if (window.kakao && kakao.maps && kakao.maps.Map) return res();
    var s = document.createElement('script');
    s.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KEY + '&autoload=false&libraries=services';
    s.onload = function () { kakao.maps.load(res); }; s.onerror = rej; document.head.appendChild(s);
  });
}
var GC = {};
function locate(code, dong) {
  var k = code + '|' + dong; if (GC[k]) return GC[k];
  var name = (SG[code] || '') + ' ' + dong;
  return (GC[k] = new Promise(function (res) {
    geocoder.addressSearch(name, function (r, st) { res(st === kakao.maps.services.Status.OK && r[0] ? new kakao.maps.LatLng(+r[0].y, +r[0].x) : null); });
  }));
}
function stars(v) { var n = Math.round(v || 0); return '<span style="color:#f59e0b">' + '★★★★★'.slice(0, n) + '</span><span style="color:#e7ded7">' + '★★★★★'.slice(0, 5 - n) + '</span>'; }
function show(r) {
  var g = (SG[r.sgg] || '').split(' ').slice(1).join(' ') || SG[r.sgg] || '';
  var head = '<b style="font-size:15px">' + esc(g + ' ' + r.dong) + '</b> <span style="color:#6d635c;font-size:13px">리뷰 ' + (r.n || 0) + '개</span>';
  var body = r.n >= 3 && r.v != null ? '<div style="font-size:13.5px;margin-top:6px">가격 대비 ' + stars(r.v) + ' ' + r.v + ' · 조용함 ' + stars(r.qq) + ' ' + r.qq + ' · 관리 ' + stars(r.c) + ' ' + r.c + '</div><div id="rpopList" style="font-size:13.5px;margin-top:6px;color:#3f3a36">리뷰 불러오는 중…</div>'
    : '<div style="font-size:13px;color:#6d635c;margin-top:6px">' + (r.n ? '리뷰가 3개 모이면 내용이 보여요.' : '아직 리뷰가 없어요. 첫 리뷰를 남겨 주세요.') + '</div>';
  pop.innerHTML = head + body + '<div style="margin-top:10px"><button type="button" id="rpopWrite" style="font:inherit;font-weight:700;border:0;border-radius:10px;padding:9px 14px;background:#ff6b3d;color:#fff;cursor:pointer">이 동네 리뷰 쓰기</button></div>';
  pop.classList.remove('hide');
  document.getElementById('rpopWrite').onclick = function () { if (window.__rvPick) window.__rvPick(r.sgg, r.dong); };
  if (r.n >= 3) fetch('/api/reviews?sgg=' + r.sgg + '&dong=' + encodeURIComponent(r.dong)).then(function (x) { return x.json(); }).then(function (j) {
    var el = document.getElementById('rpopList'); if (!el) return;
    el.innerHTML = (j.list || []).slice(0, 3).map(function (v) { return '<div style="padding:4px 0;border-top:1px dashed #efe3da">' + (v.good ? '👍 ' + esc(v.good) + ' ' : '') + (v.bad ? '👎 ' + esc(v.bad) : '') + (v.fee != null ? ' <span style="color:#6d635c">(관리비 ' + v.fee + '만)</span>' : '') + '</div>'; }).join('') || '';
  }).catch(function () {});
}
function bubble(r) {
  var el = document.createElement('button'); el.type = 'button';
  el.style.cssText = 'font:700 13px/1 Pretendard,sans-serif;border:2px solid #fff;border-radius:999px;padding:6px 9px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25);color:#fff;background:' + (r.n >= 3 ? '#ff6b3d' : '#a8a29e');
  el.textContent = r.dong + ' ' + r.n;
  el.onclick = function () { show(r); };
  return el;
}
Promise.all([loadKakao(), fetch('/data/index.json').then(function (r) { return r.json(); }), fetch('/api/reviews?map=1').then(function (r) { return r.json(); }).catch(function () { return { list: [] }; })]).then(function (x) {
  x[1].sgg.forEach(function (s) { SG[s.code] = s.name; });
  LIST = x[2].list || [];
  map = new kakao.maps.Map(box, { center: new kakao.maps.LatLng(37.54, 126.99), level: 8 });
  map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
  geocoder = new kakao.maps.services.Geocoder();
  if (!LIST.length) document.getElementById('mapNote').textContent = '아직 리뷰가 모인 동네가 없어요. 살았던 곳을 지도에서 누르거나 주소·건물 이름으로 찾으면 동네가 자동으로 골라져요. 주소는 동네를 찾는 데만 쓰고 저장하지 않아요.';
  var b = new kakao.maps.LatLngBounds(), got = 0;
  Promise.all(LIST.slice(0, 200).map(function (r) {
    return locate(r.sgg, r.dong).then(function (p) {
      if (!p) return;
      var o = new kakao.maps.CustomOverlay({ position: p, content: bubble(r), yAnchor: 1, clickable: true, zIndex: r.n });
      o.setMap(map); marks[r.sgg + '|' + r.dong] = o; b.extend(p); got++;
    });
  })).then(function () { if (got > 1 && !cur) map.setBounds(b, 30, 30, 30, 30); else if (got === 1 && !cur) map.setCenter(b.getSouthWest()); });
  addEventListener('resize', function () { map.relayout(); });
  // 지도를 누르면 그 자리의 동네(법정동)를 아래 칸에 넣는다
  kakao.maps.event.addListener(map, 'click', function (e) { pickAt(e.latLng, ''); });
  if (window.__rvLast) focus(window.__rvLast);
}).catch(function () { box.innerHTML = '<p style="padding:16px;color:#6d635c;font-size:13px">지도를 불러오지 못했어요.</p>'; });

// 좌표 → 법정동 → 아래 칸 선택
var amsg = document.getElementById('addrMsg');
function say(t) { if (amsg) amsg.textContent = t || ''; }
function pickAt(ll, label) {
  geocoder.coord2RegionCode(ll.getLng(), ll.getLat(), function (r, st) {
    if (st !== kakao.maps.services.Status.OK) return say('그 위치의 동네를 찾지 못했어요. 조금 옮겨서 다시 눌러 보세요.');
    var b = r.find(function (x) { return x.region_type === 'B'; }); if (!b) return say('그 위치의 동네를 찾지 못했어요.');
    var code = b.code.slice(0, 5), cands = [b.region_3depth_name + (b.region_4depth_name ? ' ' + b.region_4depth_name : ''), b.region_3depth_name, b.region_4depth_name].filter(Boolean);
    var ok = false, dong = '';
    for (var i = 0; i < cands.length && !ok; i++) { dong = cands[i]; ok = window.__rvPick && window.__rvPick(code, dong, true); }
    if (!ok) return say((label ? label + ' · ' : '') + b.address_name + ' 은(는) 아직 월세각 실거래 자료가 없는 동네라 고를 수 없어요.');
    if (!pin) pin = new kakao.maps.Marker({ position: ll }); else pin.setPosition(ll);
    pin.setMap(map);
    say('📍 ' + b.address_name + ' — 아래 칸에 동네를 넣었어요. 나머지를 채워 주세요.');
  });
}
var af = document.getElementById('addrForm');
if (af) af.addEventListener('submit', function (e) {
  e.preventDefault();
  var q = document.getElementById('addrQ').value.trim(); if (!q || !geocoder) return;
  var go = function (y, x, label) { var ll = new kakao.maps.LatLng(+y, +x); map.setLevel(4); map.panTo(ll); pickAt(ll, label); };
  geocoder.addressSearch(q, function (r, st) {
    if (st === kakao.maps.services.Status.OK && r[0]) return go(r[0].y, r[0].x, r[0].address_name);
    new kakao.maps.services.Places().keywordSearch(q, function (p, s2) {
      if (s2 === kakao.maps.services.Status.OK && p[0]) return go(p[0].y, p[0].x, p[0].place_name);
      say('찾지 못했어요. 동 이름이나 도로명 주소로 다시 찾아보세요.');
    });
  });
});

// 아래 칸에서 고른 동네로 지도 이동
var pin = null;
function focus(d) {
  window.__rvLast = d;
  if (!map || !d.sgg) return;
  if (!d.dong) { geocoder.addressSearch(SG[d.sgg] || d.name, function (r, st) { if (st === kakao.maps.services.Status.OK && r[0]) { map.setLevel(7); map.panTo(new kakao.maps.LatLng(+r[0].y, +r[0].x)); } }); return; }
  cur = d;
  locate(d.sgg, d.dong).then(function (p) {
    if (!p) return;
    if (!pin) pin = new kakao.maps.Marker({ position: p }); else pin.setPosition(p);
    pin.setMap(map); map.setLevel(5); map.panTo(p);
    var r = LIST.find(function (x) { return x.sgg === d.sgg && x.dong === d.dong; }) || { sgg: d.sgg, dong: d.dong, n: 0 };
    show(r);
  });
}
var last = '';
addEventListener('rv-place', function (e) { var k = e.detail.sgg + '|' + e.detail.dong; if (k === last) return; last = k; focus(e.detail); });
})();
