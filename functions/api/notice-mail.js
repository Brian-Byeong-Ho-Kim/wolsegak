// 저장한 청년 주거 공고 안내 메일
//   POST /api/notice-mail {title, region, end, url} → 로그인한 회원의 가입 이메일로 안내 메일 1통
// 키(RESEND_API_KEY, MAIL_FROM)가 없거나 이메일이 없는 회원이면 보내지 않고 {sent:false, reason}만 돌려준다.
import { json, db, currentUser, sameOrigin } from '../../lib/auth.js';
import { cleanNotices } from './saved.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env);
  const u = d ? await currentUser(request, d) : null;
  if (!u) return json({ error: '로그인이 필요해요' }, 401);
  let body; try { body = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
  const n = cleanNotices([body])[0];
  if (!n || !n.title) return json({ error: '공고를 확인해 주세요' }, 400);
  if (!u.email) return json({ sent: false, reason: 'no-email' });
  if (!(env.RESEND_API_KEY && env.MAIL_FROM)) return json({ sent: false, reason: 'mail-off' });
  // 남용 방지: 회원당 1시간에 10통
  await d.prepare('CREATE TABLE IF NOT EXISTS wsg_notice_mail (user_id TEXT NOT NULL, created INTEGER NOT NULL)').run();
  const hour = Date.now() - 36e5;
  const cnt = (await d.prepare('SELECT COUNT(*) n FROM wsg_notice_mail WHERE user_id = ? AND created > ?').bind(u.id, hour).first()).n;
  if (cnt >= 10) return json({ sent: false, reason: 'limit' });
  await d.prepare('INSERT INTO wsg_notice_mail (user_id, created) VALUES (?, ?)').bind(u.id, Date.now()).run();
  const mine = new URL(request.url).origin + '/me/';
  const end = n.end ? `공고 마감일 ${n.end}` : '마감일은 원문에서 확인하세요';
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM, to: [u.email], subject: '[월세각] 저장한 청년 주거 공고 안내',
      html: `<div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px"><h2 style="margin:0 0 12px">저장한 공고 안내</h2><p style="margin:0 0 6px"><b>${esc(n.title)}</b></p><p style="margin:0 0 14px;color:#6d635c">${esc(n.region)} · ${esc(end)}</p><p><a href="${esc(n.url)}" style="display:inline-block;background:#ff7a45;color:#fff;padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:700">LH 공고 원문 보기</a></p><p style="color:#6d635c;font-size:13px">접수 일정과 자격은 반드시 원문에서 확인하세요. 저장한 공고는 <a href="${esc(mine)}">마이페이지</a>에서 다시 볼 수 있어요.</p><p style="color:#9a8f87;font-size:12px">공고를 저장했을 때만 보내는 메일이에요. 마이페이지에서 저장을 해제해도 이 메일은 이미 발송된 상태예요.</p></div>`,
      text: `저장한 공고 안내\n${n.title}\n${n.region} · ${end}\n원문: ${n.url}\n\n접수 일정과 자격은 반드시 원문에서 확인하세요.\n마이페이지: ${mine}`,
    }),
  }).catch(() => null);
  return json({ sent: !!(r && r.ok), reason: r && r.ok ? '' : 'fail' });
}
