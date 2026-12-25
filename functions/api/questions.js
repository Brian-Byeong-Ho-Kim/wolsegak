// 동네 질문·답변 「이 동네 살아본 분께」
//   GET    /api/questions?sgg=&dong=            → 질문과 답변 (공개된 것만)
//   POST   /api/questions {sgg, dong, body}     → 질문 (로그인, 바로 공개, 그 동네 리뷰를 쓴 사람에게 메일)
//   POST   /api/questions {answer:qid, body}    → 답변 (로그인, 질문한 사람에게 메일)
//   POST   /api/questions {report:{kind:'q'|'a', id}, reason}
//   DELETE /api/questions?kind=q|a&id=          → 내 질문·답변 지우기
//   GET/POST /api/questions?admin=1             → 관리자: 신고로 숨겨진 질문·답변 보기, 공개·숨김·삭제
import { json, db, currentUser, sameOrigin, sha256, requireAdmin } from '../../lib/auth.js';
import { blocked } from '../../lib/filter.js';
import { enqueue, enqueueAdmin } from '../../lib/mail.js';

const clip = (s, n) => String(s ?? '').replace(/[<>]/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const int = (v, lo, hi) => { const n = Math.round(+v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
let INDEX = null;
async function places(env, request) {
  if (!INDEX) { try { const x = await (await env.ASSETS.fetch(new URL('/data/index.json', request.url))).json(); INDEX = new Map(x.sgg.map(s => [s.code, { name: s.name.split(' ').slice(1).join(' ') || s.name, dongs: new Set(s.d || []) }])); } catch (e) { INDEX = new Map(); } }
  return INDEX;
}

export async function onRequestGet({ request, env }) {
  const d = await db(env); if (!d) return json({ error: 'no db' }, 503);
  const q = new URL(request.url).searchParams;
  if (q.get('admin')) {
    const { err } = await requireAdmin(request, env); if (err) return err;
    const st = ['reported', 'hidden', 'ok'].includes(q.get('status')) ? q.get('status') : 'reported';
    const { results: qs } = await d.prepare("SELECT 'q' AS kind, x.id, x.sgg, x.dong, x.body, x.reports, x.status, x.created, NULL AS q_body, u.email, (SELECT GROUP_CONCAT(reason, ' / ') FROM wsg_cm_reports p WHERE p.kind = 'q' AND p.ref_id = x.id AND reason <> '') AS report_reasons FROM wsg_questions x LEFT JOIN wsg_users u ON u.id = x.user_id WHERE x.status = ? ORDER BY x.id DESC LIMIT 200").bind(st).all();
    const { results: as } = await d.prepare("SELECT 'a' AS kind, a.id, x.sgg, x.dong, a.body, a.reports, a.status, a.created, x.body AS q_body, u.email, (SELECT GROUP_CONCAT(reason, ' / ') FROM wsg_cm_reports p WHERE p.kind = 'a' AND p.ref_id = a.id AND reason <> '') AS report_reasons FROM wsg_answers a JOIN wsg_questions x ON x.id = a.q_id LEFT JOIN wsg_users u ON u.id = a.user_id WHERE a.status = ? ORDER BY a.id DESC LIMIT 200").bind(st).all();
    return json({ status: st, list: qs.concat(as).sort((a, b) => String(b.created).localeCompare(String(a.created))) });
  }
  const sgg = /^\d{5}$/.test(q.get('sgg') || '') ? q.get('sgg') : '', dong = clip(q.get('dong'), 30);
  if (!sgg) return json({ error: 'sgg가 필요해요' }, 400);
  const u = await currentUser(request, d);
  const { results: qs } = await d.prepare(`SELECT x.id, x.dong, x.body, x.created, x.user_id = ? AS mine FROM wsg_questions x WHERE x.status = 'ok' AND x.sgg = ? ${dong ? 'AND x.dong = ?' : ''} ORDER BY x.id DESC LIMIT 30`).bind(u ? u.id : '', sgg, ...(dong ? [dong] : [])).all();
  let ans = [];
  if (qs.length) {
    const ids = qs.map(x => x.id);
    ans = (await d.prepare(`SELECT a.id, a.q_id, a.body, a.created, a.user_id = ? AS mine, EXISTS(SELECT 1 FROM wsg_reviews r JOIN wsg_questions x ON x.id = a.q_id WHERE r.user_id = a.user_id AND r.status = 'ok' AND r.sgg = x.sgg AND r.dong = x.dong) AS lived FROM wsg_answers a WHERE a.status = 'ok' AND a.q_id IN (${ids.map(() => '?').join(',')}) ORDER BY a.id`).bind(u ? u.id : '', ...ids).all()).results;
  }
  const list = qs.map(x => ({ ...x, mine: !!x.mine, created: String(x.created).slice(0, 10), answers: ans.filter(a => a.q_id === x.id).map(a => ({ id: a.id, body: a.body, created: String(a.created).slice(0, 10), mine: !!a.mine, lived: !!a.lived })) }));
  return json({ list, login: !!u });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env); if (!d) return json({ error: 'no db' }, 503);
  const url = new URL(request.url), b = await request.json().catch(() => ({}));
  const u = await currentUser(request, d);

  if (url.searchParams.get('admin')) {
    const { err } = await requireAdmin(request, env); if (err) return err;
    const T = b.kind === 'a' ? 'wsg_answers' : 'wsg_questions', id = int(b.id, 1, 1e12), K = b.kind === 'a' ? 'a' : 'q';
    if (!id) return json({ error: 'id가 필요해요' }, 400);
    if (b.action === 'ok') await d.batch([d.prepare(`UPDATE ${T} SET status = 'ok', reports = 0 WHERE id = ?`).bind(id), d.prepare('DELETE FROM wsg_cm_reports WHERE kind = ? AND ref_id = ?').bind(K, id)]);
    else if (b.action === 'hide') await d.prepare(`UPDATE ${T} SET status = 'hidden' WHERE id = ?`).bind(id).run();
    else if (b.action === 'delete') await d.batch([d.prepare('DELETE FROM wsg_cm_reports WHERE kind = ? AND ref_id = ?').bind(K, id), ...(K === 'q' ? [d.prepare('DELETE FROM wsg_answers WHERE q_id = ?').bind(id)] : []), d.prepare(`DELETE FROM ${T} WHERE id = ?`).bind(id)]);
    else return json({ error: 'action은 ok·hide·delete 중 하나예요' }, 400);
    return json({ ok: true });
  }

  if (b.report) {
    const K = b.report.kind === 'a' ? 'a' : 'q', T = K === 'a' ? 'wsg_answers' : 'wsg_questions', id = int(b.report.id, 1, 1e12);
    if (!id) return json({ error: '잘못된 요청이에요' }, 400);
    const who = u ? 'u:' + u.id : 'ip:' + (await sha256((request.headers.get('cf-connecting-ip') || '') + '|wsg-qa')).slice(0, 24);
    const r = await d.prepare('INSERT OR IGNORE INTO wsg_cm_reports (kind, ref_id, who, reason, created) VALUES (?, ?, ?, ?, ?)').bind(K, id, who, clip(b.reason, 100), new Date().toISOString()).run();
    if (r.meta?.changes) {
      await d.prepare(`UPDATE ${T} SET reports = reports + 1 WHERE id = ?`).bind(id).run();
      await d.prepare(`UPDATE ${T} SET status = 'reported' WHERE id = ? AND status = 'ok' AND reports >= 3`).bind(id).run();
      const rr = await d.prepare(`SELECT body, reports, status FROM ${T} WHERE id = ?`).bind(id).first();
      if (rr) await enqueueAdmin(d, env, { key: `rep:${K}:${id}:${who}`, subject: `[월세각 관리] 동네 ${K === 'a' ? '답변' : '질문'} 신고 (${rr.reports}건)`, lead: (rr.status === 'reported' ? '신고 3건이 모여 숨겨졌어요. ' : '') + '내용: ' + rr.body.slice(0, 120), lines: [clip(b.reason, 100) ? '신고 이유: ' + clip(b.reason, 100) : ''].filter(Boolean), url: url.origin + '/admin/reviews/' }).catch(() => {});
    }
    return json({ ok: true });
  }

  if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
  const body = clip(b.body, 300);
  if (body.length < 5) return json({ error: '5자 이상 적어 주세요' }, 400);
  const why = blocked(body); if (why) return json({ error: why }, 400);
  const day = new Date(Date.now() - 864e5).toISOString();

  if (b.answer != null) {
    const qid = int(b.answer, 1, 1e12);
    const x = qid && await d.prepare("SELECT id, user_id, sgg, dong, body FROM wsg_questions WHERE id = ? AND status = 'ok'").bind(qid).first();
    if (!x) return json({ error: '없는 질문이에요' }, 404);
    const c = (await d.prepare('SELECT COUNT(*) n FROM wsg_answers WHERE user_id = ? AND created > ?').bind(u.id, day).first()).n;
    if (c >= 10) return json({ error: '답변은 하루 10개까지 쓸 수 있어요' }, 429);
    const r = await d.prepare("INSERT INTO wsg_answers (q_id, user_id, body, status, created) VALUES (?, ?, ?, 'ok', ?)").bind(qid, u.id, body, new Date().toISOString()).run();
    if (x.user_id !== u.id) try {
      const P = await places(env, request), gu = P.get(x.sgg)?.name || '';
      await enqueue(d, { key: `ans:${r.meta?.last_row_id}`, userId: x.user_id, delayMin: 1, subject: `[월세각] ${gu} ${x.dong} 질문에 답변이 달렸어요`, lead: `「${x.body.slice(0, 60)}」`, lines: ['답변: ' + body.slice(0, 200)], button: '답변 보러 가기', url: b.page && /^\/(?!\/)[^\s\\]*$/.test(b.page) ? url.origin + b.page : url.origin + `/review/?sgg=${x.sgg}&dong=${encodeURIComponent(x.dong)}` });
    } catch (e) {}
    return json({ ok: true, id: r.meta?.last_row_id });
  }

  const P = await places(env, request);
  const sgg = String(b.sgg || ''), dong = clip(b.dong, 30), pl = P.get(sgg);
  if (!pl) return json({ error: '지역을 다시 골라 주세요' }, 400);
  if (!dong || (pl.dongs.size && !pl.dongs.has(dong))) return json({ error: '동네를 골라 주세요', field: 'dong' }, 400);
  const c = (await d.prepare('SELECT COUNT(*) n FROM wsg_questions WHERE user_id = ? AND created > ?').bind(u.id, day).first()).n;
  if (c >= 3) return json({ error: '질문은 하루 3개까지 쓸 수 있어요' }, 429);
  const r = await d.prepare("INSERT INTO wsg_questions (user_id, sgg, dong, body, status, created) VALUES (?, ?, ?, ?, 'ok', ?)").bind(u.id, sgg, dong, body, new Date().toISOString()).run();
  const qid = r.meta?.last_row_id;
  // 그 동네에 리뷰를 쓴 사람(최대 30명)에게 질문을 보낸다
  let asked = 0;
  if (qid) try {
    const { results } = await d.prepare("SELECT DISTINCT user_id FROM wsg_reviews WHERE sgg = ? AND dong = ? AND status = 'ok' AND user_id <> ? ORDER BY id DESC LIMIT 30").bind(sgg, dong, u.id).all();
    const page = b.page && /^\/(?!\/)[^\s\\]*$/.test(b.page) ? url.origin + b.page : url.origin + `/review/?sgg=${sgg}&dong=${encodeURIComponent(dong)}`;
    for (const x of results) { await enqueue(d, { key: `q:${qid}:${x.user_id}`, userId: x.user_id, delayMin: 1, subject: `[월세각] ${pl.name} ${dong}에 사는 분께 질문이 왔어요`, lead: '이 동네 리뷰를 남겨 주셔서, 이 동네를 알아보는 분의 질문을 전해 드려요.', lines: [`「${body.slice(0, 200)}」`], button: '답변하러 가기', url: page }); asked++; }
  } catch (e) {}
  return json({ ok: true, id: qid, asked });
}

export async function onRequestDelete({ request, env }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const d = await db(env); const u = d && await currentUser(request, d);
  if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
  const q = new URL(request.url).searchParams, id = int(q.get('id'), 1, 1e12);
  if (q.get('kind') === 'a') await d.prepare('DELETE FROM wsg_answers WHERE id = ? AND user_id = ?').bind(id, u.id).run();
  else {
    const own = await d.prepare('SELECT 1 FROM wsg_questions WHERE id = ? AND user_id = ?').bind(id, u.id).first();
    if (own) await d.batch([d.prepare('DELETE FROM wsg_answers WHERE q_id = ?').bind(id), d.prepare('DELETE FROM wsg_questions WHERE id = ?').bind(id)]);
  }
  return json({ ok: true });
}
