// 공유 링크(/?r=…)로 열 때 링크 미리보기(카카오톡·문자·SNS)의 제목·설명·이미지를 결과에 맞게 바꾼다.
// 그 밖의 요청은 그대로 통과한다. 판정은 공유한 브라우저가 계산한 값이며, 여기서는 글자만 끼워 넣는다.
const VERDICT = {
  good: '이 방, 시세보다 싼 편이래요',
  ok: '이 방, 시세에 맞는 적정한 편이래요',
  warn: '이 방, 시세보다 조금 비싼 편이래요',
  bad: '이 방, 시세보다 비싼 편이래요',
  bait: '시세보다 너무 싸요 — 미끼매물 주의',
};
const comma = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const won = m => (m >= 10000 ? `${Math.floor(m / 10000)}억${m % 10000 ? ' ' + comma(m % 10000) : ''}만원` : `${comma(m)}만원`);

// 앱(안드로이드 TWA·설치형 PWA)과 휴대폰 브라우저로 열면 대화로 시작하는 첫 화면(/start/)을 보여 준다.
// PC 브라우저의 「/」는 기존 화면 그대로. 휴대폰에서 「PC 버전 보기」(/?view=pc)를 누르면 쿠키로 기억해 기존 화면을 보여 주고,
// 「모바일 화면으로」(/?view=m)를 누르면 다시 대화 화면으로 돌아간다.
// 주소에 조건이 붙은 경우(공유 결과 ?r=…, 로그인 ?login=… 등)와 판정하러 가는 「/?from=start」는 기존 화면을 그대로 보여 준다.
const MOBILE = /iPhone|iPod|Android.+Mobile|Mobile.+Firefox|Windows Phone|SamsungBrowser.+Mobile|\bMobi\b/i;
function wantsStart(url, req) {
  if (url.pathname !== '/') return false;
  const src = url.searchParams.get('source');
  const app = src === 'app' || src === 'pwa';
  const pc = /(?:^|;\s*)wsg_view=pc(?:;|$)/.test(req.headers.get('cookie') || '');
  if (pc || (!app && !MOBILE.test(req.headers.get('user-agent') || ''))) return false;
  for (const [k, v] of url.searchParams) {
    if (k === 'source' || k === 't' || k === 'ref' || k === 'fbclid' || k === 'gclid' || k.startsWith('utm_')) continue;
    if (k === 'from' && v !== 'start') continue;
    return false;
  }
  return true;
}

async function handle(ctx) {
  const url = new URL(ctx.request.url);
  // 화면 고르기: ?view=pc → 기존(PC) 화면을 기억, ?view=m → 기억 지우고 휴대폰 화면으로
  if (url.pathname === '/' && (url.searchParams.get('view') === 'pc' || url.searchParams.get('view') === 'm')) {
    const pc = url.searchParams.get('view') === 'pc';
    return new Response(null, { status: 302, headers: {
      location: '/',
      'set-cookie': pc ? 'wsg_view=pc; Path=/; Max-Age=1800; SameSite=Lax; Secure' : 'wsg_view=; Path=/; Max-Age=0; SameSite=Lax; Secure',
      'cache-control': 'no-store',
    } });
  }
  if (ctx.request.method === 'GET' && wantsStart(url, ctx.request) && ctx.env && ctx.env.ASSETS) {
    const res = await ctx.env.ASSETS.fetch(new URL('/start/', url));
    if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
      const h = new Headers(res.headers); h.set('vary', 'User-Agent, Cookie'); h.set('cache-control', 'private, no-cache');
      return new Response(res.body, { status: 200, headers: h });
    }
  }
  if (url.pathname === '/' && ctx.request.method === 'GET' && !url.searchParams.get('r')) {
    // 같은 주소가 기기에 따라 다른 화면이 되므로, 중간 캐시가 섞이지 않게
    const res = await ctx.next();
    if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
    const h = new Headers(res.headers); h.set('vary', 'User-Agent, Cookie'); h.set('cache-control', 'private, no-cache');
    return new Response(res.body, { status: res.status, headers: h });
  }
  const r = url.searchParams.get('r');
  if (url.pathname !== '/' || !Object.hasOwn(VERDICT, r || '')) return ctx.next();
  const res = await ctx.next();
  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;

  const num = k => { const v = Math.round(Number(url.searchParams.get(k))); return url.searchParams.has(k) && Number.isFinite(v) && v >= 0 && v < 1e7 ? v : null; };
  const w = (url.searchParams.get('w') || '').replace(/[<>"'&`\u0000-\u001f]/g, '').trim().slice(0, 40);
  const dep = num('dep'), rent = num('rent'), pc = num('pc'), n = num('n');
  const jeonse = url.searchParams.get('m') === 'jeonse';
  const price = dep == null ? '' : jeonse ? `전세 ${won(dep)}` : rent != null ? `보증금 ${won(dep)} / 월세 ${comma(rent)}만원` : '';
  const pos = r === 'bait' || pc == null || pc > 100 ? '' : pc <= 50 ? ` 중 싼 쪽 ${Math.max(1, pc)}%` : ` 중 비싼 쪽 ${Math.max(1, 100 - pc)}%`;
  const title = `${VERDICT[r]} | 월세각`;
  const desc = [[w, price].filter(Boolean).join(' · '), n ? `같은 동네 비슷한 집 실거래 ${comma(n)}건${pos}` : '', '내가 본 방도 30초면 확인해요.'].filter(Boolean).join(' — ');
  const img = `${url.origin}/og/${r}.png`;

  const set = v => ({ element(e) { e.setAttribute('content', v); } });
  return new HTMLRewriter()
    .on('head > title', { element(e) { e.setInnerContent(title); } })
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[property="og:image"]', set(img))
    .on('meta[property="og:url"]', set(url.href))
    .transform(res);
}

// 휴대폰 웹에서 앱과 같은 아래 탭 막대(지도·비교·시세·이웃·MY)를 띄우는 스크립트를 모든 HTML 페이지에 붙인다.
// 넓은 화면·앱 안 웹 화면·앱 지도에서는 스크립트가 스스로 아무것도 하지 않는다.
const NO_TAB = /^\/(api|admin|stats|og|promo)\//;
export async function onRequest(ctx) {
  const requestUrl = new URL(ctx.request.url);
  // 업데이트 기록은 운영용으로 보존하되 공개 웹에서는 열 수 없도록 한다.
  let requestPath = requestUrl.pathname;
  try { requestPath = decodeURIComponent(requestPath); } catch (_) {}
  if (/^\/updates(?:\/|$)/i.test(requestPath)) {
    const unavailable = ctx.env?.ASSETS
      ? await ctx.env.ASSETS.fetch(new URL('/404.html', requestUrl))
      : new Response('Not found', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const headers = new Headers(unavailable.headers);
    headers.set('cache-control', 'no-store');
    headers.set('x-robots-tag', 'noindex');
    return new Response(ctx.request.method === 'HEAD' ? null : unavailable.body, { status: 404, headers });
  }
  const res = await handle(ctx);
  try {
    const url = new URL(ctx.request.url);
    if (ctx.request.method !== 'GET' || NO_TAB.test(url.pathname) || res.status !== 200) return res;
    if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
    return new HTMLRewriter().on('a[href^="/updates/"]', { element(e) { e.remove(); } }).on('a[href="/updates"]', { element(e) { e.remove(); } }).on('body', { element(e) { e.append('<script src="/tabbar.js?v=2" defer></script>', { html: true }); } }).transform(res);
  } catch (e) { return res; }
}
