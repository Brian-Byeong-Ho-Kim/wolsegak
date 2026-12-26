// 「방 넘겨요」 게시판: 목록(/rooms/) · 글쓰기(/rooms/new/) · 글 보기(/rooms/view/?id=)
(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
var q = new URLSearchParams(location.search);
var OPTS = ['에어컨', '냉장고', '세탁기', '인덕션·가스레인지', '전자레인지', '침대', '책상', '옷장', '신발장', '와이파이', '엘리베이터', '주차', '베란다', '반려동물 가능', '전입신고 가능'];
var SIZE = { one: '원룸', onehalf: '1.5룸', two: '투룸', three: '쓰리룸+' }, HT = { villa: '빌라', off: '오피스텔', house: '단독·다가구', apt: '아파트', etc: '' };
var KIND = { succ: '계약 승계', short: '단기 양도' };
var PILOT = /^(11|28|41)/;
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function won(m) { m = Math.round(m); return m >= 10000 ? Math.floor(m / 10000) + '억' + (m % 10000 ? ' ' + (m % 10000).toLocaleString() : '') + '만' : m.toLocaleString() + '만'; }
function price(r) { return (r.rent > 0 ? '보증금 ' + won(r.dep) + ' / 월세 ' + r.rent + '만' : '전세 ' + won(r.dep)) + (r.fee != null ? ' · 관리비 ' + r.fee + '만' : ''); }
function md(s) { if (!s) return ''; var p = s.split('-'); return +p[1] + '월' + (p[2] ? ' ' + +p[2] + '일' : ''); }
function ymLabel(s) { if (!s) return ''; var p = s.split('-'); return p[0].slice(2) + '년 ' + +p[1] + '월'; }
function period(r) { return r.kind === 'short' ? md(r.move_in) + ' ~ ' + md(r.short_to) : md(r.move_in) + ' 입주 · ' + ymLabel(r.lease_end) + '까지 계약'; }
function getJSON(u) { return fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.json(); }); }
var SG = {};
function sggName(c) { return SG[c] ? SG[c].name.split(' ').slice(1).join(' ') : ''; }
function idx() { return getJSON('/data/index.json').then(function (x) { x.sgg.forEach(function (s) { SG[s.code] = s; }); return x; }); }
function sggOptions(x) { $('#sggList').innerHTML = x.sgg.filter(function (s) { return PILOT.test(s.code); }).map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join(''); }
function findSgg(v) {
  v = (v || '').trim().replace(/\s+/g, ' '); if (!v) return null;
  var all = Object.keys(SG).map(function (k) { return SG[k]; }).filter(function (s) { return PILOT.test(s.code); });
  var hit = all.find(function (s) { return s.name === v; }); if (hit) return hit;
  var m = v.length >= 2 ? all.filter(function (s) { return s.name.indexOf(v) >= 0; }) : [];
  return m.length === 1 ? m[0] : null;
}
var page = (document.querySelector('[data-page]') || {}).dataset; page = page && page.page;

