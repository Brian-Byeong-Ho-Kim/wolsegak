// 저장한 청년 주거 공고 안내 메일 예약
//   POST   /api/notice-mail {title, region, end, url} → 저장 5분 뒤 안내 메일, 공고 마감 3일 전(오전 9시) 알림 메일을 예약
//   DELETE /api/notice-mail {url}                     → 그 공고의 예약된 메일 취소
// 실제 발송은 /api/notice-mail/run (5분마다 GitHub Actions가 호출)이 한다.
import { json, db, currentUser, sameOrigin } from '../../lib/auth.js';
import { cleanNotices } from './saved.js';

export const DELAY_MS = 5 * 6e4;
// 'YYYY.MM.DD' 마감일의 3일 전 오전 9시(KST)를 ms로. 지났으면 null
export function remindAt(end, now = Date.now()) {
  const m = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(end || '');
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3] - 3, 9) - 9 * 36e5;   // KST 09:00 → UTC
  return t > now + DELAY_MS ? t : null;
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env);
  const u = d ? await currentUser(request, d) : null;
  if (!u) return json({ error: '로그인이 필요해요' }, 401);
  let body; try { body = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  const n = cleanNotices([body])[0];
  if (!n || !n.title) return json({ error: '공고를 확인해 주세요' }, 400);
  if (!u.email) return json({ queued: false, reason: 'no-email' });
  if (!(env.RESEND_API_KEY && env.MAIL_FROM)) return json({ queued: false, reason: 'mail-off' });
  // 남용 방지: 회원당 1시간에 10건 예약
  const hour = Date.now() - 36e5;
  const cnt = (await d.prepare('SELECT COUNT(*) n FROM wsg_notice_mail WHERE user_id = ? AND created > ?').bind(u.id, hour).first()).n;
  if (cnt >= 10) return json({ queued: false, reason: 'limit' });
  const now = Date.now(), rem = remindAt(n.end, now);
  const q = d.prepare('INSERT OR REPLACE INTO wsg_notice_queue (user_id, url, kind, title, region, end, send_at, tries) VALUES (?, ?, ?, ?, ?, ?, ?, 0)');
  const stmts = [d.prepare('INSERT INTO wsg_notice_mail (user_id, created) VALUES (?, ?)').bind(u.id, now),
    q.bind(u.id, n.url, 'saved', n.title, n.region, n.end, now + DELAY_MS)];
  if (rem) stmts.push(q.bind(u.id, n.url, 'remind', n.title, n.region, n.end, rem));
  else stmts.push(d.prepare("DELETE FROM wsg_notice_queue WHERE user_id = ? AND url = ? AND kind = 'remind'").bind(u.id, n.url));
  await d.batch(stmts);
  return json({ queued: true, remind: !!rem });
}

export async function onRequestDelete({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env);
  const u = d ? await currentUser(request, d) : null;
  if (!u) return json({ error: '로그인이 필요해요' }, 401);
  let body; try { body = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  if (typeof body.url === 'string') await d.prepare('DELETE FROM wsg_notice_queue WHERE user_id = ? AND url = ?').bind(u.id, body.url.slice(0, 300)).run();
  return json({ ok: true });
}
