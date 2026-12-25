// 학교·역·동네 페이지의 「여기 살아본 사람들」 (동네 리뷰)
// <section id="rv" data-sgg="11620" data-dong="신림동" data-stn="신림역" data-place="신림동">…<div class="rvb"></div></section>
(function () {
'use strict';
var box = document.getElementById('rv'); if (!box) return;
var body = box.querySelector('.rvb');
var D = box.dataset, MIN = 3;
var KIND = { one: '원룸', two: '투룸+' }, HT = { villa: '빌라', off: '오피스텔', house: '단독·다가구', etc: '' };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function won(m) { m = Math.round(m); return m >= 10000 ? Math.floor(m / 10000) + '억' + (m % 10000 ? ' ' + (m % 10000).toLocaleString() : '') : m.toLocaleString(); }
function stars(v) { var n = Math.round(v || 0); return '<span class="rvs" aria-label="5점 중 ' + (v || 0) + '점">' + '★★★★★'.slice(0, n) + '<i>' + '★★★★★'.slice(0, 5 - n) + '</i></span>'; }
var css = document.createElement('style');
css.textContent = '#rv .rvsum{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:10px 0}#rv .rvk{background:#fff8f3;border-radius:12px;padding:10px 12px}#rv .rvk small{display:block;color:#6d635c;font-size:12px}#rv .rvk b{font-size:17px}'
  + '#rv .rvs{color:#f59e0b;letter-spacing:1px;font-size:14px}#rv .rvs i{color:#e7ded7;font-style:normal}'
  + '#rv .rvtags{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 12px}#rv .rvtags span{font-size:12.5px;background:#fff;border:1px solid #efe3da;border-radius:999px;padding:3px 10px}#rv .rvtags em{font-style:normal;color:#6d635c;margin-left:3px}'
  + '#rv .rvi{border-top:1px solid #efe3da;padding:12px 0}#rv .rvh{font-size:13px;color:#6d635c;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}#rv .rvh b{color:#1f1a17;font-size:14px}'
  + '#rv .rvi p{margin:6px 0 0;font-size:14.5px;line-height:1.55}#rv .rvi .g:before{content:"👍 "}#rv .rvi .b:before{content:"👎 "}#rv .rvr{display:flex;gap:12px;font-size:12.5px;color:#6d635c;margin-top:4px;flex-wrap:wrap}'
  + '#rv .rvrep{background:none;border:0;color:#a8a29e;font:inherit;font-size:12px;cursor:pointer;padding:0;margin-left:auto}#rv .rvcta{display:inline-block;margin-top:12px;background:#ff6b3d;color:#fff;font-weight:700;text-decoration:none;border-radius:12px;padding:11px 16px}'
  + '#rv .rvmore{background:#fff;border:1.5px solid #efe3da;border-radius:10px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;margin-top:8px}#rv .rvnote{font-size:12.5px;color:#6d635c;margin:8px 0 0}';
document.head.appendChild(css);

var p = new URLSearchParams();
if (D.sgg) p.set('sgg', D.sgg); if (D.dong) p.set('dong', D.dong); if (D.stn) p.set('stn', D.stn);
var w = new URLSearchParams(p); w.set('back', location.pathname); w.set('from', 'page');
var cta = '<a class="rvcta" href="/review/?' + w.toString() + '">✍️ 살아 봤다면 30초 리뷰 남기기</a>';

function item(r) {
  var price = r.rent > 0 ? '보증금 ' + won(r.dep) + ' / 월세 ' + r.rent + '만원' : '전세 ' + won(r.dep) + '만원';
  var h = [KIND[r.kind] || '', HT[r.htype] || ''].filter(Boolean).join(' ');
  return '<div class="rvi"><div class="rvh"><b>' + esc(r.dong) + ' 거주</b><span>' + esc(h) + '</span><span>' + esc(r.year) + '년 계약</span><span>' + esc(price) + (r.fee != null ? ' + 관리비 ' + r.fee + '만원' : '') + '</span></div>'
    + (r.good ? '<p class="g">' + esc(r.good) + '</p>' : '') + (r.bad ? '<p class="b">' + esc(r.bad) + '</p>' : '')
    + '<div class="rvr"><span>가격 ' + stars(r.r_value) + '</span><span>조용함 ' + stars(r.r_quiet) + '</span><span>관리 ' + stars(r.r_care) + '</span><button type="button" class="rvrep" data-id="' + r.id + '">신고</button></div>'
    + (r.tags && r.tags.length ? '<div class="rvtags" style="margin:6px 0 0">' + r.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' : '') + '</div>';
}
fetch('/api/reviews?' + p.toString()).then(function (r) { return r.json(); }).then(function (j) {
  var n = j.n || 0;
  if (n < (j.min || MIN)) {
    body.innerHTML = '<p class="rvnote">' + (n ? '리뷰가 ' + n + '개 모였어요. ' + (j.min || MIN) + '개가 모이면 보여 드려요.' : '아직 리뷰가 없어요. 이 동네에 살아 봤다면 첫 리뷰를 남겨 주세요.') + ' 실거래에 없는 <b>관리비·소음·집주인 대응</b>을 다음 사람에게 알려 줄 수 있어요.</p>' + cta;
    return;
  }
  var s = j.summary || {};
  var list = j.list || [];
  body.innerHTML = '<div class="rvsum">'
    + '<div class="rvk"><small>가격 대비 만족</small><b>' + (s.value || '-') + '</b> ' + stars(s.value) + '</div>'
    + '<div class="rvk"><small>조용함</small><b>' + (s.quiet || '-') + '</b> ' + stars(s.quiet) + '</div>'
    + '<div class="rvk"><small>관리·집주인</small><b>' + (s.care || '-') + '</b> ' + stars(s.care) + '</div>'
    + (s.fee != null ? '<div class="rvk"><small>실제 관리비 중간값 (' + s.feeN + '명)</small><b>' + s.fee + '만원</b></div>' : '')
    + '</div>' + (s.tags && s.tags.length ? '<div class="rvtags">' + s.tags.map(function (t) { return '<span>' + esc(t.t) + '<em>' + t.n + '</em></span>'; }).join('') + '</div>' : '')
    + '<div class="rvl">' + list.slice(0, 5).map(item).join('') + '</div>'
    + (list.length > 5 ? '<button type="button" class="rvmore">리뷰 더 보기 (' + (list.length - 5) + '개)</button>' : '')
    + '<p class="rvnote">살아 본 사람이 직접 남긴 리뷰 ' + n + '개예요. 개인 경험이라 집마다 다를 수 있어요.</p>' + cta;
  var more = body.querySelector('.rvmore');
  if (more) more.addEventListener('click', function () { body.querySelector('.rvl').innerHTML = list.map(item).join(''); more.remove(); });
}).catch(function () { body.innerHTML = cta; });

body.addEventListener('click', function (e) {
  var b = e.target.closest('.rvrep'); if (!b) return;
  var why = prompt('신고 이유를 적어 주세요 (예: 연락처·광고, 비방, 주소 노출)');
  if (why == null) return;
  fetch('/api/reviews', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ report: +b.dataset.id, reason: why.slice(0, 100) }) })
    .then(function () { b.textContent = '신고됨'; b.disabled = true; });
});
})();
