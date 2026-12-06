// PC 화면 지도 확대·축소 버튼(+/−). 휴대폰은 손가락으로 확대·축소하므로 넓은 화면(1024px 이상)에서만 보인다.
// 사용: WsgZoom.attach(map, wrap)  — wrap 은 지도를 감싼(position 이 있는) 요소
(function () {
  const css = document.createElement('style');
  css.textContent = [
    '.wzoom{position:absolute;left:12px;top:50%;transform:translateY(-50%);z-index:510;display:none;flex-direction:column;background:#fff;border:1.5px solid #1f1a17;border-radius:10px;overflow:hidden;box-shadow:0 1px 6px rgba(0,0,0,.2)}',
    '.wzoom button{width:32px;height:32px;border:0;background:#fff;color:#1f1a17;font:600 18px/1 system-ui,sans-serif;cursor:pointer;display:grid;place-items:center;padding:0}',
    '.wzoom button+button{border-top:1px solid #e7e5e4}',
    '.wzoom button:hover{background:#fff1ea}.wzoom button:disabled{color:#c7c2be;cursor:default;background:#fff}',
    '@media (min-width:1024px){.wzoom{display:flex}}'
  ].join('');
  document.head.appendChild(css);
  function attach(map, wrap) {
    if (!map || !wrap || wrap.querySelector('.wzoom')) return;
    if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
    const box = document.createElement('div'); box.className = 'wzoom'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '지도 확대·축소');
    const mk = (t, label, d) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.title = label; b.setAttribute('aria-label', label); b.onclick = e => { e.stopPropagation(); map.setLevel(map.getLevel() + d, { animate: { duration: 200 } }); }; return b; };
    const plus = mk('+', '확대', -1), minus = mk('−', '축소', 1);
    ['click', 'mousedown', 'dblclick', 'touchstart', 'wheel'].forEach(ev => box.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    box.append(plus, minus);
    (wrap.querySelector('.map-canvas') || wrap).appendChild(box);
    const sync = () => { const l = map.getLevel(); plus.disabled = l <= 1; minus.disabled = l >= 14; };
    kakao.maps.event.addListener(map, 'zoom_changed', sync); sync();
  }
  window.WsgZoom = { attach };
})();
