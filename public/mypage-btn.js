// 어느 페이지에서든 화면 위에 붙어 있는 「마이페이지」 버튼
(function () {
  if (document.getElementById('myBar') || /^\/me\//.test(location.pathname)) return;
  var css = document.createElement('style');
  css.textContent = '#myBar{position:sticky;top:0;z-index:1000;display:flex;justify-content:space-between;gap:8px;padding:6px 10px;background:rgba(255,248,243,.94);backdrop-filter:blur(6px);border-bottom:1px solid #efe3da}#myBar a{font:600 13px/1 system-ui,sans-serif;color:#2e251f;text-decoration:none;background:#fff;border:1.5px solid #efe3da;border-radius:999px;padding:8px 13px;white-space:nowrap}#myBar a:hover{border-color:#ff7a45}';
  document.head.appendChild(css);
  var bar = document.createElement('div'); bar.id = 'myBar';
  var a = document.createElement('a'); a.href = '/me/'; a.textContent = '👤 마이페이지';
  var h = document.createElement('a'); h.href = '/'; h.textContent = '🏠 홈으로';
  bar.appendChild(h); bar.appendChild(a); document.body.insertBefore(bar, document.body.firstChild);
})();