// ================= 목록 =================
if (page === 'list') {
  var st = { sgg: q.get('sgg') || '', kind: q.get('kind') || '', univ: q.get('univ') || '', off: 0 };
  var card = function (r) {
    var ph = r.photos ? ' style="background-image:url(/rooms/photo/?id=' + r.id + '&i=0)"' : '';
    return '<a class="room" href="/rooms/view/?id=' + r.id + '"><div class="ph"' + ph + '>' + (r.photos ? '' : '🏠') + '</div><div class="t">'
      + '<span class="badge ' + r.kind + '">' + KIND[r.kind] + '</span><b>' + esc(r.title) + '</b><div class="p">' + esc(price(r)) + '</div>'
      + '<small>' + esc(sggName(r.sgg) + ' ' + r.dong) + (r.univ ? ' · ' + esc(r.univ) : '') + (r.stn ? ' · ' + esc(r.stn) : '') + '</small>'
      + '<small>' + esc([SIZE[r.size], HT[r.htype], r.area ? r.area + '평' : '', r.floor ? r.floor + (/층|지하|옥탑/.test(r.floor) ? '' : '층') : ''].filter(Boolean).join(' · ')) + ' · ' + esc(period(r)) + '</small></div></a>';
  };
  var load = function (append) {
    var p = new URLSearchParams(); if (st.sgg) p.set('sgg', st.sgg); if (st.kind) p.set('kind', st.kind); if (st.univ) p.set('univ', st.univ); if (st.off) p.set('offset', st.off);
    getJSON('/api/rooms?' + p.toString()).then(function (j) {
      var html = (j.list || []).map(card).join('');
      if (append) $('#list').insertAdjacentHTML('beforeend', html);
      else $('#list').innerHTML = html || '<p class="empty">아직 올라온 방이 없어요. 계약 기간이 남은 방을 넘겨야 한다면 첫 글을 올려 주세요.</p>';
      $('#more').classList.toggle('hide', !j.more);
    }).catch(function () { $('#list').innerHTML = '<p class="empty">불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>'; });
    var u = new URLSearchParams(); if (st.sgg) u.set('sgg', st.sgg); if (st.kind) u.set('kind', st.kind); if (st.univ) u.set('univ', st.univ);
    try { history.replaceState(null, '', '/rooms/' + (u.toString() ? '?' + u.toString() : '')); } catch (e) {}
  };
  idx().then(function (x) {
    sggOptions(x);
    if (st.sgg && SG[st.sgg]) $('#sggQ').value = SG[st.sgg].name;
    if (st.univ) $('#univNote').innerHTML = esc(st.univ) + ' 근처 글만 보고 있어요. <a href="#" id="clearU">전체 보기</a>';
    $$('#kindTabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === st.kind); });
    load();
  });
  $('#sggQ').addEventListener('change', function () { var s = findSgg(this.value); st.sgg = s ? s.code : ''; if (s) this.value = s.name; st.off = 0; load(); });
  $('#sggQ').addEventListener('input', function () { if (!this.value.trim() && st.sgg) { st.sgg = ''; st.off = 0; load(); } });
  $('#kindTabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; st.kind = b.dataset.k; st.off = 0; $$('#kindTabs button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); load(); });
  $('#more').addEventListener('click', function () { st.off += 30; load(true); });
  document.addEventListener('click', function (e) { if (e.target.id === 'clearU') { e.preventDefault(); st.univ = ''; $('#univNote').textContent = ''; load(); } });
  var cm = function (l) { try { fetch('/api/visits', { method: 'POST', body: JSON.stringify({ k: 'cm', l: l }) }); } catch (e) {} };
  $('#wGo').addEventListener('click', function () {
    var s = findSgg($('#wSgg').value), m = $('#wMsg'), here = location.pathname + location.search;
    var say = function (h, bad) { m.innerHTML = h; m.classList.toggle('err', !!bad); };
    if (!s) return say('지역(시·군·구)을 목록에서 골라 주세요', true);
    var o = { kind: 'room', sgg: s.code, room_kind: $('#wKind').value, max_dep: $('#wDep').value.replace(/\D/g, ''), max_rent: $('#wRent').value.replace(/\D/g, ''), move_to: $('#wTo').value };
    if (st.univ) o.univ = st.univ;
    fetch('/api/alerts', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) })
      .then(function (r) { return r.json().then(function (j) { j._s = r.status; return j; }); })
      .then(function (j) {
        if (j._s === 401) return say('로그인하면 알림을 받을 수 있어요. <a href="/api/auth/kakao?next=' + encodeURIComponent(here) + '">카카오로 로그인</a> · <a href="/?login=1&next=' + encodeURIComponent(here) + '">이메일로 로그인</a>', true);
        if (!j.ok) return say(esc(j.error || '신청하지 못했어요'), true);
        say('신청했어요! 조건에 맞는 방이 올라오면 메일로 알려 드려요. 알림은 <a href="/me/">마이페이지</a>에서 바꾸거나 끌 수 있어요.');
        cm('want_create');
      });
  });
  var syncW = function () { if (st.sgg && SG[st.sgg] && !$('#wSgg').value) $('#wSgg').value = SG[st.sgg].name; };
  setTimeout(syncW, 800); $('#sggQ').addEventListener('change', function () { $('#wSgg').value = ''; syncW(); });
  var w = new URLSearchParams(); if (st.sgg) w.set('sgg', st.sgg); if (st.univ) w.set('univ', st.univ);
  if (w.toString()) $('#writeBtn').href = '/rooms/new/?' + w.toString();
}

