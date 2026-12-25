// 동네 리뷰 쓰기 (/review/?sgg=11620&dong=신림동&stn=신림역&back=/station/신림역/)
(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
var TAGS = ['역 가까움', '버스 편함', '학교 가까움', '편의점·마트 가까움', '밤길 밝음', '조용함', '언덕 있음', '채광 좋음', '수압 좋음', '방음 약함', '곰팡이·결로', '벌레', '주차 어려움', '외풍·추움', '집주인 친절', '수리 늦음'];
var DRAFT = 'wsg-review-draft';
var q = new URLSearchParams(location.search);
var SGG = [], ST = [], cur = null, stars = {};
var back = /^\/(?!\/)[^\s\\]*$/.test(q.get('back') || '') ? q.get('back') : '';

function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function msg(t, bad) { var m = $('#msg'); m.textContent = t || ''; m.classList.toggle('err', !!bad); }
function num(id) { var v = $(id).value.replace(/[,\s]/g, '').replace(/만원?$/, ''); return v === '' ? null : +v; }

// 계약 연도
var Y = new Date().getFullYear();
$('#year').innerHTML = '<option value="">골라 주세요</option>' + Array.from({ length: 9 }, function (_, i) { return Y - i; }).map(function (y) { return '<option>' + y + '</option>'; }).join('') + '<option value="' + (Y - 9) + '">' + (Y - 9) + '년 이전</option>';
// 별점
$$('.stars').forEach(function (row) {
  var k = row.dataset.k;
  row.querySelector('.s').innerHTML = [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-n="' + n + '" aria-label="' + n + '점">★</button>'; }).join('');
  row.addEventListener('click', function (e) { var b = e.target.closest('button[data-n]'); if (!b) return; stars[k] = +b.dataset.n; paintStars(); save(); });
});
function paintStars() { $$('.stars').forEach(function (row) { var v = stars[row.dataset.k] || 0; row.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.dataset.n <= v); b.setAttribute('aria-pressed', +b.dataset.n === v); }); }); }
// 태그
$('#tags').innerHTML = TAGS.map(function (t) { return '<button type="button" class="chip" aria-pressed="false" data-v="' + esc(t) + '">' + esc(t) + '</button>'; }).join('');
$('#tags').addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  var on = b.getAttribute('aria-pressed') !== 'true';
  if (on && $$('#tags [aria-pressed=true]').length >= 6) { msg('태그는 6개까지 고를 수 있어요', true); return; }
  b.setAttribute('aria-pressed', on); msg(''); save();
});
// 한 개만 고르는 버튼 묶음
['#kind', '#htype'].forEach(function (id) {
  $(id).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; $$(id + ' button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); save(); });
});
function pick(id) { var b = $(id + ' [aria-pressed=true]'); return b ? b.dataset.v : ''; }
function setPick(id, v) { $$(id + ' button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.v === v); }); }
['good', 'bad'].forEach(function (k) { $('#' + k).addEventListener('input', function () { $('#' + k + 'N').textContent = this.value.length + '/100'; save(); }); });
['#dep', '#rent', '#fee', '#year', '#dong', '#stnQ'].forEach(function (id) { $(id).addEventListener('change', save); });

// 시·군·구 → 동네·역
function setSgg(s, dong) {
  cur = s;
  if (!s) { $('#dong').disabled = true; $('#dong').innerHTML = '<option value="">시·군·구를 먼저 골라 주세요</option>'; return; }
  $('#sggQ').value = s.name;
  var ds = (s.d || []).slice().sort(function (a, b) { return a.localeCompare(b, 'ko'); });
  $('#dong').disabled = false;
  $('#dong').innerHTML = '<option value="">동네를 골라 주세요</option>' + ds.map(function (d) { return '<option' + (d === dong ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('');
  $('#stnList').innerHTML = ST.filter(function (x) { return x.sgg === s.code; }).map(function (x) { return '<option value="' + esc(x.n) + '">'; }).join('');
}
$('#sggQ').addEventListener('input', function () {
  var v = this.value.trim().replace(/\s+/g, ' ');
  var hit = SGG.find(function (s) { return s.name === v; }) || (v.length >= 2 ? SGG.filter(function (s) { return s.name.indexOf(v) >= 0; }) : []);
  if (Array.isArray(hit)) hit = hit.length === 1 ? hit[0] : null;
  if (hit && hit !== cur) { setSgg(hit); save(); }
});

// 임시 저장 (로그인하러 갔다 와도 그대로)
function collect() {
  var st = $('#stnQ').value.trim(), stn = ST.find(function (x) { return x.n === st || x.n === st + '역'; });
  return {
    sgg: cur ? cur.code : '', dong: $('#dong').value, stn: stn ? stn.slug : '', stnName: st,
    kind: pick('#kind'), htype: pick('#htype'), dep: num('#dep'), rent: num('#rent'), fee: $('#fee').value.trim() === '' ? '' : num('#fee'),
    year: $('#year').value, r_value: stars.r_value, r_quiet: stars.r_quiet, r_care: stars.r_care,
    tags: $$('#tags [aria-pressed=true]').map(function (b) { return b.dataset.v; }), good: $('#good').value.trim(), bad: $('#bad').value.trim(),
  };
}
function save() { try { window.dispatchEvent(new CustomEvent('rv-place', { detail: { sgg: cur ? cur.code : '', name: cur ? cur.name : '', dong: $('#dong').value } })); } catch (e) {} try { localStorage.setItem(DRAFT, JSON.stringify(collect())); } catch (e) {} }
function restore(o) {
  if (!o) return;
  if (o.sgg) { var s = SGG.find(function (x) { return x.code === o.sgg; }); if (s) setSgg(s, o.dong); }
  if (o.stnName) $('#stnQ').value = o.stnName;
  if (o.kind) setPick('#kind', o.kind); if (o.htype) setPick('#htype', o.htype);
  ['dep', 'rent', 'fee'].forEach(function (k) { if (o[k] != null && o[k] !== '') $('#' + k).value = o[k]; });
  if (o.year) $('#year').value = o.year;
  ['r_value', 'r_quiet', 'r_care'].forEach(function (k) { if (o[k]) stars[k] = o[k]; }); paintStars();
  (o.tags || []).forEach(function (t) { var b = $('#tags [data-v="' + t.replace(/"/g, '') + '"]'); if (b) b.setAttribute('aria-pressed', 'true'); });
  ['good', 'bad'].forEach(function (k) { if (o[k]) { $('#' + k).value = o[k]; $('#' + k + 'N').textContent = o[k].length + '/100'; } });
}

// 로그인 버튼: 지금 주소로 돌아오게
var here = location.pathname + location.search;
$('#kakaoLogin').href = '/api/auth/kakao?next=' + encodeURIComponent(here);
$('#mailLogin').href = '/?login=1&next=' + encodeURIComponent(here);
var ME = null;
function needLogin() { $('#loginBox').classList.remove('hide'); $('#loginBox').scrollIntoView({ behavior: 'smooth', block: 'start' }); }

Promise.all([
  fetch('/data/index.json').then(function (r) { return r.json(); }),
  fetch('/data/stations.json').then(function (r) { return r.json(); }).catch(function () { return { list: [] }; }),
  fetch('/api/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return {}; }),
]).then(function (x) {
  SGG = x[0].sgg; ST = x[1].list || []; ME = x[2] && x[2].user;
  $('#sggList').innerHTML = SGG.map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join('');
  var draft = null; try { draft = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) {}
  var qs = q.get('sgg');
  if (draft && (!qs || draft.sgg === qs)) restore(draft);
  if (qs && (!draft || draft.sgg !== qs)) { var s = SGG.find(function (x) { return x.code === qs; }); if (s) setSgg(s, q.get('dong') || ''); }
  var qst = q.get('stn'); if (qst && !$('#stnQ').value) { var t = ST.find(function (x) { return x.slug === qst; }); if (t) $('#stnQ').value = t.n; }
  ['dep', 'rent', 'fee'].forEach(function (k) { var v = q.get(k); if (v && /^\d+$/.test(v) && !$('#' + k).value) $('#' + k).value = v; });
  if (!ME) $('#loginBox').classList.remove('hide');
  if (cur) save();   // 지도를 고른 동네로
});

$('#f').addEventListener('submit', function (e) {
  e.preventDefault();
  var o = collect();
  if (!o.sgg) return msg('시·군·구를 목록에서 골라 주세요', true), $('#sggQ').focus();
  if (!o.dong) return msg('동네를 골라 주세요', true), $('#dong').focus();
  if (o.dep == null || o.rent == null || isNaN(o.dep) || isNaN(o.rent)) return msg('보증금과 월세를 만원 단위로 적어 주세요 (전세면 월세 0)', true), $(o.dep == null ? '#dep' : '#rent').focus();
  if (!o.year) return msg('계약한 해를 골라 주세요', true), $('#year').focus();
  if (!o.r_value || !o.r_quiet || !o.r_care) return msg('별점 3개를 모두 골라 주세요', true);
  if (!o.good && !o.bad) return msg('좋았던 점이나 아쉬운 점을 한 줄 적어 주세요', true), $('#good').focus();
  save();
  if (!ME) { msg('로그인하면 바로 올릴 수 있어요. 적은 내용은 그대로 남아 있어요.', true); return needLogin(); }
  $('#go').disabled = true; msg('올리는 중…');
  fetch('/api/reviews', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) })
    .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
    .then(function (x) {
      $('#go').disabled = false;
      if (x.s === 401) { ME = null; msg('로그인이 필요해요', true); return needLogin(); }
      if (!x.j.ok) { msg(x.j.error || '올리지 못했어요. 잠시 뒤 다시 시도해 주세요', true); if (x.j.field) $('#' + x.j.field).focus(); return; }
      try { localStorage.removeItem(DRAFT); } catch (e) {}
      $('#f').classList.add('hide'); $('#loginBox').classList.add('hide'); $('#done').classList.remove('hide');
      if (back) { $('#backLink').href = back; $('#backLink').textContent = '보던 페이지로 돌아가기'; }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    })
    .catch(function () { $('#go').disabled = false; msg('연결이 불안정해요. 잠시 뒤 다시 시도해 주세요', true); });
});
fetch('/api/reviews?event=1').then(function (r) { return r.json(); }).then(function (j) { var e = j.event; if (!e) return; $('#evText').textContent = e.from.slice(5).replace('-', '/') + '~' + e.to.slice(5).replace('-', '/') + ' · ' + (e.text || '기간 안에 리뷰를 쓰면 참여돼요'); $('#evBox').classList.remove('hide'); }).catch(function () {});
window.__rvPick = function (code, dong, stay) { var s = SGG.find(function (x) { return x.code === code; }); if (!s) return false; if ((s.d || []).length && s.d.indexOf(dong) < 0) return false; setSgg(s, dong); save(); if (!stay) $('#f').scrollIntoView({ behavior: 'smooth', block: 'start' }); return true; };
$('#again').addEventListener('click', function () { location.href = '/review/'; });
})();
