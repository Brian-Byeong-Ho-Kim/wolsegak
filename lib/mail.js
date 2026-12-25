// 커뮤니티 알림 메일 대기열 (방 구해요·관심 지역 새 글·동네 질문·신고 알림)
// 넣기만 하고, 실제 발송은 5분마다 도는 /api/notice-mail/run 이 처리한다(GitHub Actions 워크플로는 그대로 둔다).
// key가 같으면 한 번만 넣는다(같은 사람에게 같은 글 알림이 두 번 가지 않게).
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function ensureMailQueue(d) {
  await d.prepare('CREATE TABLE IF NOT EXISTS wsg_mail_queue (key TEXT PRIMARY KEY, user_id TEXT, to_email TEXT, subject TEXT NOT NULL, html TEXT NOT NULL, text TEXT NOT NULL, send_at INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0)').run();
}
export async function enqueue(d, { key, userId = null, to = null, subject, lead, lines = [], button, url, foot = '', delayMin = 0 }) {
  await ensureMailQueue(d);
  const html = `<div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px"><h2 style="margin:0 0 12px">${esc(subject.replace(/^\[월세각\]\s*/, ''))}</h2><p style="margin:0 0 12px">${esc(lead)}</p>${lines.map(l => `<p style="margin:0 0 6px;color:#3f3a36">${esc(l)}</p>`).join('')}${url ? `<p style="margin:16px 0"><a href="${esc(url)}" style="display:inline-block;background:#ff7a45;color:#fff;padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:700">${esc(button || '보러 가기')}</a></p>` : ''}<p style="color:#6d635c;font-size:13px">${esc(foot || '알림은 월세각 마이페이지에서 끄거나 바꿀 수 있어요.')}</p></div>`;
  const text = [subject, lead, ...lines, url ? `${button || '보러 가기'}: ${url}` : '', foot || '알림은 월세각 마이페이지에서 끄거나 바꿀 수 있어요.'].filter(Boolean).join('\n');
  await d.prepare('INSERT OR IGNORE INTO wsg_mail_queue (key, user_id, to_email, subject, html, text, send_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(key, userId, to, subject, html, text, Date.now() + delayMin * 6e4).run();
}
// 관리자에게(ADMIN_EMAILS) 바로 보낼 메일
export async function enqueueAdmin(d, env, { key, subject, lead, lines, url }) {
  const to = String(env.ADMIN_EMAILS || '').split(',').map(s => s.trim()).filter(Boolean);
  for (const t of to) await enqueue(d, { key: key + '|' + t, to: t, subject, lead, lines, url, button: '관리자 화면 열기', foot: '월세각 관리자 알림이에요.' });
}
// 대기열 처리 (run.js에서 부른다)
export async function flushMail(d, env, limit = 30) {
  await ensureMailQueue(d);
  const { results } = await d.prepare('SELECT * FROM wsg_mail_queue WHERE send_at <= ? ORDER BY send_at LIMIT ?').bind(Date.now(), limit).all();
  let sent = 0, skipped = 0, failed = 0;
  for (const j of results) {
    const drop = () => d.prepare('DELETE FROM wsg_mail_queue WHERE key = ?').bind(j.key).run();
    let to = j.to_email;
    if (!to && j.user_id) to = (await d.prepare('SELECT email FROM wsg_users WHERE id = ?').bind(j.user_id).first())?.email;
    if (!to) { await drop(); skipped++; continue; }
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject: j.subject, html: j.html, text: j.text }),
    }).catch(() => null);
    if (r && r.ok) { await drop(); sent++; }
    else if (j.tries >= 2) { await drop(); failed++; }
    else { await d.prepare('UPDATE wsg_mail_queue SET tries = tries + 1, send_at = ? WHERE key = ?').bind(Date.now() + 10 * 6e4, j.key).run(); failed++; }
  }
  return { due: results.length, sent, skipped, failed };
}
