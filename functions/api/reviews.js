// 동네 리뷰 「여기 어때요」
//   GET    /api/reviews?sgg=11620&dong=신림동   → 그 동네 공개 리뷰 (3개 이상 모였을 때만 내용 공개)
//   GET    /api/reviews?sgg=11620               → 그 시·군·구 공개 리뷰
//   GET    /api/reviews?stn=신림역&sgg=11620     → 그 역을 고른 리뷰 + 역이 있는 시·군·구 리뷰
//   GET    /api/reviews?mine=1                  → 내가 쓴 리뷰 (로그인)
//   POST   /api/reviews {sgg,dong,...}          → 리뷰 쓰기 (로그인, 바로 공개 · 금지 문구는 자동 차단 · 신고 3건이면 숨김)
//   POST   /api/reviews {report:id, reason}     → 신고 (3건 모이면 다시 확인 전 상태로 숨김)
//   DELETE /api/reviews?id=                     → 내 리뷰 지우기
// 받지 않는 것: 건물 주소·동호수·연락처. 화면에는 작성자 대신 「○○동 거주」만 보인다.
import { json, db, currentUser, sameOrigin, sha256 } from '../../lib/auth.js';
import { blocked } from '../../lib/filter.js';
import { notifyReview } from '../../lib/alerts.js';
import { enqueueAdmin } from '../../lib/mail.js';
export { blocked };

export const MIN_PUBLIC = 3;
// 리뷰 이벤트: 환경 변수 REVIEW_EVENT = "2027-01-01,2027-01-31,이벤트 내용" (한국 날짜). 기간 안에 쓴 리뷰에는 「이벤트 참여 리뷰」 표시가 붙는다(표시·광고 규정).
export function eventOf(env) {
  const [from, to, ...rest] = String(env.REVIEW_EVENT || '').split(',');
  if (!/^\d{4}-\d\d-\d\d$/.test(from || '') || !/^\d{4}-\d\d-\d\d$/.test(to || '')) return null;
  return { from, to, text: rest.join(',').trim(), start: Date.parse(from + 'T00:00:00+09:00'), end: Date.parse(to + 'T23:59:59+09:00') };
}
export const TAGS = ['역 가까움', '버스 편함', '학교 가까움', '편의점·마트 가까움', '밤길 밝음', '조용함', '언덕 있음', '채광 좋음', '수압 좋음', '방음 약함', '곰팡이·결로', '벌레', '주차 어려움', '외풍·추움', '집주인 친절', '수리 늦음'];
const KINDS = ['one', 'two'], HTYPES = ['villa', 'off', 'house', 'etc'];

let INDEX = null;
async function places(env, request) {
  if (INDEX) return INDEX;
  try {
    const r = await env.ASSETS.fetch(new URL('/data/index.json', request.url));
    const x = await r.json();
    INDEX = new Map(x.sgg.map(s => [s.code, { name: s.name, dongs: new Set(s.d || []) }]));
  } catch (e) { INDEX = new Map(); }
  return INDEX;
}
let STN = null;
async function stations(env, request) {
  if (STN) return STN;
  try { const x = await (await env.ASSETS.fetch(new URL('/data/stations.json', request.url))).json(); STN = new Map(x.list.map(s => [s.slug, s])); } catch (e) { STN = new Map(); }
  return STN;
}