// ================= 글쓰기 =================
if (page === 'new') {
  var DRAFT = 'wsg-room-draft', cur = null, UNIV = [], ST = [], photos = [], ME = null;
  var msg = function (t, bad) { var m = $('#msg'); m.textContent = t || ''; m.classList.toggle('err', !!bad); };
  var pick = function (id) { var b = $(id + ' [aria-pressed=true]'); return b ? b.dataset.v : ''; };
  var setPick = function (id, v) { $$(id + ' button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.v === v); }); };
  $('#opts').innerHTML = OPTS.map(function (o) { return '<button type="button" class="chip" aria-pressed="false" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('');
  $('#opts').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); save(); } });
  ['#kind', '#size', '#htype'].forEach(function (id) { $(id).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; setPick(id, b.dataset.v); if (id === '#kind') kindUI(); save(); }); });
  function kindUI() {
    var k = pick('#kind');
    $('#leaseBox').classList.toggle('hide', k !== 'succ'); $('#shortBox').classList.toggle('hide', k !== 'short');
    $('#kindHint').textContent = k === 'short' ? '방학·교환학생 기간처럼 잠깐 비는 방을, 집주인 동의를 받고 빌려줘요.' : '남은 계약을 넘기고, 새 세입자가 집주인과 새로 계약해요.';
    $('#landlordTxt').innerHTML = k === 'short' ? '<b>집주인에게 단기 양도(전대) 동의를 받았어요.</b> 동의 없이 빌려주면 계약이 해지될 수 있어요.' : '<b>집주인에게 새 세입자와 계약할 수 있는지 확인했어요.</b>';
  }
  function setSgg(s, dong) {
    cur = s;
    if (!s) { $('#dong').disabled = true; $('#dong').innerHTML = '<option value="">시·군·구를 먼저 골라 주세요</option>'; return; }
    $('#sggQ').value = s.name;
    $('#dong').disabled = false;
    $('#dong').innerHTML = '<option value="">동네를 골라 주세요</option>' + (s.d || []).slice().sort(function (a, b) { return a.localeCompare(b, 'ko'); }).map(function (d) { return '<option' + (d === dong ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('');
    var us = UNIV.filter(function (u) { return u.sgg === s.code; });
    $('#univ').innerHTML = '<option value="">없음</option>' + us.map(function (u) { return '<option>' + esc(u.name) + '</option>'; }).join('');
    $('#stnList').innerHTML = ST.filter(function (x) { return x.sgg === s.code; }).map(function (x) { return '<option value="' + esc(x.n) + '">'; }).join('');
    getJSON('/api/rooms/seekers?sgg=' + s.code).then(function (j) { $('#seekNote').textContent = j.seekers ? '🔔 ' + sggName(s.code) + '에서 방을 찾는 사람 ' + j.seekers + '명이 알림을 기다리고 있어요. 올리면 조건이 맞는 사람에게 바로 알려 드려요.' : ''; }).catch(function () {});
  }
  $('#sggQ').addEventListener('input', function () { var s = findSgg(this.value); if (s && s !== cur) { setSgg(s); save(); } });
  $('#title').addEventListener('input', function () { $('#titleN').textContent = this.value.length + '/40'; });
  ['#dong', '#univ', '#stnQ', '#area', '#floor', '#dep', '#rent', '#fee', '#move_in', '#lease_end', '#short_to', '#title', '#body', '#contact'].forEach(function (id) { $(id).addEventListener('change', save); });
  function num(id) { var v = $(id).value.replace(/[,\s]/g, '').replace(/만원?$|평$/, ''); return v === '' ? null : +v; }
  function collect() {
    var sn = $('#stnQ').value.trim(), stn = ST.find(function (x) { return x.n === sn || x.n === sn + '역'; });
    return {
      kind: pick('#kind'), sgg: cur ? cur.code : '', dong: $('#dong').value, univ: $('#univ').value, stn: stn ? stn.slug : '', stnName: sn,
      size: pick('#size'), htype: pick('#htype'), area: $('#area').value.trim() === '' ? '' : num('#area'), floor: $('#floor').value.trim(),
      dep: num('#dep'), rent: num('#rent'), fee: $('#fee').value.trim() === '' ? '' : num('#fee'),
      move_in: $('#move_in').value, lease_end: $('#lease_end').value, short_to: $('#short_to').value,
      opts: $$('#opts [aria-pressed=true]').map(function (b) { return b.dataset.v; }),
      title: $('#title').value.trim(), body: $('#body').value, contact: $('#contact').value.trim(), landlord_ok: $('#landlord_ok').checked,
    };
  }
  function save() { try { var o = collect(); localStorage.setItem(DRAFT, JSON.stringify(o)); } catch (e) {} }
  function restore(o) {
    if (!o) return;
    if (o.kind) setPick('#kind', o.kind);
    if (o.sgg && SG[o.sgg]) setSgg(SG[o.sgg], o.dong);
    if (o.univ) $('#univ').value = o.univ; if (o.stnName) $('#stnQ').value = o.stnName;
    if (o.size) setPick('#size', o.size); if (o.htype) setPick('#htype', o.htype);
    ['area', 'floor', 'dep', 'rent', 'fee', 'move_in', 'lease_end', 'short_to', 'title', 'body', 'contact'].forEach(function (k) { if (o[k] != null && o[k] !== '') $('#' + k).value = o[k]; });
    (o.opts || []).forEach(function (t) { var b = $('#opts [data-v="' + t.replace(/"/g, '') + '"]'); if (b) b.setAttribute('aria-pressed', 'true'); });
    $('#titleN').textContent = $('#title').value.length + '/40';
  }
  // 사진: 긴 변 1280px JPEG로 다시 저장 → 위치 정보(EXIF) 없이 올라감
  function shrink(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        var qv = 0.82, out = c.toDataURL('image/jpeg', qv);
        while (out.length * 0.75 > 380 * 1024 && qv > 0.4) { qv -= 0.1; out = c.toDataURL('image/jpeg', qv); }
        res(out);
      };
      img.onerror = function () { URL.revokeObjectURL(u); rej(); };
      img.src = u;
    });
  }
  function paintThumbs() { $('#thumbs').innerHTML = photos.map(function (p, i) { return '<div style="background-image:url(' + p + ')"><button type="button" data-i="' + i + '" aria-label="사진 빼기">✕</button></div>'; }).join(''); }
  $('#photoIn').addEventListener('change', function () {
    var files = [].slice.call(this.files || []).slice(0, 5 - photos.length); this.value = '';
    if (!files.length) { msg('사진은 5장까지 올릴 수 있어요', true); return; }
    msg('사진 준비 중…');
    Promise.all(files.map(function (f) { return shrink(f).catch(function () { return null; }); })).then(function (a) { a.forEach(function (x) { if (x) photos.push(x); }); paintThumbs(); msg(''); });
  });
  $('#thumbs').addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (b) { photos.splice(+b.dataset.i, 1); paintThumbs(); } });

  var here = location.pathname + location.search;
  $('#kakaoLogin').href = '/api/auth/kakao?next=' + encodeURIComponent(here);
  $('#mailLogin').href = '/?login=1&next=' + encodeURIComponent(here);
  $('#move_in').min = new Date().toISOString().slice(0, 10);
  Promise.all([idx(), getJSON('/data/stations.json').catch(function () { return { list: [] }; }), getJSON('/api/me').catch(function () { return {}; })]).then(function (x) {
    sggOptions(x[0]); UNIV = x[0].univ || []; ST = x[1].list || []; ME = x[2] && x[2].user;
    var dr = null; try { dr = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) {}
    restore(dr);
    if (!cur && q.get('sgg') && SG[q.get('sgg')] && PILOT.test(q.get('sgg'))) setSgg(SG[q.get('sgg')]);
    if (q.get('univ') && !$('#univ').value) $('#univ').value = q.get('univ');
    kindUI();
    if (!ME) $('#loginBox').classList.remove('hide');
  });
  $('#f').addEventListener('submit', function (e) {
    e.preventDefault();
    var o = collect(), V = function (t, id) { msg(t, true); if (id) $(id).focus(); };
    if (!o.sgg) return V('시·군·구를 목록에서 골라 주세요 (서울·인천·경기)', '#sggQ');
    if (!o.dong) return V('동네를 골라 주세요', '#dong');
    if (o.dep == null || o.rent == null || isNaN(o.dep) || isNaN(o.rent)) return V('보증금과 월세를 만원 단위로 적어 주세요 (전세면 월세 0)', o.dep == null ? '#dep' : '#rent');
    if (!o.move_in) return V('입주 가능일을 골라 주세요', '#move_in');
    if (o.kind === 'succ' && !o.lease_end) return V('계약 끝나는 달을 골라 주세요', '#lease_end');
    if (o.kind === 'short' && (!o.short_to || o.short_to <= o.move_in)) return V('단기 양도 끝나는 날을 입주일 뒤로 골라 주세요', '#short_to');
    if (o.title.length < 4) return V('제목을 4자 이상 적어 주세요', '#title');
    if (!/^https:\/\/open\.kakao\.com\/o\/[A-Za-z0-9]{4,20}$/.test(o.contact)) return V('카카오 오픈채팅 링크(https://open.kakao.com/o/…)를 넣어 주세요', '#contact');
    if (!o.landlord_ok) return V(o.kind === 'short' ? '집주인 동의를 받아야 단기 양도를 올릴 수 있어요' : '집주인에게 새 세입자와 계약할 수 있는지 먼저 확인해 주세요', '#landlord_ok');
    if (!$('#agree').checked) return V('개인 직거래 안내에 체크해 주세요', '#agree');
    save();
    if (!ME) { $('#loginBox').classList.remove('hide'); $('#loginBox').scrollIntoView({ behavior: 'smooth' }); return msg('로그인하면 바로 올릴 수 있어요. 적은 내용은 남아 있어요(사진은 다시 골라 주세요).', true); }
    o.photos = photos;
    $('#go').disabled = true; msg('올리는 중…');
    fetch('/api/rooms', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        $('#go').disabled = false;
        if (x.s === 401) { ME = null; $('#loginBox').classList.remove('hide'); return msg('로그인이 필요해요', true); }
        if (!x.j.ok) { msg(x.j.error || '올리지 못했어요', true); if (x.j.field && $('#' + x.j.field)) $('#' + x.j.field).focus(); return; }
        try { localStorage.removeItem(DRAFT); } catch (e) {}
        location.href = '/rooms/view/?id=' + x.j.id + '&new=1';
      }).catch(function () { $('#go').disabled = false; msg('연결이 불안정해요. 잠시 뒤 다시 시도해 주세요', true); });
  });
}

