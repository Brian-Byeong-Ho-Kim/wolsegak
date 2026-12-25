// 알림 신청
//   GET    /api/alerts                → 내 알림 목록
//   GET    /api/alerts?count=1&sgg=   → 그 시·군·구에서 방을 찾는 사람 수 (로그인 없이)
//   POST   /api/alerts {kind:'room'|'area', sgg, univ, room_kind, max_dep, max_rent, move_to, reviews}
//   POST   /api/alerts {renew:id}     → 60일 연장
//   DELETE /api/alerts?id=
// 알림은 가입한 이메일로 보낸다. 이메일이 없는 계정(카카오에서 이메일을 받지 않은 경우)은 신청할 수 없다.
import { json, db, currentUser, sameOrigin } from '../../lib/auth.js';
import { seekers } from '../../lib/alerts.js';
const DAYS = 60;
const int = (v, lo, hi) => { const n = Math.round(+v); return v !== '' && v != null && Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
let INDEX = null;
async function places(env, request) {
  if (!INDEX) { try { const x = await (await env.ASSETS.fetch(new URL('/data/index.json', request.url))).json(); INDEX = { sgg: new Set(x.sgg.map(s => s.code)), univ: new Map((x.univ || []).map(u => [u.name, u.sgg])) }; } catch (e) { INDEX = { sgg: new Set(), univ: new Map() }; } }
  return INDEX;
}
export async function onRequestGet({ request, env }) {
  const d = await db(env); if (!d) return json({ error: 'no db' }, 503);
  const q = new URL(request.url).searchParams;
  if (q.get('count')) return json({ seekers: /^\d{5}$/.test(q.get('sgg') || '') ? await seekers(d, q.get('sgg')) : 0 }, 200, { 'cache-control': 'public, max-age=60' });
  const u = await currentUser(request, d);
  if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
  const { results } = await d.prepare('SELECT * FROM wsg_alerts WHERE user_id = ? ORDER BY id DESC').bind(u.id).all();
  return json({ list: results.map(({ user_id, ...r }) => r), email: u.email || null, now: Date.now() });
}
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env); if (!d) return json({ error: 'no db' }, 503);
  const u = await currentUser(request, d);
  if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
  const b = await request.json().catch(() => ({}));
  if (b.renew != null) {
    await d.prepare('UPDATE wsg_alerts SET expires = ? WHERE id = ? AND user_id = ?').bind(Date.now() + DAYS * 864e5, int(b.renew, 1, 1e12), u.id).run();
    return json({ ok: true });
  }
  if (!u.email) return json({ error: '알림은 이메일로 보내요. 이 계정에는 이메일이 없어요. 이메일로 로그인한 계정에서 신청해 주세요', code: 'no_email' }, 400);
  const P = await places(env, request);
  const kind = b.kind === 'area' ? 'area' : 'room';
  const univ = P.univ.has(b.univ) ? b.univ : null;
  const sgg = P.sgg.has(String(b.sgg)) ? String(b.sgg) : (univ ? P.univ.get(univ) : null);
  if (!sgg) return json({ error: '지역(시·군·구)을 목록에서 골라 주세요', field: 'sgg' }, 400);
  const n = (await d.prepare('SELECT COUNT(*) n FROM wsg_alerts WHERE user_id = ? AND expires > ?').bind(u.id, Date.now()).first()).n;
  if (n >= 5) return json({ error: '알림은 5개까지 신청할 수 있어요. 마이페이지에서 안 쓰는 알림을 지워 주세요' }, 429);
  const dup = await d.prepare('SELECT id FROM wsg_alerts WHERE user_id = ? AND kind = ? AND sgg = ? AND COALESCE(univ, \'\') = ? AND expires > ?').bind(u.id, kind, sgg, univ || '', Date.now()).first();
  if (dup && kind === 'area') return json({ ok: true, id: dup.id, already: true });
  const r = await d.prepare('INSERT INTO wsg_alerts (user_id, kind, sgg, univ, room_kind, max_dep, max_rent, move_from, move_to, reviews, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)')
    .bind(u.id, kind, sgg, univ, kind === 'room' ? (['succ', 'short'].includes(b.room_kind) ? b.room_kind : 'any') : null,
      kind === 'room' ? int(b.max_dep, 0, 200000) : null, kind === 'room' ? int(b.max_rent, 0, 1000) : null,
      kind === 'room' && /^20\d\d-\d\d-\d\d$/.test(b.move_to || '') ? b.move_to : null, kind === 'area' ? (b.reviews === false ? 0 : 1) : 0,
      new Date().toISOString(), Date.now() + DAYS * 864e5).run();
  return json({ ok: true, id: r.meta?.last_row_id, seekers: kind === 'room' ? await seekers(d, sgg) : undefined });
}
export async function onRequestDelete({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env); const u = d && await currentUser(request, d);
  if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
  await d.prepare('DELETE FROM wsg_alerts WHERE id = ? AND user_id = ?').bind(int(new URL(request.url).searchParams.get('id'), 1, 1e12), u.id).run();
  return json({ ok: true });
}
