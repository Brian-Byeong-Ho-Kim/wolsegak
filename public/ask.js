// 질문에 답하며 비교하기 — 정해진 질문 순서로 묻는 대화형 입력 (AI 아님)
// 메인 페이지의 입력칸을 대신 채우고, 판정은 메인의 run()을 그대로 쓴다.
(function () {
  if (!document.getElementById('ckCard')) return;
  const css = document.createElement('style');
  css.textContent = `
#askSheet{position:fixed;inset:0;z-index:3500;display:flex;align-items:flex-end;justify-content:center;background:rgba(31,26,23,.45)}
#askSheet[hidden]{display:none}
#askSheet .box{width:min(560px,100%);height:min(720px,92dvh);background:var(--bg);border-radius:20px 20px 0 0;display:flex;flex-direction:column;box-shadow:0 -12px 40px -10px rgba(0,0,0,.35);overflow:hidden}
@media(min-width:700px){#askSheet{align-items:center}#askSheet .box{border-radius:20px}}
#askSheet header{display:flex;align-items:center;gap:10px;padding:14px 16px;background:#fff;border-bottom:1px solid var(--line)}
#askSheet header b{flex:1;font-size:16px}
#askSheet header button{border:0;background:var(--soft);border-radius:999px;width:34px;height:34px;font-size:18px;cursor:pointer;color:var(--sub)}
#askLog{flex:1;min-height:0;overflow-y:auto;padding:16px 16px 22px;display:flex;flex-direction:column;gap:10px}
.am{max-width:86%;padding:10px 14px;border-radius:16px;font-size:15px;line-height:1.55;white-space:pre-line;word-break:keep-all}
.am.bot{align-self:flex-start;background:#fff;border:1px solid var(--line);border-bottom-left-radius:6px}
.am.me{align-self:flex-end;background:var(--ink);color:#fff;border-bottom-right-radius:6px}
.am.res{background:var(--ink);color:#fff;border:0}
.am.res .vb{display:inline-block;font-size:12.5px;font-weight:700;border-radius:999px;padding:3px 10px;margin-bottom:6px;color:#fff}
.am.res b.big{display:block;font-size:20px;margin-bottom:4px}
.am.res .acts{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.am.res .acts button{border:0;border-radius:10px;padding:9px 12px;font:inherit;font-weight:700;font-size:14px;cursor:pointer}
.am.res .acts .p{background:var(--brand);color:#fff}.am.res .acts .s{background:rgba(255,255,255,.15);color:#fff}
#askChips{display:flex;flex-wrap:wrap;gap:6px;padding:10px 16px 0;max-height:118px;overflow-y:auto}
#askChips button{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:8px 13px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;color:var(--ink)}
#askChips button:hover{border-color:var(--brand)}
#askChips button.alt{color:var(--sub)}
#askForm{display:flex;gap:8px;padding:10px 16px calc(12px + env(safe-area-inset-bottom))}
#askForm input{flex:1;min-width:0;font:inherit;font-size:16px;padding:11px 14px;border:1.5px solid var(--line);border-radius:12px;background:#fff}
#askForm input:focus{outline:none;border-color:var(--brand)}
#askForm button{border:0;background:var(--brand);color:#fff;font:inherit;font-weight:700;border-radius:12px;padding:0 16px;cursor:pointer}
.am.typing{color:var(--sub)}
#askSheet.inline{position:static;inset:auto;z-index:auto;display:block;background:none}
#askSheet.inline .box{width:100%;height:min(450px,66dvh);border-radius:18px}
#askSheet.inline #askClose{display:none}
#askSheet header b small{display:none}
#askSheet.inline .box{border:2px solid var(--brand);box-shadow:0 14px 34px -14px rgba(255,107,61,.55);background:linear-gradient(180deg,#fff4ec 0,#fffaf6 60%)}
#askSheet.inline header{background:linear-gradient(135deg,#ff6b3d,#ff8f5a);border-bottom:0;padding:16px 18px;gap:12px}
#askSheet.inline header i{width:40px;height:40px;border-radius:12px;background:rgba(255,255,255,.22);color:#fff!important;display:grid;place-items:center;font-size:20px;flex:none}
#askSheet.inline header b{color:#fff;font-size:19px;line-height:1.25;letter-spacing:-.2px}
#askSheet.inline header b small{display:block;margin-top:3px;font-size:12.5px;font-weight:500;color:rgba(255,255,255,.92)}
#askSheet.inline .am.bot{border-color:#ffd9c6;box-shadow:0 2px 8px -4px rgba(255,107,61,.35)}
#askSheet.inline #askChips button{border-color:#ffc9b0;background:#fff;color:var(--brand-ink);font-weight:700}
#askSheet.inline #askForm input{border-color:#ffc9b0}
#askAlt{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:8px 16px 12px;border-top:1px solid var(--line);background:#fff;font-size:13px;color:var(--sub)}
#askAlt button{border:0;background:none;padding:4px 0;font:inherit;font-weight:700;color:var(--brand);cursor:pointer;text-decoration:underline}`;
  document.head.appendChild(css);

  const sheet = document.createElement('div');
  sheet.id = 'askSheet'; sheet.hidden = true;
  sheet.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-labelledby="askTitle">
  <header><i class="ic ic-search" aria-hidden="true" style="color:var(--brand)"></i><b id="askTitle">질문에 답하며 비교하기<small>아래 질문에 답하거나 버튼만 누르면 바로 판정돼요 · 30초. 지도는 동네 시세를 둘러볼 때 쓰세요</small></b><button type="button" id="askClose" aria-label="닫기">✕</button></header>
  <div id="askLog" aria-live="polite"></div>
  <div id="askChips"></div>
  <form id="askForm" autocomplete="off"><input id="askIn" enterkeyhint="send"><button type="submit">보내기</button></form></div>`;
  const home = document.getElementById('askHome');
  const inline = !!(window.__chatFirst && home);
  let quiet = inline;   // 첫 화면에서는 키보드가 저절로 올라오지 않게 한다
  if (inline) {
    sheet.classList.add('inline'); home.appendChild(sheet); home.hidden = false; sheet.hidden = false;
  } else document.body.appendChild(sheet);

  const Q = s => document.querySelector(s), log = Q('#askLog'), chipsEl = Q('#askChips'), input = Q('#askIn');
  // 빠른 답변 버튼이 생기거나 바뀌면 대화창 높이가 줄어 마지막 말풍선이 가려진다 → 그때마다 맨 아래로 붙인다
  const stick = () => requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
  try { new MutationObserver(stick).observe(chipsEl, { childList: true }); if (window.ResizeObserver) new ResizeObserver(stick).observe(log); } catch (e) {}
  let step = null, gen = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const nrm = s => s.replace(/[\s()]/g, '').replace(/대학교|대학/g, '대').toLowerCase();
  const autoA = n => { const b = n.replace(/\(.*?\)/g, '').trim(), o = []; if (/여자대학교$/.test(b)) o.push(b.replace(/여자대학교$/, '여대')); if (/^한국/.test(b) && b.length > 5) { const r = b.slice(2); o.push(r.replace(/대학교$/, '대'), r[0] + '대', '한' + r[0] + '대'); } else if (/대학교$/.test(b) && b.length >= 4) o.push(b[0] + '대'); return o; };  // 줄임말 검색: 숙명여대·숙대·외대·건대 등
  const ua = u => u._a || (u._a = [...ua(u), ...autoA(u.name)]);

  function say(text, who) {
    const d = document.createElement('div'); d.className = 'am ' + (who || 'bot'); d.textContent = text;
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  }
  async function bot(text) { const g = gen; await wait(250); if (g !== gen) return; return say(text, 'bot'); }
  function chips(list) {
    chipsEl.innerHTML = '';
    for (const c of list) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = c.label; if (c.alt) b.className = 'alt';
      b.onclick = () => { quiet = false; say(c.label, 'me'); chipsEl.innerHTML = ''; c.run(); };
      chipsEl.appendChild(b);
    }
  }
  function ask(placeholder, mode) { input.placeholder = placeholder || ''; input.inputMode = mode || 'text'; input.value = ''; if (!quiet) setTimeout(() => input.focus({ preventScroll: true }), 50); }

  // "500", "1천", "1억 5천", "5백" → 만원
  function money(t) {
    t = String(t).replace(/[,\s원]/g, '').replace(/만$/, '');
    if (/^\d+(\.\d+)?$/.test(t)) return +t;
    let v = 0, m;
    if ((m = t.match(/(\d+(?:\.\d+)?)억/))) v += +m[1] * 10000;
    if ((m = t.match(/(\d+(?:\.\d+)?)천/))) v += +m[1] * 1000;
    if ((m = t.match(/(\d+(?:\.\d+)?)백/))) v += +m[1] * 100;
    if (!v && (m = t.match(/(\d+(?:\.\d+)?)/))) v = +m[1];
    return v || NaN;
  }
  const filled = id => (document.getElementById(id).value || '').trim() !== '';

  // ===== 질문 순서 =====
  async function next() {
    if (needWhere || !state.places.length) return askWhere();
    if (!filled('dep')) return askDep();
    if (state.mode === 'wolse' && !filled('rent')) return askRent();
    if (!asked.size) return askSize();
    if (state.mode === 'wolse' && !asked.fee) return askFee();
    return finish();
  }
  let asked = { size: false, fee: false }, needWhere = false;

  async function askLink() {
    step = 'link';
    await bot('매물 링크가 있으면 붙여 넣어 주세요. 직방·다방 링크면 동네와 금액을 알아서 읽어 와요.');
    chips([{ label: '링크 없어요', alt: true, run: () => next() }]);
    ask('매물 링크 붙여넣기 (선택)');
  }
  async function askWhere() {
    step = 'where';
    await bot('어느 학교나 동네 근처예요?');
    let favs = [];
    try { favs = JSON.parse(localStorage.getItem('wsg-fav') || '[]').slice(0, 3); } catch (e) {}
    const cur = state.places.length ? (state.univ ? state.univ.name : shortName(state.places[0]) + (state.dongs.size ? ' ' + [...state.dongs][0] : '')) : '';
    chips([
      ...(cur ? [{ label: '이전에 고른 곳: ' + cur, run: () => { needWhere = false; next(); } }] : []),
      ...favs.map(f => ({ label: '★ ' + f.label, run: () => useFav(f) })),
      ...(navigator.geolocation ? [{ label: '지금 있는 곳', run: () => useHere() }] : [])
    ]);
    ask('학교 이름 또는 동네 (예: 성균관대, 신림동)');
  }
  async function useFav(f) {
    needWhere = false;
    const u = f.univ && INDEX.univ.find(x => x.name === f.univ);
    if (u) pickUniv(u); else setPlaces(f.places || [], f.dongs || []);
    await bot(`${f.label} 근처로 볼게요.`); next();
  }
  async function useHere() {
    const t = say('지금 있는 곳을 찾는 중이에요… (위치 권한을 허용해 주세요)', 'bot'); t.classList.add('typing');
    let ok = false; try { ok = await locateHere(); } catch (e) {}
    t.remove();
    if (ok) { needWhere = false; await bot(`${shortName(state.places[0])}${state.dongs.size ? ' ' + [...state.dongs][0] : ''} 근처로 볼게요.`); next(); }
    else { await bot('위치를 찾지 못했어요. 학교 이름이나 동네를 직접 적어 주세요.'); ask('학교 이름 또는 동네'); }
  }
  async function where(text) {
    needWhere = false;
    const v = nrm(text);
    const hit = u => nrm(u.name).includes(v) || ua(u).some(a => nrm(a).includes(v));
    const exact = u => nrm(u.name) === v || nrm(u.name).startsWith(v) || ua(u).some(a => nrm(a) === v);
    const list = v.length >= 2 ? INDEX.univ.filter(hit).sort((x, y) => exact(y) - exact(x)) : [];
    const eq = list.filter(u => nrm(u.name) === v || ua(u).some(a => nrm(a) === v));
    const ex = eq.length === 1 ? eq : list.filter(exact);
    if (list.length === 1 || (ex.length === 1)) { const u = ex[0] || list[0]; pickUniv(u); await bot(`${u.name} 근처로 볼게요.`); return next(); }
    if (list.length > 1) {
      await bot('어느 학교예요?');
      chips(list.slice(0, 5).map(u => ({ label: u.name + (u.campus && u.campus !== '본교' && !u.name.includes('(') ? ` (${u.campus})` : ''), run: async () => { pickUniv(u); await bot(`${u.name} 근처로 볼게요.`); next(); } })));
      return;
    }
    try { await pickDong(text); } catch (e) {}
    if (state.places.length) { await bot(`${shortName(state.places[0])}${state.dongs.size ? ' ' + [...state.dongs].join('·') : ''} 근처로 볼게요.`); return next(); }
    await bot('그곳을 찾지 못했어요. "성균관대"처럼 학교 이름이나 "관악구 신림동"처럼 구·동 이름으로 다시 적어 주세요.');
  }
  async function askDep() {
    step = 'dep';
    await bot(state.mode === 'jeonse' ? '전세 보증금은 얼마예요? (만원)' : '보증금은 얼마예요? (만원)');
    chips(state.mode === 'jeonse'
      ? ['5천', '1억', '1억5천', '2억'].map(x => ({ label: x, run: () => setDep(money(x)) }))
      : [...['200', '300', '500', '1천', '2천'].map(x => ({ label: x, run: () => setDep(money(x)) })), { label: '전세예요', alt: true, run: async () => { document.querySelector('[data-mode=jeonse]').click(); askDep(); } }]);
    ask('예: 500, 1천', 'text');
  }
  async function setDep(v) {
    if (!(v >= 0)) { await bot('숫자로 적어 주세요. 예: 500 또는 1천'); return; }
    document.getElementById('dep').value = v; next();
  }
  async function askRent() {
    step = 'rent';
    await bot('월세는 얼마예요? (만원, 관리비 빼고)');
    chips(['30', '40', '45', '50', '60'].map(x => ({ label: x, run: () => setRent(money(x)) })));
    ask('예: 50', 'numeric');
  }
  async function setRent(v) {
    if (!(v > 0)) { await bot('월세를 숫자로 적어 주세요. 예: 50'); return; }
    document.getElementById('rent').value = v; next();
  }
  async function askSize() {
    step = 'size'; asked.size = true;
    if (filled('myArea')) return next();
    await bot('방 크기를 알아요? 모르면 원룸 기준으로 비교해요.');
    chips([
      { label: '원룸 (~7평)', run: () => setSize('') },
      { label: '투룸 (8~12평)', run: () => setSize('10평') },
      { label: '몰라요', alt: true, run: () => setSize('') }
    ]);
    ask('평이나 ㎡로 적어도 돼요 (예: 6평)');
  }
  async function askFee() {
    step = 'fee'; asked.fee = true;
    if (filled('ckFee')) return next();
    await bot('관리비는 얼마예요? (만원) 실거래에는 관리비가 없어서 판정은 월세로 하고, 월세+관리비 실제 부담을 따로 알려 드려요.');
    chips([...['0', '5', '7', '10', '15'].map(x => ({ label: x === '0' ? '없음' : x, run: () => setFee(x) })), { label: '몰라요', alt: true, run: () => setFee('') }]);
    ask('예: 7', 'numeric');
  }
  function setFee(v) { document.getElementById('ckFee').value = v === '' ? '' : String(money(v) >= 0 ? money(v) : ''); next(); }
  function setSize(v) { document.getElementById('myArea').value = v; try { areaHint(); } catch (e) {} next(); }

  async function finish() {
    step = 'done'; chipsEl.innerHTML = ''; input.placeholder = '';
    const t = say('실거래와 비교하는 중이에요…', 'bot'); t.classList.add('typing');
    $('#demoNote').hidden = true;
    try { await run(); } catch (e) {}
    t.remove();
    const big = (Q('#verdict .big') || {}).textContent;
    if (!big || Q('#result').classList.contains('hide')) {
      await bot((Q('#goHint') || {}).textContent || '비교하지 못했어요. 값을 확인하고 다시 해 볼까요?');
      chips([{ label: '처음부터 다시', run: () => restart(true) }]);
      return;
    }
    const V = Q('#verdict'), badge = Q('#verdict .vbadge'), desc = (Q('#verdict .desc') || {}).textContent || '';
    const tiles = [...document.querySelectorAll('#sumTiles .stat')].map(s => { const e = s.querySelector('em'); return (s.querySelector('span') || {}).textContent + ': ' + (s.querySelector('b') || {}).textContent + (e ? ' (' + e.textContent + ')' : ''); });
    const d = document.createElement('div'); d.className = 'am res';
    const color = getComputedStyle(V).getPropertyValue('--vc') || '#78716c';
    d.innerHTML = '<span class="vb"></span><b class="big"></b><div class="dx"></div><div class="tl" style="margin-top:6px;opacity:.85;font-size:14px"></div><div class="acts"><button type="button" class="p">결과 자세히 보기</button><button type="button" class="sh">결과 공유</button><button type="button" class="s">다른 방 물어보기</button></div>';
    d.querySelector('.vb').textContent = badge ? badge.textContent.trim() : '';
    d.querySelector('.vb').style.background = color.trim();
    d.querySelector('.big').textContent = big;
    d.querySelector('.dx').textContent = desc;
    d.querySelector('.tl').textContent = tiles.join('\n');
    d.querySelector('.p').onclick = () => { close(); V.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    d.querySelector('.sh').onclick = () => { const sb = document.getElementById('shareBtn'); if (sb && !sb.classList.contains('hide')) sb.click(); else close(); };
    d.querySelector('.s').onclick = () => restart(false);
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }

  function restart(all) {
    gen++; log.innerHTML = ''; chipsEl.innerHTML = '';
    ['dep', 'rent', 'myArea', 'ckFloor', 'ckFee'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('ckType').value = '';
    document.getElementById('ckPaste').value = '';
    if (state.mode !== 'wolse') document.querySelector('[data-mode=wolse]').click();
    if (all) { state.univ = null; document.getElementById('uq').value = ''; setPlaces([], []); }
    asked = { size: false, fee: false };
    say(all ? '처음부터 다시 물어볼게요.' : '다른 방도 볼게요. 동네는 그대로 두고 금액만 다시 물어볼게요.', 'bot');
    askLink();
  }

  Q('#askForm').addEventListener('submit', async e => {
    e.preventDefault();
    const t = input.value.trim(); if (!t || step === 'done') return;
    quiet = false;
    say(t, 'me'); input.value = ''; chipsEl.innerHTML = '';
    if (step === 'link') {
      if (/https?:\/\//.test(t) || t.length > 15) {
        document.getElementById('ckPaste').value = t;
        const w = say('매물 정보를 읽는 중이에요…', 'bot'); w.classList.add('typing');
        try { await onPaste(); } catch (er) {}
        w.remove();
        const got = (document.getElementById('ckParsed').textContent || '').trim();
        if (got) await bot(got);
        if (Q('#result') && !Q('#result').classList.contains('hide') && filled('dep')) { asked.size = true; return finish(); }
      }
      return next();
    }
    if (step === 'where') return where(t);
    if (step === 'dep') return setDep(money(t));
    if (step === 'rent') return setRent(money(t));
    if (step === 'size') { const v = /\d/.test(t) ? t : ''; return setSize(v); }
    if (step === 'fee') return setFee(/\d/.test(t) ? t : '');
  });

  function open() {
    if (typeof INDEX === 'undefined' || !INDEX || !INDEX.univ || !INDEX.univ.length) { setTimeout(open, 200); return; }
    sheet.hidden = false; if (!inline) document.body.style.overflow = 'hidden';
    if (!log.children.length) {
      say('안녕하세요! 몇 가지만 물어보고, 이 방이 실거래 시세에 비해 적정한지 알려 드릴게요.', 'bot');
      next();
    }
  }
  function close() { if (inline) return; sheet.hidden = true; document.body.style.overflow = ''; }
  Q('#askClose').onclick = close;
  sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) close(); });
  // 링크·캡처에서 일부만 읽었을 때: 빠진 것만 묻는다 (입력값은 지우지 않음)
  function resume() {
    if (typeof INDEX === 'undefined' || !INDEX || !INDEX.univ || !INDEX.univ.length) { setTimeout(resume, 200); return; }
    gen++; log.innerHTML = ''; chipsEl.innerHTML = ''; asked = { size: filled('myArea'), fee: filled('ckFee') };
    needWhere = !(window.wsgLastRead && window.wsgLastRead.loc);
    sheet.hidden = false; if (!inline) document.body.style.overflow = 'hidden'; else home.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const got = (document.getElementById('ckParsed').innerText || '').replace(/은 아래에 직접 넣어 주세요\.?/, '').trim();
    say('매물에서 읽은 내용으로 비교할게요. 빠진 것만 물어볼게요.' + (got ? '\n\n' + got : ''), 'bot');
    next();
  }
  window.WsgAsk = { open, resume };
  const b = document.getElementById('askBtn');
  if (b) b.onclick = () => { if (inline) { home.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; } open(); };
  if (inline) open();
})();