// ================= 글 보기 =================
if (page === 'view') {
  var box = $('#room'), id = q.get('id');
  var med = function (a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };
  // 같은 동네·비슷한 크기 실거래와 「환산 월세(보증금 연 6%)」로 비교
  var verdict = function (r) {
    if (!(r.rent > 0)) return Promise.resolve('');
    return getJSON('/data/sgg/' + r.sgg + '.json').then(function (d) {
      var big = r.size === 'two' || r.size === 'three' || (r.area && r.area > 7.5);
      var ok = function (x) { return x[0] !== 3 && x[4] > 0 && x[8] !== 2 && (big ? x[2] > 23 && x[2] <= 60 : x[2] <= 23); };
      var di = (d.dongs || []).indexOf(r.dong), rows = d.rows.filter(function (x) { return ok(x) && x[1] === di; }), where = r.dong;
      if (rows.length < 20) { rows = d.rows.filter(ok); where = sggName(r.sgg) + ' 전체'; }
      if (rows.length < 20) return '';
      var cv = function (dep, rent) { return rent + dep * 0.06 / 12; };
      var m = med(rows.map(function (x) { return cv(x[3], x[4]); })), mine = cv(r.dep, r.rent), ratio = mine / m;
      var cls = ratio <= 0.9 ? 'g' : ratio >= 1.1 ? 'r' : '', lab = ratio <= 0.9 ? '싼 편' : ratio >= 1.1 ? '비싼 편' : '적정';
      var mr = med(rows.map(function (x) { return x[4]; }));
      var jp = new URLSearchParams({ s: r.sgg, d: r.dong, m: 'wolse', ar: big ? '23-36,36-60' : '0-23', dep: r.dep, rent: r.rent }); if (r.fee != null) jp.set('fee', r.fee);
      return '<div class="verdict ' + cls + '">월세각 판정 <b class="v">' + lab + '</b><br>' + esc(where) + ' ' + (big ? '투룸형' : '원룸형') + ' 신규 월세 ' + rows.length.toLocaleString() + '건과 비교했어요. 보증금을 연 6%로 월세에 더한 환산 월세가 이 방은 <b>' + Math.round(mine) + '만원</b>, 동네 중간은 <b>' + Math.round(m) + '만원</b>이에요(월세만 보면 중간 ' + Math.round(mr) + '만원). <a href="/?' + jp.toString() + '">자세히 판정하기 →</a></div>';
    }).catch(function () { return ''; });
  };
  if (!id) box.innerHTML = '<p class="empty">글 번호가 없어요. <a href="/rooms/">목록으로</a></p>';
  else Promise.all([idx(), fetch('/api/rooms/item?id=' + encodeURIComponent(id), { credentials: 'same-origin' }).then(function (r) { return r.json(); })]).then(function (x) {
    var j = x[1], r = j.room;
    if (!r) { box.innerHTML = '<p class="empty">' + esc(j.error || '글을 찾지 못했어요') + ' <a href="/rooms/">목록으로</a></p>'; return; }
    document.title = r.title + ' | 방 넘겨요 · 월세각';
    var expired = r.expires < j.now, closed = r.status === 'done' || expired;
    var gal = r.photos ? '<div class="gal">' + Array.from({ length: r.photos }, function (_, i) { return '<img src="/rooms/photo/?id=' + r.id + '&i=' + i + '" alt="방 사진 ' + (i + 1) + '" loading="lazy">'; }).join('') + '</div>' : '';
    var opts = (r.opts || '').split(',').filter(Boolean);
    var contact = closed ? '<p class="empty" style="margin-top:12px">' + (r.status === 'done' ? '거래가 끝난 글이에요.' + (j.mine ? ' 새 집 입주 준비는 <a href="/checklist/">입주 체크리스트</a>에서 챙겨 보세요.' : '') : '게시 기간(30일)이 지난 글이에요.') + '</p>'
      : r.contact ? '<a class="contact" href="' + esc(r.contact) + '" target="_blank" rel="noopener nofollow">💬 카카오 오픈채팅으로 문의하기</a><p class="hint">문의할 때도 보증금·계약금은 집주인과 계약할 때만 내세요.</p>'
      : '<a class="contact" href="/api/auth/kakao?next=' + encodeURIComponent(location.pathname + location.search) + '">로그인하고 연락처 보기</a><p class="hint">연락처는 로그인한 사람에게만 보여요. <a href="/?login=1&next=' + encodeURIComponent(location.pathname + location.search) + '">이메일로 로그인</a></p>';
    var mine = j.mine ? '<div class="mine" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><b>내 글 관리</b> <small style="color:var(--sub)">조회 ' + (r.views || 0) + ' · ' + (expired ? '기간 지남' : new Date(r.expires).toLocaleDateString('ko-KR') + '까지 게시') + '</small><div class="acts">'
      + (r.status !== 'done' ? '<button class="btn" data-a="done">거래 완료</button>' : '') + '<button class="btn ghost" data-a="renew">30일 연장</button><button class="btn danger" data-a="delete">지우기</button></div></div>' : '';
    box.innerHTML = (q.get('new') ? '<p class="msg" style="margin:0 0 10px">올렸어요! 아래 「내 글 관리」에서 거래 완료·연장·삭제를 할 수 있어요.</p>' : '')
      + gal + '<span class="badge ' + r.kind + '">' + KIND[r.kind] + '</span>' + (closed ? '<span class="badge done">' + (r.status === 'done' ? '거래 완료' : '기간 지남') + '</span>' : '')
      + '<h2 style="font-size:20px;margin:6px 0 2px">' + esc(r.title) + '</h2><p class="desc" style="margin:0">' + esc(sggName(r.sgg) + ' ' + r.dong) + (r.univ ? ' · ' + esc(r.univ) + ' 근처' : '') + ' · ' + new Date(r.created).toLocaleDateString('ko-KR') + ' 올림</p>'
      + '<dl class="kv"><dt>가격</dt><dd>' + esc(price(r)) + '</dd><dt>기간</dt><dd>' + esc(period(r)) + '</dd><dt>방</dt><dd>' + esc([SIZE[r.size], HT[r.htype], r.area ? r.area + '평' : '', r.floor ? r.floor + (/층|지하|옥탑/.test(r.floor) ? '' : '층') : ''].filter(Boolean).join(' · ')) + '</dd>'
      + (r.stn ? '<dt>가까운 역</dt><dd>' + esc(r.stn) + '</dd>' : '') + (opts.length ? '<dt>옵션</dt><dd>' + esc(opts.join(', ')) + '</dd>' : '')
      + '<dt>집주인</dt><dd>' + (r.kind === 'short' ? '단기 양도 동의 받음(글쓴이 확인)' : '새 세입자와 계약 가능(글쓴이 확인)') + '</dd></dl>'
      + '<div id="vd"></div>' + (r.body ? '<div class="body">' + esc(r.body) + '</div>' : '') + contact
      + (closed ? '' : '<div class="actions" style="margin-top:10px"><button class="btn ghost" type="button" id="shareBtn" style="flex:1">🔗 공유하기</button>' + (j.mine ? '<button class="btn ghost" type="button" id="etaBtn" style="flex:1">📋 에브리타임용 글 복사</button>' : '') + '</div><p class="hint" id="shareMsg"></p>')
      + (j.mine && j.seekers ? '<p class="hint" style="color:var(--brand-ink);font-weight:600">🔔 ' + esc(sggName(r.sgg)) + '에서 방을 찾는 사람이 ' + j.seekers + '명 있어요. 조건이 맞는 사람에게는 올리자마자 알림을 보냈어요.</p>' : '')
      + (j.mine ? '<p class="hint">에브리타임 양도 게시판·학교 단톡방에도 링크를 올리면 더 빨리 연락이 와요. 링크를 붙이면 제목·가격·사진이 미리보기로 보여요.</p>' : '') + mine
      + '<p style="margin:14px 0 0;font-size:13px"><a href="/rooms/?sgg=' + r.sgg + '">' + esc(sggName(r.sgg)) + ' 다른 방 보기</a> · <a href="/review/?sgg=' + r.sgg + '&dong=' + encodeURIComponent(r.dong) + '">이 동네 리뷰 남기기</a>' + (j.mine ? '' : ' · <button type="button" id="rep" style="background:none;border:0;color:#a8a29e;font:inherit;cursor:pointer;padding:0">신고</button>') + '</p>';
    verdict(r).then(function (h) { $('#vd').innerHTML = h; });
    var cm = function (l) { try { fetch('/api/visits', { method: 'POST', body: JSON.stringify({ k: 'cm', l: l }) }); } catch (e) {} };
    var link = location.origin + '/rooms/view/?id=' + r.id + '&from=share';
    var copy = function (txt, done) { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(done).catch(function () { prompt('아래 내용을 복사하세요', txt); }); };
    var sb = $('#shareBtn'); if (sb) sb.addEventListener('click', function () {
      var data = { title: r.title + ' · 방 넘겨요', text: sggName(r.sgg) + ' ' + r.dong + ' · ' + price(r), url: link };
      if (navigator.share) navigator.share(data).then(function () { cm('room_share_native'); }).catch(function () {});
      else copy(link, function () { $('#shareMsg').textContent = '링크를 복사했어요. 카톡·에브리타임에 붙여 넣으세요.'; cm('room_share_copy'); });
    });
    var eb = $('#etaBtn'); if (eb) eb.addEventListener('click', function () {
      var txt = '[' + KIND[r.kind] + '] ' + r.title + '\n' + sggName(r.sgg) + ' ' + r.dong + (r.univ ? ' · ' + r.univ + ' 근처' : '') + '\n' + price(r) + '\n' + period(r) + '\n' + [SIZE[r.size], HT[r.htype], r.area ? r.area + '평' : ''].filter(Boolean).join(' · ') + '\n\n사진·위치·문의: ' + link.replace('from=share', 'from=everytime');
      copy(txt, function () { $('#shareMsg').textContent = '복사했어요. 에브리타임 양도 게시판에 붙여 넣으세요.'; cm('room_text_copy'); });
    });
    var ct = box.querySelector('a.contact[target]'); if (ct) ct.addEventListener('click', function () { cm('room_contact'); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]');
      if (b) {
        if (b.dataset.a === 'delete' && !confirm('이 글을 지울까요? 되돌릴 수 없어요.')) return;
        fetch('/api/rooms/action', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: r.id, action: b.dataset.a }) })
          .then(function (x) { return x.json(); }).then(function (k) { if (!k.ok) return alert(k.error || '처리하지 못했어요'); location.href = b.dataset.a === 'delete' ? '/rooms/' : '/rooms/view/?id=' + r.id; });
      }
      if (e.target.id === 'rep') {
        var why = prompt('신고 이유를 적어 주세요 (예: 중개업소 글, 가짜 매물, 선입금 요구)'); if (why == null) return;
        fetch('/api/rooms/report', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: r.id, reason: why.slice(0, 100) }) }).then(function () { e.target.textContent = '신고됨'; e.target.disabled = true; });
      }
    });
  });
}
})();
