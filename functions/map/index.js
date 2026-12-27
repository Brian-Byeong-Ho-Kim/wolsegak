// 웹 「예산 지도」(/map/): 앱 지도 탭과 같은 전체화면 지도(검색·동네 시세·내 예산 추천·예산 안 거래만 보기)를
// 메인 화면(index.html)에 표시 하나만 끼워 넣어 보여 준다. 주소 뒤 ?go=·kw=·lat=·lng=·budget=1 도 그대로 쓴다.
const TITLE = '내 예산으로 월세 찾기 지도 — 예산 안 실거래·추천 동네 | 월세각';
const DESC = '보증금과 월세 최대 금액을 넣으면 지도에 예산 안에서 실제로 계약된 원룸·투룸 거래만 보여 주고, 예산으로 구하기 쉬운 동네와 건물을 추천해요.';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (url.pathname === '/map') return Response.redirect(url.origin + '/map/' + url.search, 301);
  const res = await env.ASSETS.fetch(new Request(new URL('/', url)));
  const out = new HTMLRewriter()
    .on('head', { element(e) { e.prepend('<base href="/"><script>window.WSG_WEB_MAP=1</script>', { html: true }); } })
    .on('title', { element(e) { e.setInnerContent(TITLE); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', DESC); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', TITLE); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', DESC); } })
    .on('meta[property="og:url"]', { element(e) { e.setAttribute('content', 'https://www.wolsegak.com/map/'); } })
    .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', 'https://www.wolsegak.com/map/'); } })
    .on('script[type="application/ld+json"]', { element(e) { e.remove(); } })
    .transform(res);
  const h = new Headers(out.headers);
  h.set('cache-control', 'public, max-age=300');
  return new Response(out.body, { status: res.status, headers: h });
}
