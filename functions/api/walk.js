// 도보 경로 — 카카오맵 「도보 경로 조회」 REST API(일 1,000건 무료)를 서버에서 대신 불러 REST 키를 숨긴다.
// 요청: /api/walk?sx=경도&sy=위도&ex=경도&ey=위도  → { d: 미터, t: 초, p: [[위도, 경도], ...] }
// 경로는 저장하지 않는다(응답에 짧은 브라우저 캐시만). 실패·쿼터 초과 때는 { error } 를 돌려주고 화면은 직선으로 대신한다.
const json = (body, status = 200, ttl = 0) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': ttl ? `private, max-age=${ttl}` : 'no-store' },
});
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
function hav(a, b, c, d) {
  const R = 6371000, r = x => x * Math.PI / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  const sx = num(q.get('sx')), sy = num(q.get('sy')), ex = num(q.get('ex')), ey = num(q.get('ey'));
  const inKR = (x, y) => x != null && y != null && x > 124 && x < 132 && y > 33 && y < 39;
  if (!inKR(sx, sy) || !inKR(ex, ey)) return json({ error: '좌표가 올바르지 않아요' }, 400);
  if (hav(sy, sx, ey, ex) > 4000) return json({ error: '4km 넘는 거리는 도보 경로를 찾지 않아요' }, 400);
  // 우리 사이트에서 부른 것만 (다른 곳에서 쿼터를 쓰지 않도록)
  const ref = request.headers.get('referer') || request.headers.get('origin') || '';
  if (ref && !/^https:\/\/([a-z0-9-]+\.)*(wolsegak\.com|wolsegak\.pages\.dev)(\/|$)/.test(ref)) return json({ error: 'forbidden' }, 403);
  if (!env.KAKAO_REST_KEY) return json({ error: 'no key' }, 503);

  const f = v => v.toFixed(6);
  const url = `https://dapi.kakao.com/v2/routing/walk?start_x=${f(sx)}&start_y=${f(sy)}&end_x=${f(ex)}&end_y=${f(ey)}&input_coord=WGS84`;
  let r, j;
  try {
    r = await fetch(url, { headers: { Authorization: 'KakaoAK ' + env.KAKAO_REST_KEY } });
    j = await r.json().catch(() => null);
  } catch (e) { return json({ error: '경로 서버에 연결하지 못했어요' }, 502); }
  if (!r.ok || !j) return json({ error: 'kakao ' + r.status, detail: j && (j.msg || j.message || j.errorType) }, r.status === 429 ? 429 : 502);
  const route = j.route;
  if (!route || (j.status && j.status !== 'OK')) return json({ error: '경로 없음', status: j.status || null }, 404);

  // 좌표 모으기: route.legs[].steps[].path.points = [[x, y], ...]
  const pts = [];
  for (const leg of route.legs || []) for (const st of leg.steps || []) for (const p of ((st.path || {}).points || [])) {
    const x = +p[0], y = +p[1]; if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const last = pts[pts.length - 1];
    if (!last || Math.abs(last[0] - y) > 1e-6 || Math.abs(last[1] - x) > 1e-6) pts.push([Math.round(y * 1e6) / 1e6, Math.round(x * 1e6) / 1e6]);
  }
  const pr = route.properties || {};
  return json({ d: Math.round(+pr.totalDistance || 0), t: Math.round(+pr.totalTime || 0), p: pts }, 200, 600);
}
