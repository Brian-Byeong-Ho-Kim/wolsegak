// 어느 페이지에서든 화면 위에 붙어 있는 「홈 · 마이페이지」 바
// 자기 상단 메뉴(.topr)가 있는 페이지(메인·학교별)에는 붙이지 않는다 — 상단 바가 두 줄이 되지 않게
(function () {
  if (document.getElementById('myBar') || /^\/me\//.test(location.pathname) || document.querySelector('.topr')) return;
  if (!document.querySelector('link[href^="/ds.css"]')) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/ds.css?v=2'; document.head.appendChild(l);
  }
  var css = document.createElement('style');
  css.textContent = '#myBar{position:sticky;top:0;z-index:1000;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;background:rgba(255,248,243,.94);backdrop-filter:blur(6px);border-bottom:1px solid var(--line,#efe3da)}#myBar a{display:inline-flex;align-items:center;gap:6px;font:600 13px/1 var(--font,system-ui,sans-serif);color:var(--ink,#1f1a17);text-decoration:none;background:#fff;border:1.5px solid var(--line,#efe3da);border-radius:999px;padding:8px 13px;white-space:nowrap}#myBar a:hover{border-color:var(--brand,#ff6b3d)}#myBar .ic{color:var(--brand,#ff6b3d)}';
  document.head.appendChild(css);
  var bar = document.createElement('div'); bar.id = 'myBar';
  var h = document.createElement('a'); h.href = '/'; h.innerHTML = '<i class="ic ic-home" aria-hidden="true"></i>월세각 홈';
  var a = document.createElement('a'); a.href = '/me/'; a.innerHTML = '<i class="ic ic-user" aria-hidden="true"></i>마이페이지';
  bar.appendChild(h); bar.appendChild(a); document.body.insertBefore(bar, document.body.firstChild);
})();
