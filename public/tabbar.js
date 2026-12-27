/* 휴대폰 웹: 앱(안드로이드·아이폰)과 같은 아래 탭 막대 — 지도 · 비교 · 시세 · 이웃 · MY
   - 서버(_middleware.js)가 모든 HTML 페이지에 이 파일을 붙인다.
   - 앱 안 웹 화면(앱이 자기 탭 막대를 그린다), 앱 지도(?appmap=1), 다른 페이지 안에 넣은 지도(iframe),
     넓은 화면, 「PC 버전 보기」를 고른 경우에는 아무것도 하지 않는다. */
(function () {
  try {
    if (window.__wsgTab) return; window.__wsgTab = 1;
    var ua = navigator.userAgent || '', html = document.documentElement, path = location.pathname;
    if (/WolsegakApp/.test(ua)) return;                                   // 안드로이드 앱 웹 화면
    if (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua)) return;    // 아이폰 앱 웹 화면(WKWebView)
    if (window.top !== window.self) return;
    if (/[?&]appmap=1(&|$)/.test(location.search)) return;
    if (/(?:^|;\s*)wsg_view=pc(?:;|$)/.test(document.cookie)) return;
    if (/^\/(admin|stats|promo|og)\//.test(path)) return;
    if (!window.matchMedia || !matchMedia('(max-width: 760px)').matches) return;

    var cur = 'compare';
    if (/^\/map\/?$/.test(path)) cur = 'map';
    else if (/^\/(u|station|dong|prices)\//.test(path)) cur = 'prices';
    else if (/^\/(review|rooms)\//.test(path)) cur = 'neighbors';
    else if (/^\/(me|checklist|guide|youth|updates|terms|privacy)\//.test(path)) cur = 'my';

    var I = {
      map: '<path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4z"/><path d="M9 4v13M15 7v13"/>',
      mapOn: '<path fill="currentColor" stroke="none" d="M8.2 3.7v13.6L3.6 19.2A1 1 0 0 1 2.2 18.3V6.8c0-.4.2-.8.6-.9l5.4-2.2zm1.6.1 4.4 2.2v13.9l-4.4-2.2V3.8zm6 2.3 4.6-1.9a1 1 0 0 1 1.4.9v11.5c0 .4-.2.8-.6.9l-5.4 2.2V6.1z"/>',
      compare: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>',
      compareOn: '<path fill="currentColor" stroke="none" d="M6.5 2.2h11a3.3 3.3 0 0 1 3.3 3.3v8a3.3 3.3 0 0 1-3.3 3.3h-7.2l-4.8 4.3a.8.8 0 0 1-1.3-.6v-3.9a3.3 3.3 0 0 1-1-2.4v-8.7a3.3 3.3 0 0 1 3.3-3.3z"/>',
      prices: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
      pricesOn: '<path fill="currentColor" stroke="none" d="M2.5 20.2h19v1.6h-19zM2.8 9.5h3.4v9.4H2.8zm6-6h3.4v15.4H8.8zm6 9h3.4v6.4h-3.4z"/>',
      neighbors: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.4c2.4.1 4 1.6 4.5 4.6"/>',
      neighborsOn: '<g fill="currentColor" stroke="none"><circle cx="9" cy="8" r="3.6"/><path d="M2.4 20c.5-3.9 3.1-6.2 6.6-6.2s6.1 2.3 6.6 6.2z"/><circle cx="17.2" cy="8.8" r="2.8"/><path d="M16.8 13.4c3 0 5 1.9 5.4 5.6h-4.9c-.2-2.2-.9-4-2.2-5.3z"/></g>',
      my: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c.8-4 3.9-6.3 8-6.3s7.2 2.3 8 6.3"/>',
      myOn: '<g fill="currentColor" stroke="none"><circle cx="12" cy="8" r="4.5"/><path d="M3.2 21.2c.6-4.7 4.1-7.6 8.8-7.6s8.2 2.9 8.8 7.6z"/></g>'
    };
    var TABS = [['map', '지도', '/map/'], ['compare', '비교', '/start/'], ['prices', '시세', '/prices/'], ['neighbors', '이웃', '/rooms/'], ['my', 'MY', '/me/']];

    var css = ':root{--tabh:calc(80px + env(safe-area-inset-bottom))}'
      + 'html.wtab body{padding-bottom:var(--tabh)!important}'
      + 'html.wtab.wtab-full body{padding-bottom:0!important;height:calc(100dvh - var(--tabh))!important}'
      + 'html.wtab #mapWrap.fs,html.wtab #umapWrap.sm.fs{bottom:var(--tabh)!important}'
      + 'html.wtab .gobar{bottom:var(--tabh)!important}'
      + 'html.wtab .autosave{bottom:calc(var(--tabh) + 10px)!important}'
      + 'html.wtab #amCard{padding-bottom:10px!important}'
      + '#wtab{visibility:visible;position:fixed;left:0;right:0;bottom:0;z-index:4000;padding:4px 14px calc(8px + env(safe-area-inset-bottom));pointer-events:none}'
      + '#wtab nav{pointer-events:auto;display:flex;gap:2px;height:64px;padding:6px;border-radius:32px;background:rgba(255,255,255,.97);border:1px solid #EFE3DA;box-shadow:0 8px 24px rgba(31,26,23,.16);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}'
      + '#wtab a{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:26px;color:#3A332E;text-decoration:none;font:500 11.5px/1.2 "Pretendard Variable",Pretendard,-apple-system,sans-serif;-webkit-tap-highlight-color:transparent;transition:background .2s,color .2s}'
      + '#wtab a[aria-current=page]{background:#FFF1E8;color:#C2410C;font-weight:700}'
      + '#wtab svg{width:24px;height:24px;margin-bottom:2px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .25s cubic-bezier(.3,1.6,.5,1)}'
      + '#wtab a[aria-current=page] svg{transform:scale(1.08)}'
      + '#wtab a:active{background:#f6ece5}'
      + '.wseg{display:flex;gap:6px;margin:10px 16px 4px;padding:4px;background:#fff;border:1px solid #EFE3DA;border-radius:14px}'
      + '.wseg a{flex:1;text-align:center;padding:9px 0;border-radius:10px;font:700 14.5px/1 "Pretendard Variable",Pretendard,sans-serif;color:#5A514B;text-decoration:none}'
      + '.wseg a[aria-current=page]{background:#1F1A17;color:#fff}';

    var start = function () {
      if (document.getElementById('wtab')) return;
      var st = document.createElement('style'); st.id = 'wtabCss'; st.textContent = css; document.head.appendChild(st);
      html.classList.add('wtab');
      // 대화(비교) 화면은 화면 높이를 꽉 채우는 구조라, 탭 막대만큼 높이를 줄인다
      if (path === '/start/' || (document.getElementById('log') && document.getElementById('chips') && document.getElementById('in'))) { html.classList.add('wtab-full'); cur = 'compare'; }
      var box = document.createElement('div'); box.id = 'wtab';
      var nav = document.createElement('nav'); nav.setAttribute('aria-label', '주요 메뉴');
      TABS.forEach(function (t) {
        var a = document.createElement('a'); a.href = t[2];
        if (t[0] === cur) a.setAttribute('aria-current', 'page');
        a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + I[t[0] === cur ? t[0] + 'On' : t[0]] + '</svg>' + t[1];
        a.addEventListener('click', function (e) {
          if (t[0] === cur && t[0] !== 'map') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
          try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) {}
        });
        nav.appendChild(a);
      });
      box.appendChild(nav); document.body.appendChild(box);
      // 이웃: 앱처럼 위에 「방 넘겨요 · 동네 리뷰」 바꾸기
      if (/^\/(rooms|review)\/$/.test(path)) {
        var seg = document.createElement('div'); seg.className = 'wseg'; seg.setAttribute('role', 'tablist');
        seg.innerHTML = '<a href="/rooms/"' + (path === '/rooms/' ? ' aria-current="page"' : '') + '>🔑 방 넘겨요</a><a href="/review/"' + (path === '/review/' ? ' aria-current="page"' : '') + '>📍 동네 리뷰</a>';
        var hd = document.querySelector('body > header, .wrap > header, header');
        if (hd && hd.parentNode) hd.parentNode.insertBefore(seg, hd.nextSibling); else document.body.insertBefore(seg, document.body.firstChild);
      }
      // 지도 크기가 줄었으니 카카오 지도에 알린다
      var rl = function () { try { if (typeof map !== 'undefined' && map && map.relayout) map.relayout(); } catch (e) {} };
      setTimeout(rl, 300); setTimeout(rl, 1500); window.addEventListener('load', rl);
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  } catch (e) {}
})();