const clip = (s, n) => String(s || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const int = (v, lo, hi) => { const n = Math.round(+v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };

const PUB = 'id, sgg, dong, stn, kind, htype, dep, rent, fee, year, r_value, r_quiet, r_care, good, bad, tags, created';
const PUBX = PUB.split(', ').map(c => 'r.' + c).join(', ') + ", (SELECT COUNT(*) FROM wsg_review_likes l WHERE l.review_id = r.id) AS helpful, (SELECT COUNT(*) FROM wsg_reviews x WHERE x.user_id = r.user_id AND x.status = 'ok') AS author_n";
function summarize(rows) {
  const avg = k => { const a = rows.map(r => r[k]).filter(v => v > 0); return a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : null; };
  const fees = rows.map(r => r.fee).filter(v => v != null && v >= 0);
  const tc = {};
  rows.forEach(r => String(r.tags || '').split(',').filter(Boolean).forEach(t => { tc[t] = (tc[t] || 0) + 1; }));
  return {
    value: avg('r_value'), quiet: avg('r_quiet'), care: avg('r_care'),
    fee: fees.length >= MIN_PUBLIC ? med(fees) : null, feeN: fees.length,
    tags: Object.entries(tc).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, n]) => ({ t, n })),
  };
}
const shape = (r, ev) => ({ ...r, tags: String(r.tags || '').split(',').filter(Boolean), event: !!(ev && Date.parse(r.created) >= ev.start && Date.parse(r.created) <= ev.end), created: String(r.created).slice(0, 7) });

