// 학교·역·동네 페이지의 「여기 살아본 사람들」 (동네 리뷰)
// <section id="rv" data-sgg="11620" data-dong="신림동" data-stn="신림역" data-place="신림동">…<div class="rvb"></div></section>
(function () {
'use strict';
var box = document.getElementById('rv'); if (!box) return;
var body = box.querySelector('.rvb');
var D = box.dataset, MIN = 3, LIKED = {}; try { LIKED = JSON.parse(localStorage.getItem('wsg-liked') || '{}'); } catch (e) {}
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
css.textContent += '#rv .rvlike{background:#fff;border:1px solid #efe3da;border-radius:999px;padding:3px 10px;font:inherit;font-size:12.5px;cursor:pointer;color:#1f1a17}#rv .rvlike.on{background:#fff1e8;border-color:#ffb38f;color:#c2410c;font-weight:700}'
  + '#rv .rvb2{display:inline-block;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 8px;background:#f5f5f4;color:#57534e}#rv .rvb2.ev{background:#fef3c7;color:#92400e}'
  + '#rv .qa{margin-top:18px;padding-top:14px;border-top:2px solid #efe3da}#rv .qa h3{font-size:15.5px;margin:0 0 6px}#rv .qi{border-top:1px solid #efe3da;padding:10px 0}#rv .qi .qb{font-weight:700;font-size:14.5px}#rv .qi .qb:before{content:"Q. ";color:#ff6b3d}'
  + '#rv .qi .an{margin:6px 0 0 14px;font-size:14px;padding-left:10px;border-left:3px solid #ffe2d1}#rv .qi .an small,#rv .qi .qm{color:#6d635c;font-size:12px}#rv .qf{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}#rv .qf select{flex:0 0 auto;max-width:40%}#rv .qf input,#rv .qf select{font:inherit;font-size:15px;padding:9px 10px;border:1.5px solid #efe3da;border-radius:10px;flex:1;min-width:0;background:#fff}'
  + '#rv .qf button,#rv .rvalert{font:inherit;font-weight:700;font-size:14px;border:0;border-radius:10px;padding:9px 14px;background:#1f1a17;color:#fff;cursor:pointer}#rv .rvalert{background:#fff;color:#1f1a17;border:1.5px solid #1f1a17;margin:12px 0 0 8px}'
  + '#rv .qmsg{font-size:12.5px;color:#c2410c;margin:6px 0 0;min-height:1em}#rv .ansbtn{background:none;border:0;color:#c2410c;font:inherit;font-size:12.5px;cursor:pointer;padding:0;margin-left:6px}#rv .hide{display:none!important}#rv .xbtn{background:none;border:0;color:#a8a29e;font:inherit;font-size:12px;cursor:pointer;padding:0;margin-left:6px}';
document.head.appendChild(css);

var p = new URLSearchParams();
if (D.sgg) p.set('sgg', D.sgg); if (D.dong) p.set('dong', D.dong); if (D.stn) p.set('stn', D.stn);
var w = new URLSearchParams(p); w.set('back', location.pathname); w.set('from', 'page');
var cta = '<a class="rvcta" href="/review/?' + w.toString() + '">✍️ 살아 봤다면 30초 리뷰 남기기</a><button type="button" class="rvalert" id="rvAlert">🔔 이 지역 새 리뷰·방 알림 받기</button><p class="qmsg" id="rvAlertMsg"></p>';

function item(r) {
  var price = r.rent > 0 ? '보증금 ' + won(r.dep) + ' / 월세 ' + r.rent + '만원' : '전세 ' + won(r.dep) + '만원';
  var h = [KIND[r.kind] || '', HT[r.htype] || ''].filter(Boolean).join(' ');
  var badges = (r.author_n >= 2 ? '<span class="rvb2">리뷰 ' + r.author_n + '개 쓴 사람</span>' : '') + (r.event ? '<span class="rvb2 ev">이벤트 참여 리뷰</span>' : '');
  return '<div class="rvi"><div class="rvh"><b>' + esc(r.dong) + ' 거주</b>' + badges + '<span>' + esc(h) + '</span><span>' + esc(r.year) + '년 계약</span><span>' + esc(price) + (r.fee != null ? ' + 관리비 ' + r.fee + '만원' : '') + '</span></div>'
    + (r.good ? '<p class="g">' + esc(r.good) + '</p>' : '') + (r.bad ? '<p class="b">' + esc(r.bad) + '</p>' : '')
    + '<div class="rvr"><span>가격 ' + stars(r.r_value) + '</span><span>조용함 ' + stars(r.r_quiet) + '</span><span>관리 ' + stars(r.r_care) + '</span><button type="button" class="rvlike' + (LIKED[r.id] ? ' on' : '') + '" data-like="' + r.id + '">👍 도움돼요 ' + (r.helpful || 0) + '</button><button type="button" class="rvrep" data-id="' + r.id + '">신고</button></div>'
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

function post(u, o) { return fetch(u, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }).then(function (r) { return r.json().then(function (j) { j._s = r.status; return j; }); }); }
var here = location.pathname + location.search;
function loginLink(t) { return t + ' <a href="/api/auth/kakao?next=' + encodeURIComponent(here) + '">카카오로 로그인</a> · <a href="/?login=1&next=' + encodeURIComponent(here) + '">이메일로 로그인</a>'; }
box.addEventListener('click', function (e) {
  var b = e.target.closest('.rvrep');
  if (b) {
    var why = prompt('신고 이유를 적어 주세요 (예: 연락처·광고, 비방, 주소 노출)'); if (why == null) return;
    post('/api/reviews', { report: +b.dataset.id, reason: why.slice(0, 100) }).then(function () { b.textContent = '신고됨'; b.disabled = true; });
    return;
  }
  var l = e.target.closest('[data-like]');
  if (l) {
    post('/api/reviews', { like: +l.dataset.like }).then(function (j) {
      if (!j.ok) { alert(j.error || '누르지 못했어요'); return; }
      if (j.liked) LIKED[l.dataset.like] = 1; else delete LIKED[l.dataset.like];
      try { localStorage.setItem('wsg-liked', JSON.stringify(LIKED)); } catch (er) {}
      l.classList.toggle('on', !!j.liked); l.textContent = '👍 도움돼요 ' + j.helpful;
    });
    return;
  }
  if (e.target.id === 'rvAlert') {
    var m = document.getElementById('rvAlertMsg');
    post('/api/alerts', { kind: 'area', sgg: D.sgg, reviews: true }).then(function (j) {
      if (j._s === 401) { m.innerHTML = loginLink('로그인하면 알림을 받을 수 있어요.'); return; }
      if (!j.ok) { m.textContent = j.error || '신청하지 못했어요'; return; }
      m.innerHTML = '신청했어요. 이 지역에 새 리뷰나 방 글이 올라오면 이메일로 알려 드려요. <a href="/me/">알림 관리</a>';
      try { fetch('/api/visits', { method: 'POST', body: JSON.stringify({ k: 'cm', l: 'area_create' }) }); } catch (er) {}
    });
    return;
  }
  var ab = e.target.closest('.ansbtn');
  if (ab) { var f = ab.closest('.qi').querySelector('.af'); f.classList.toggle('hide'); var i = f.querySelector('input'); if (i) i.focus(); return; }
  var xb = e.target.closest('.xbtn');
  if (xb) { if (!confirm('지울까요?')) return; fetch('/api/questions?kind=' + xb.dataset.k + '&id=' + xb.dataset.id, { method: 'DELETE', credentials: 'same-origin' }).then(loadQA); return; }
  var qr = e.target.closest('.qrep');
  if (qr) { var w2 = prompt('신고 이유를 적어 주세요'); if (w2 == null) return; post('/api/questions', { report: { kind: qr.dataset.k, id: +qr.dataset.id }, reason: w2.slice(0, 100) }).then(function () { qr.textContent = '신고됨'; qr.disabled = true; }); }
});

// ── 동네 질문·답변
var qa = document.createElement('div'); qa.className = 'qa';
qa.innerHTML = '<h3>💬 이 동네 살아본 분께 질문</h3><p style="font-size:13px;color:#6d635c;margin:0">질문을 남기면 이 동네 리뷰를 쓴 사람들에게 메일로 전해 드려요. 연락처·주소는 적지 말아 주세요.</p><div id="qList"></div>'
  + '<form class="qf" id="qForm">' + (D.dong ? '' : '<select id="qDong" aria-label="동네"><option value="">동네</option></select>') + '<input id="qBody" maxlength="300" placeholder="예: 밤에 골목 어두운가요? 언덕 심한가요?"><button type="submit">질문하기</button></form><p class="qmsg" id="qMsg"></p>';
box.appendChild(qa);
var QLOGIN = false;
if (!D.dong) fetch('/data/index.json').then(function (r) { return r.json(); }).then(function (x) {
  var s = x.sgg.find(function (g) { return g.code === D.sgg; }); if (!s) return;
  document.getElementById('qDong').innerHTML = '<option value="">동네</option>' + (s.d || []).slice().sort(function (a, b) { return a.localeCompare(b, 'ko'); }).map(function (d) { return '<option>' + esc(d) + '</option>'; }).join('');
});
function loadQA() {
  var p2 = new URLSearchParams({ sgg: D.sgg }); if (D.dong) p2.set('dong', D.dong);
  fetch('/api/questions?' + p2.toString(), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
    QLOGIN = !!j.login;
    var list = j.list || [];
    document.getElementById('qList').innerHTML = list.length ? list.map(function (q) {
      return '<div class="qi"><div class="qb">' + esc(q.body) + '</div><div class="qm">' + (D.dong ? '' : esc(q.dong) + ' · ') + esc(q.created) + ' <button type="button" class="ansbtn">답변하기</button>' + (q.mine ? '<button type="button" class="xbtn" data-k="q" data-id="' + q.id + '">지우기</button>' : '<button type="button" class="xbtn qrep" data-k="q" data-id="' + q.id + '">신고</button>') + '</div>'
        + q.answers.map(function (a) { return '<div class="an">' + esc(a.body) + '<br><small>' + (a.lived ? '이 동네 리뷰를 쓴 사람 · ' : '') + esc(a.created) + '</small>' + (a.mine ? '<button type="button" class="xbtn" data-k="a" data-id="' + a.id + '">지우기</button>' : '<button type="button" class="xbtn qrep" data-k="a" data-id="' + a.id + '">신고</button>') + '</div>'; }).join('')
        + '<form class="qf af hide" data-q="' + q.id + '"><input maxlength="300" placeholder="살아 본 경험으로 답해 주세요"><button type="submit">답변</button></form></div>';
    }).join('') : '<p style="font-size:13.5px;color:#6d635c;margin:8px 0 0">아직 질문이 없어요.</p>';
  }).catch(function () {});
}
loadQA();
qa.addEventListener('submit', function (e) {
  e.preventDefault();
  var f = e.target, m = document.getElementById('qMsg');
  if (!QLOGIN) { m.innerHTML = loginLink('로그인하면 질문·답변을 쓸 수 있어요.'); return; }
  if (f.id === 'qForm') {
    var dong = D.dong || (document.getElementById('qDong') || {}).value, body = document.getElementById('qBody').value.trim();
    if (!dong) { m.textContent = '동네를 골라 주세요'; return; }
    if (body.length < 5) { m.textContent = '5자 이상 적어 주세요'; return; }
    post('/api/questions', { sgg: D.sgg, dong: dong, body: body, page: location.pathname }).then(function (j) {
      if (!j.ok) { m.textContent = j.error || '올리지 못했어요'; return; }
      document.getElementById('qBody').value = ''; m.textContent = j.asked ? '질문을 올리고, 이 동네 리뷰를 쓴 ' + j.asked + '명에게 전했어요.' : '질문을 올렸어요. 답이 달리면 메일로 알려 드려요.';
      try { fetch('/api/visits', { method: 'POST', body: JSON.stringify({ k: 'cm', l: 'question_create' }) }); } catch (er) {}
      loadQA();
    });
  } else {
    var inp = f.querySelector('input'), t2 = inp.value.trim();
    if (t2.length < 5) { m.textContent = '5자 이상 적어 주세요'; return; }
    post('/api/questions', { answer: +f.dataset.q, body: t2, page: location.pathname }).then(function (j) {
      if (!j.ok) { m.textContent = j.error || '올리지 못했어요'; return; }
      m.textContent = '답변을 올렸어요. 고마워요!';
      try { fetch('/api/visits', { method: 'POST', body: JSON.stringify({ k: 'cm', l: 'answer_create' }) }); } catch (er) {}
      loadQA();
    });
  }
});
})();
