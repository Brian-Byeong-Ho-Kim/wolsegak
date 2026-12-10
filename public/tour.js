// 월세각 사용법 안내 — 메뉴를 처음 열 때 한 번만 3단계 말풍선을 띄운다.
// WsgTour.define(key, steps)  steps: [{ el: 'CSS 선택자', title, text }]
// WsgTour.auto(key)  처음이면 보여 주기 · WsgTour.start(key)  다시 보기(? 버튼)
(function () {
  var tours = {}, cur = null, KEY = 'wsg-tour:';
  var css = document.createElement('style');
  css.textContent = [
    '#wtour{position:fixed;inset:0;z-index:4000;pointer-events:none}',
    '#wtour .spot{position:fixed;border-radius:14px;box-shadow:0 0 0 9999px rgba(31,26,23,.55);transition:all .25s ease;pointer-events:none}',
    '#wtour .tip{position:fixed;width:min(320px,calc(100vw - 24px));background:#fff;color:#1f1a17;border-radius:16px;padding:16px 16px 12px;box-shadow:0 18px 40px -12px rgba(0,0,0,.45);pointer-events:auto;font:14px/1.6 var(--font,system-ui,sans-serif);transition:top .25s ease,left .25s ease}',
    '#wtour .wstep{font-size:12px;font-weight:700;color:var(--brand,#ff6b3d);margin-bottom:2px}',
    '#wtour b.t{display:block;font-size:16px;margin-bottom:4px}',
    '#wtour .wrow{display:flex;align-items:center;gap:8px;margin-top:12px}',
    '#wtour .wrow .sp{flex:1}',
    '#wtour .tip button{font:inherit;font-weight:700;border-radius:10px;padding:8px 14px;cursor:pointer;border:0}',
    '#wtour .next{background:var(--brand,#ff6b3d);color:#fff}',
    '#wtour .skip{background:transparent;color:var(--sub,#6d635c);padding:8px 4px}',
    '#wtour .more{font-size:13px;color:var(--brand-ink,#c2410c)}',
    '.tourBtn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;border:1.5px solid var(--line,#efe3da);background:#fff;color:var(--sub,#6d635c);font:700 15px/1 var(--font,system-ui,sans-serif);cursor:pointer;vertical-align:middle;flex:none}',
    '#wnudge{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom));z-index:3900;display:flex;align-items:center;gap:8px;background:#1f1a17;color:#fff;border-radius:999px;padding:8px 8px 8px 16px;font:600 14px/1.2 var(--font,system-ui),sans-serif;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);transition:opacity .4s}#wnudge.out{opacity:0}@media(min-width:1024px){#wnudge{left:24px;transform:none}}#wnudge button{border:0;border-radius:999px;font:inherit;cursor:pointer}#wnudge .go{background:#ff6b3d;color:#fff;padding:7px 14px}#wnudge .no{background:transparent;color:#d6d3d1;padding:6px 8px}',
    '.tourBtn:hover{border-color:var(--brand,#ff6b3d);color:var(--brand,#ff6b3d)}'
  ].join('');
  document.head.appendChild(css);

  function seen(k) { try { return localStorage.getItem(KEY + k) === '1'; } catch (e) { return true; } }
  function mark(k) { try { localStorage.setItem(KEY + k, '1'); } catch (e) {} }
  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }

  function close() {
    if (!cur) return;
    mark(cur.key); mark('any');
    var w = document.getElementById('wtour'); if (w) w.remove();
    removeEventListener('resize', place); removeEventListener('scroll', place, true);
    cur = null;
  }
  function place() {
    if (!cur) return;
    var s = cur.steps[cur.i], el = document.querySelector(s.el), w = document.getElementById('wtour');
    if (!w || !el) return;
    var r = el.getBoundingClientRect(), pad = 6, spot = w.querySelector('.spot'), tip = w.querySelector('.tip');
    spot.style.left = (r.left - pad) + 'px'; spot.style.top = (r.top - pad) + 'px';
    spot.style.width = (r.width + pad * 2) + 'px'; spot.style.height = (r.height + pad * 2) + 'px';
    var tw = tip.offsetWidth, th = tip.offsetHeight, vw = innerWidth, vh = innerHeight;
    var left = Math.min(vw - tw - 12, Math.max(12, r.left + r.width / 2 - tw / 2));
    var top = r.bottom + 14 + th < vh ? r.bottom + 14 : r.top - 14 - th;
    if (top < 12) top = Math.min(vh - th - 12, Math.max(12, r.top + 12));
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  function show() {
    // 지금 화면에 없는 단계는 건너뛴다
    while (cur.i < cur.steps.length && !visible(document.querySelector(cur.steps[cur.i].el))) cur.i++;
    if (cur.i >= cur.steps.length) { close(); return; }
    var s = cur.steps[cur.i], el = document.querySelector(s.el), n = cur.steps.length, last = cur.i === n - 1;
    var w = document.getElementById('wtour');
    if (!w) {
      w = document.createElement('div'); w.id = 'wtour';
      w.innerHTML = '<div class="spot"></div><div class="tip" role="dialog" aria-modal="false" aria-live="polite"></div>';
      document.body.appendChild(w);
      addEventListener('resize', place); addEventListener('scroll', place, true);
    }
    var tip = w.querySelector('.tip');
    tip.innerHTML = '<div class="wstep">사용법 ' + (cur.i + 1) + ' / ' + n + '</div><b class="t"></b><div class="x"></div>' +
      '<div class="wrow">' + (last ? '<a class="more" href="/guide/how/' + (cur.anchor ? '#' + cur.anchor : '') + '">자세한 사용법</a>' : '<button type="button" class="skip">건너뛰기</button>') +
      '<span class="sp"></span><button type="button" class="next">' + (last ? '시작하기' : '다음') + '</button></div>';
    tip.querySelector('.t').textContent = s.title;
    tip.querySelector('.x').textContent = s.text;
    var sk = tip.querySelector('.skip'); if (sk) sk.onclick = close;
    tip.querySelector('.next').onclick = function () { cur.i++; cur.i >= n ? close() : show(); };
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    place(); setTimeout(place, 350);
    tip.querySelector('.next').focus({ preventScroll: true });
  }
  function start(k) {
    var t = tours[k]; if (!t) return;
    if (cur) { var w = document.getElementById('wtour'); if (w) w.remove(); }
    cur = { key: k, steps: t.steps, anchor: t.anchor, i: 0 };
    show();
  }
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur) close(); });
  window.WsgTour = {
    define: function (k, steps, anchor) { tours[k] = { steps: steps, anchor: anchor || k }; },
    start: start,
    // 처음 방문: 화면을 덮지 않고, 아래에 작은 「사용법 보기」 알림만 한 번 띄운다. 한 번 닫거나 보면 사이트 전체에서 다시 안 뜬다(탭 바꿔도).
    auto: function (k, delay) {
      if (seen('any') || !tours[k]) return;
      setTimeout(function () {
        if (cur || seen('any') || document.getElementById('wnudge')) return;
        var n = document.createElement('div'); n.id = 'wnudge'; n.setAttribute('role', 'status');
        n.innerHTML = '<span>처음이세요? 30초 사용법</span><button type="button" class="go">보기</button><button type="button" class="no" aria-label="닫기">✕</button>';
        var done = function () { mark('any'); n.remove(); };
        n.querySelector('.go').onclick = function () { done(); start(k); };
        n.querySelector('.no').onclick = done;
        document.body.appendChild(n);
        setTimeout(function () { if (n.isConnected) { n.classList.add('out'); setTimeout(function () { n.remove(); }, 400); } }, 12000);
      }, delay || 1500);
    },
    // 「?」 버튼: 누르면 지금 화면 안내를 다시 보여 준다
    button: function (getKey, label) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'tourBtn'; b.textContent = '?';
      b.title = label || '사용법 보기'; b.setAttribute('aria-label', label || '사용법 보기');
      b.onclick = function () { start(typeof getKey === 'function' ? getKey() : getKey); };
      return b;
    }
  };
})();
