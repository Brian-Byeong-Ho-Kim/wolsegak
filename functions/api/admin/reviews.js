// 관리자: 동네 리뷰 확인
//   GET  /api/admin/reviews?status=pending|ok|hidden → 리뷰 목록 + 상태별 개수
//   POST /api/admin/reviews {id, action: ok|hide|delete}
// 접근: 로그인한 계정 이메일이 ADMIN_EMAILS에 있어야 한다.
import { json, sameOrigin, requireAdmin } from '../../../lib/auth.js';

export async function onRequestGet({ request, env }) {
  const { d, err } = await requireAdmin(request, env);
  if (err) return err;
  const st = new URL(request.url).searchParams.get('status');
  const status = ['pending', 'ok', 'hidden'].includes(st) ? st : 'pending';
  const { results } = await d.prepare(`
    SELECT r.*, u.nickname, u.email,
      (SELECT GROUP_CONCAT(reason, ' / ') FROM wsg_review_reports p WHERE p.review_id = r.id AND reason <> '') AS report_reasons,
      (SELECT COUNT(*) FROM wsg_reviews x WHERE x.user_id = r.user_id) AS user_total
    FROM wsg_reviews r LEFT JOIN wsg_users u ON u.id = r.user_id
    WHERE r.status = ? ORDER BY r.reports DESC, r.id ${status === 'pending' ? 'ASC' : 'DESC'} LIMIT 300`).bind(status).all();
  const c = await d.prepare("SELECT status, COUNT(*) n FROM wsg_reviews GROUP BY status").all();
  const counts = Object.fromEntries(c.results.map(r => [r.status, r.n]));
  return json({ status, counts, list: results });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const { d, err } = await requireAdmin(request, env);
  if (err) return err;
  const b = await request.json().catch(() => ({}));
  const id = Math.round(+b.id);
  if (!(id > 0)) return json({ error: 'id가 필요해요' }, 400);
  const now = new Date().toISOString();
  if (b.action === 'ok') await d.batch([
    d.prepare("UPDATE wsg_reviews SET status = 'ok', reports = 0, reviewed = ? WHERE id = ?").bind(now, id),
    d.prepare('DELETE FROM wsg_review_reports WHERE review_id = ?').bind(id),
  ]);
  else if (b.action === 'hide') await d.prepare("UPDATE wsg_reviews SET status = 'hidden', reviewed = ? WHERE id = ?").bind(now, id).run();
  else if (b.action === 'delete') await d.batch([
    d.prepare('DELETE FROM wsg_review_reports WHERE review_id = ?').bind(id),
    d.prepare('DELETE FROM wsg_reviews WHERE id = ?').bind(id),
  ]);
  else return json({ error: 'action은 ok·hide·delete 중 하나예요' }, 400);
  return json({ ok: true });
}
