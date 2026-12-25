// 예약된 공고 안내 메일 발송 (5분마다 GitHub Actions가 호출)
//   POST /api/notice-mail/run   헤더 x-cron-secret: CRON_SECRET 환경변수와 같아야 한다
import { json, db } from '../../../lib/auth.js';
import { flushMail } from '../../../lib/mail.js';

const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const same = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };

function mail(kind, n, origin) {
  const mine = origin + '/me/', end = n.end ? `공고 마감일 ${n.end}` : '마감일은 원문에서 확인하세요';
  const head = kind === 'remind' ? '공고 마감 3일 전이에요' : '저장한 공고 안내';
  const lead = kind === 'remind' ? '저장해 둔 공고의 마감이 3일 남았어요. 접수 일정과 제출 서류를 다시 확인해 보세요.' : '저장한 공고예요. 마감이 다가오면 3일 전에 한 번 더 알려 드려요.';
  return {
    subject: kind === 'remind' ? '[월세각] 저장한 공고 마감 3일 전' : '[월세각] 저장한 청년 주거 공고 안내',
    html: `<div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px"><h2 style="margin:0 0 12px">${head}</h2><p style="margin:0 0 6px"><b>${esc(n.title)}</b></p><p style="margin:0 0 10px;color:#6d635c">${esc(n.region || '')} · ${esc(end)}</p><p style="margin:0 0 14px">${lead}</p><p><a href="${esc(n.url)}" style="display:inline-block;background:#ff7a45;color:#fff;padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:700">LH 공고 원문 보기</a></p><p style="color:#6d635c;font-size:13px">접수 일정과 자격은 반드시 원문에서 확인하세요. 저장한 공고는 <a href="${esc(mine)}">마이페이지</a>에서 해제할 수 있어요. 해제하면 남은 알림도 보내지 않아요.</p></div>`,
    text: `${head}\n${n.title}\n${n.region || ''} · ${end}\n${lead}\n원문: ${n.url}\n\n접수 일정과 자격은 반드시 원문에서 확인하세요.\n마이페이지: ${mine}`,
  };
}

export async function onRequestPost({ request, env }) {
  if (!env.CRON_SECRET) return json({ error: 'not configured' }, 503);
  if (!same(request.headers.get('x-cron-secret') || '', env.CRON_SECRET)) return json({ error: 'forbidden' }, 403);
  const d = await db(env);
  if (!d) return json({ error: 'no db' }, 503);
  if (!(env.RESEND_API_KEY && env.MAIL_FROM)) return json({ error: 'mail off' }, 503);
  const origin = new URL(request.url).origin;
  const { results } = await d.prepare('SELECT * FROM wsg_notice_queue WHERE send_at <= ? ORDER BY send_at LIMIT 25').bind(Date.now()).all();
  let sent = 0, skipped = 0, failed = 0;
  for (const j of results) {
    const key = [j.user_id, j.url, j.kind];
    const drop = () => d.prepare('DELETE FROM wsg_notice_queue WHERE user_id = ? AND url = ? AND kind = ?').bind(...key).run();
    // 아직 저장 중인 공고인지, 회원 이메일이 있는지, 마감이 안 지났는지 확인
    const u = await d.prepare('SELECT email FROM wsg_users WHERE id = ?').bind(j.user_id).first();
    const row = await d.prepare('SELECT data FROM wsg_saved WHERE user_id = ?').bind(j.user_id).first();
    let still = false; try { still = (JSON.parse(row?.data || '{}').notices || []).some(x => x.url === j.url); } catch {}
    const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10).replaceAll('-', '.');
    if (!u?.email || !still || (j.kind === 'remind' && j.end && j.end < today)) { await drop(); skipped++; continue; }
    const m = mail(j.kind, j, origin);
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [u.email], subject: m.subject, html: m.html, text: m.text }),
    }).catch(() => null);
    if (r && r.ok) { await drop(); sent++; }
    else if (j.tries >= 2) { await drop(); failed++; }
    else { await d.prepare('UPDATE wsg_notice_queue SET tries = tries + 1, send_at = ? WHERE user_id = ? AND url = ? AND kind = ?').bind(Date.now() + 10 * 6e4, ...key).run(); failed++; }
  }
  // 커뮤니티 알림(방 구해요·관심 지역·동네 질문·신고)도 같은 5분 주기로 보낸다
  let community = null; try { community = await flushMail(d, env); } catch (e) { community = { error: String(e).slice(0, 200) }; }
  return json({ due: results.length, sent, skipped, failed, community });
}