export async function onRequestGet({ request, env }) {
  const d = await db(env);
  if (!d) return json({ error: 'D1(STATS_DB)이 연결되지 않았어요' }, 503);
  const q = new URL(request.url).searchParams;
  if (q.get('mine')) {
    const u = await currentUser(request, d);
    if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
    const { results } = await d.prepare(`SELECT ${PUB}, status FROM wsg_reviews WHERE user_id = ? ORDER BY id DESC LIMIT 50`).bind(u.id).all();
    const { results: hl } = await d.prepare('SELECT l.review_id, COUNT(*) n FROM wsg_review_likes l JOIN wsg_reviews r ON r.id = l.review_id WHERE r.user_id = ? GROUP BY l.review_id').bind(u.id).all();
    const H = Object.fromEntries(hl.map(x => [x.review_id, x.n]));
    return json({ list: results.map(r => ({ ...shape(r, eventOf(env)), helpful: H[r.id] || 0 })) });
  }
  // 지도용: 리뷰가 있는 동네와 개수 (내용은 3개 이상인 동네만 공개)
  if (q.get('map')) {
    const { results } = await d.prepare("SELECT sgg, dong, COUNT(*) n, ROUND(AVG(r_value), 1) v, ROUND(AVG(r_quiet), 1) qq, ROUND(AVG(r_care), 1) c FROM wsg_reviews WHERE status = 'ok' GROUP BY sgg, dong ORDER BY n DESC LIMIT 500").all();
    return json({ min: MIN_PUBLIC, list: results.map(r => r.n >= MIN_PUBLIC ? r : { sgg: r.sgg, dong: r.dong, n: r.n }) }, 200, { 'cache-control': 'public, max-age=120' });
  }
  if (q.get('event')) return json({ event: eventOf(env) && eventOf(env).end > Date.now() && eventOf(env).start <= Date.now() + 864e5 * 30 ? eventOf(env) : null });
  const sgg = /^\d{5}$/.test(q.get('sgg') || '') ? q.get('sgg') : '', dong = clip(q.get('dong'), 30), stn = clip(q.get('stn'), 60);
  if (!sgg && !stn) return json({ error: 'sgg 또는 stn이 필요해요' }, 400);
  let sql, args;
  if (dong && sgg) { sql = 'sgg = ? AND dong = ?'; args = [sgg, dong]; }
  else if (stn) { sql = sgg ? '(stn = ? OR sgg = ?)' : 'stn = ?'; args = sgg ? [stn, sgg] : [stn]; }
  else { sql = 'sgg = ?'; args = [sgg]; }
  const { results } = await d.prepare(`SELECT ${PUBX} FROM wsg_reviews r WHERE r.status = 'ok' AND ${sql.replace(/\b(sgg|dong|stn)\b/g, 'r.$1')} ORDER BY helpful DESC, r.id DESC LIMIT 200`).bind(...args).all();
  const n = results.length, ev = eventOf(env);
  const body = n < MIN_PUBLIC ? { n, min: MIN_PUBLIC, list: [], summary: null } : { n, min: MIN_PUBLIC, summary: summarize(results), list: results.slice(0, 30).map(r => shape(r, ev)) };
  return json(body, 200, { 'cache-control': 'public, max-age=120' });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env);
  if (!d) return json({ error: 'D1(STATS_DB)이 연결되지 않았어요' }, 503);
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ error: '잘못된 요청이에요' }, 400);
  const u = await currentUser(request, d);

  // 도움돼요: 같은 사람(회원 또는 IP) 한 번만, 다시 누르면 취소
  if (b.like != null) {
    const id = int(b.like, 1, 1e12); if (!id) return json({ error: '잘못된 요청이에요' }, 400);
    const who = u ? 'u:' + u.id : 'ip:' + (await sha256((request.headers.get('cf-connecting-ip') || '') + '|wsg-like')).slice(0, 24);
    const own = u && await d.prepare('SELECT 1 FROM wsg_reviews WHERE id = ? AND user_id = ?').bind(id, u.id).first();
    if (own) return json({ error: '내 리뷰에는 누를 수 없어요' }, 400);
    const r = await d.prepare('INSERT OR IGNORE INTO wsg_review_likes (review_id, who, created) VALUES (?, ?, ?)').bind(id, who, new Date().toISOString()).run();
    if (!r.meta?.changes) await d.prepare('DELETE FROM wsg_review_likes WHERE review_id = ? AND who = ?').bind(id, who).run();
    const n = (await d.prepare('SELECT COUNT(*) n FROM wsg_review_likes WHERE review_id = ?').bind(id).first()).n;
    return json({ ok: true, liked: !!r.meta?.changes, helpful: n });
  }

  // 신고: 로그인 없이도 가능, 같은 사람(회원 또는 IP) 한 번만
  if (b.report != null) {
    const id = int(b.report, 1, 1e12); if (!id) return json({ error: '잘못된 요청이에요' }, 400);
    const who = u ? 'u:' + u.id : 'ip:' + (await sha256((request.headers.get('cf-connecting-ip') || '') + '|wsg-review')).slice(0, 24);
    const r = await d.prepare('INSERT OR IGNORE INTO wsg_review_reports (review_id, who, reason, created) VALUES (?, ?, ?, ?)').bind(id, who, clip(b.reason, 100), new Date().toISOString()).run();
    if (r.meta?.changes) {
      await d.prepare('UPDATE wsg_reviews SET reports = reports + 1 WHERE id = ?').bind(id).run();
      await d.prepare("UPDATE wsg_reviews SET status = 'pending' WHERE id = ? AND status = 'ok' AND reports >= 3").bind(id).run();
      const rr = await d.prepare('SELECT dong, reports, status, good, bad FROM wsg_reviews WHERE id = ?').bind(id).first();
      if (rr) await enqueueAdmin(d, env, { key: `rep:review:${id}:${who}`, subject: `[월세각 관리] 동네 리뷰 신고 (${rr.reports}건)`, lead: `${rr.dong} 리뷰에 신고가 들어왔어요.${rr.status === 'pending' ? ' 3건이 모여 숨겨졌어요.' : ''}`, lines: [rr.good ? '👍 ' + rr.good : '', rr.bad ? '👎 ' + rr.bad : '', clip(b.reason, 100) ? '신고 이유: ' + clip(b.reason, 100) : ''].filter(Boolean), url: new URL(request.url).origin + '/admin/reviews/' }).catch(() => {});
    }
    return json({ ok: true });
  }

  if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
  const P = await places(env, request);
  const sgg = String(b.sgg || ''), dong = clip(b.dong, 30);
  const place = P.get(sgg);
  if (!place) return json({ error: '시·군·구를 골라 주세요' }, 400);
  if (!dong || (place.dongs.size && !place.dongs.has(dong))) return json({ error: '동네를 목록에서 골라 주세요' }, 400);
  let stn = clip(b.stn, 60) || null;
  if (stn) { const S = await stations(env, request); if (!S.has(stn)) stn = null; }
  const o = {
    kind: KINDS.includes(b.kind) ? b.kind : 'one',
    htype: HTYPES.includes(b.htype) ? b.htype : 'etc',
    dep: int(b.dep, 0, 100000), rent: int(b.rent, 0, 1000), fee: b.fee === '' || b.fee == null ? null : int(b.fee, 0, 100),
    year: int(b.year, 2015, new Date().getFullYear() + 1),
    r_value: int(b.r_value, 1, 5), r_quiet: int(b.r_quiet, 1, 5), r_care: int(b.r_care, 1, 5),
    good: clip(b.good, 100), bad: clip(b.bad, 100),
    tags: Array.isArray(b.tags) ? [...new Set(b.tags.filter(t => TAGS.includes(t)))].slice(0, 6).join(',') : '',
  };
  if (o.dep == null || o.rent == null) return json({ error: '보증금과 월세를 만원 단위로 적어 주세요 (전세면 월세 0)' }, 400);
  if (!o.year) return json({ error: '계약한 해를 골라 주세요' }, 400);
  if (!o.r_value || !o.r_quiet || !o.r_care) return json({ error: '별점 3개를 모두 골라 주세요' }, 400);
  if (!o.good && !o.bad) return json({ error: '좋았던 점이나 아쉬운 점을 한 줄 적어 주세요' }, 400);
  for (const k of ['good', 'bad']) { const why = blocked(o[k]); if (why) return json({ error: why, field: k }, 400); }
  // 도배 방지: 하루 3개, 같은 동네는 30일에 1개
  const day = new Date(Date.now() - 864e5).toISOString(), month = new Date(Date.now() - 30 * 864e5).toISOString();
  const c = await d.prepare('SELECT SUM(created > ?) AS today, SUM(sgg = ? AND dong = ? AND created > ?) AS same FROM wsg_reviews WHERE user_id = ?').bind(day, sgg, dong, month, u.id).first();
  if ((c?.today || 0) >= 3) return json({ error: '리뷰는 하루 3개까지 쓸 수 있어요' }, 429);
  if ((c?.same || 0) >= 1) return json({ error: '같은 동네 리뷰는 30일에 한 번 쓸 수 있어요. 마이페이지에서 고치거나 지울 수 있어요' }, 429);
  const r = await d.prepare('INSERT INTO wsg_reviews (user_id, sgg, dong, stn, kind, htype, dep, rent, fee, year, r_value, r_quiet, r_care, good, bad, tags, status, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'ok\', ?)')
    .bind(u.id, sgg, dong, stn, o.kind, o.htype, o.dep, o.rent, o.fee, o.year, o.r_value, o.r_quiet, o.r_care, o.good, o.bad, o.tags, new Date().toISOString()).run();
  const rid = r.meta?.last_row_id || null;
  if (rid) try {
    const origin = new URL(request.url).origin, gu = place.name.split(' ').slice(1).join(' ') || place.name;
    let page = `${origin}/?s=${sgg}&d=${encodeURIComponent(dong)}&v=b&from=alert`;
    if (place.name.startsWith('서울특별시 ')) { const dp = `/dong/서울-${gu}-${dong}/`; const hr = await env.ASSETS.fetch(new URL(encodeURI(dp), request.url)); if (hr.ok) page = origin + encodeURI(dp) + '?from=alert'; }
    await notifyReview(d, { id: rid, user_id: u.id, sgg, good: o.good, bad: o.bad }, origin, `${gu} ${dong}`, page);
  } catch (e) {}
  return json({ ok: true, id: rid, status: 'ok' });
}

export async function onRequestDelete({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env);
  const u = d ? await currentUser(request, d) : null;
  if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
  const id = int(new URL(request.url).searchParams.get('id'), 1, 1e12);
  if (!id) return json({ error: '잘못된 요청이에요' }, 400);
  await d.batch([
    d.prepare('DELETE FROM wsg_review_reports WHERE review_id IN (SELECT id FROM wsg_reviews WHERE id = ? AND user_id = ?)').bind(id, u.id),
    d.prepare('DELETE FROM wsg_reviews WHERE id = ? AND user_id = ?').bind(id, u.id),
  ]);
  return json({ ok: true });
}
