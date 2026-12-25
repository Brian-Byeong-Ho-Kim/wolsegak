// 「방 넘겨요」 게시판 (계약 승계 · 단기 양도) — 개인 직거래만, 올리면 바로 공개, 30일 뒤 목록에서 자동으로 내려감
//   GET  /api/rooms?sgg=&univ=&kind=&offset=   → 목록 (연락처 없음)
//   GET  /api/rooms?mine=1                     → 내 글
//   GET  /api/rooms/item?id=                   → 글 하나 (연락처는 로그인한 사람에게만)
//   GET  /api/rooms/photo?id=&i=               → 사진
//   POST /api/rooms                            → 글쓰기 {kind, sgg, dong, ..., photos:[dataURL]}
//   POST /api/rooms/action {id, action}        → 내 글: done(거래 완료) · renew(30일 연장) · delete
//   POST /api/rooms/report {id, reason}        → 신고 (3건이면 운영자 확인 전까지 숨김)
//   GET/POST /api/rooms/admin                  → 관리자: 신고·숨김 글 보기, 공개·숨김·삭제
import { json, db, currentUser, sameOrigin, sha256, requireAdmin } from '../../../lib/auth.js';
import { blocked, scam } from '../../../lib/filter.js';
import { notifyRoom, seekers } from '../../../lib/alerts.js';
import { enqueueAdmin } from '../../../lib/mail.js';

const DAYS = 30, MAX_PHOTO = 5, PHOTO_BYTES = 400 * 1024;
const PILOT = /^(11|28|41)/;   // 시범: 서울·인천·경기
const KINDS = ['succ', 'short'], HTYPES = ['villa', 'off', 'house', 'apt', 'etc'], SIZES = ['one', 'onehalf', 'two', 'three'];
export const OPTS = ['에어컨', '냉장고', '세탁기', '인덕션·가스레인지', '전자레인지', '침대', '책상', '옷장', '신발장', '와이파이', '엘리베이터', '주차', '베란다', '반려동물 가능', '전입신고 가능'];
const LIST = 'id, kind, sgg, dong, univ, stn, htype, size, area, floor, dep, rent, fee, move_in, lease_end, short_to, title, photos, status, created, expires';

const clip = (s, n) => String(s ?? '').replace(/[<>]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, n);
const int = (v, lo, hi) => { const n = Math.round(+v); return v !== '' && v != null && Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const ym = v => /^20\d\d-(0[1-9]|1[0-2])$/.test(v || '') ? v : null;
const ymd = v => /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v || '') ? v : null;
let INDEX = null, STN = null;
async function asset(env, request, path) { return (await env.ASSETS.fetch(new URL(path, request.url))).json(); }
async function places(env, request) {
  if (!INDEX) { try { const x = await asset(env, request, '/data/index.json'); INDEX = { sgg: new Map(x.sgg.map(s => [s.code, new Set(s.d || [])])), name: new Map(x.sgg.map(s => [s.code, s.name.split(' ').slice(1).join(' ') || s.name])), univ: new Set((x.univ || []).map(u => u.name)) }; } catch (e) { INDEX = { sgg: new Map(), name: new Map(), univ: new Set() }; } }
  return INDEX;
}
async function stations(env, request) {
  if (!STN) { try { STN = new Set((await asset(env, request, '/data/stations.json')).list.map(s => s.slug)); } catch (e) { STN = new Set(); } }
  return STN;
}
function b64ToBytes(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  const path = (params.path || []).join('/');
  const d = await db(env);
  if (!d) return json({ error: 'D1(STATS_DB)이 연결되지 않았어요' }, 503);
  const url = new URL(request.url), q = url.searchParams, now = Date.now();
  const M = request.method;
  if (M !== 'GET' && !sameOrigin(request)) return json({ error: 'forbidden' }, 403);

  // ---------- 목록 ----------
  if (path === '' && M === 'GET') {
    if (q.get('mine')) {
      const u = await currentUser(request, d);
      if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
      const { results } = await d.prepare(`SELECT ${LIST}, views FROM wsg_rooms WHERE user_id = ? ORDER BY id DESC LIMIT 50`).bind(u.id).all();
      return json({ list: results, now });
    }
    const w = ["status = 'open'", 'expires > ?'], a = [now];
    if (/^\d{5}$/.test(q.get('sgg') || '')) { w.push('sgg = ?'); a.push(q.get('sgg')); }
    else if (/^\d{2}$/.test(q.get('sido') || '')) { w.push('substr(sgg, 1, 2) = ?'); a.push(q.get('sido')); }
    if (q.get('univ')) { w.push('univ = ?'); a.push(clip(q.get('univ'), 60)); }
    if (KINDS.includes(q.get('kind'))) { w.push('kind = ?'); a.push(q.get('kind')); }
    const off = int(q.get('offset'), 0, 5000) || 0;
    const { results } = await d.prepare(`SELECT ${LIST} FROM wsg_rooms WHERE ${w.join(' AND ')} ORDER BY id DESC LIMIT 31 OFFSET ${off}`).bind(...a).all();
    return json({ list: results.slice(0, 30), more: results.length > 30, now }, 200, { 'cache-control': 'public, max-age=30' });
  }

  // ---------- 글 하나 ----------
  if (path === 'item' && M === 'GET') {
    const id = int(q.get('id'), 1, 1e12);
    const r = id && await d.prepare('SELECT * FROM wsg_rooms WHERE id = ?').bind(id).first();
    if (!r) return json({ error: '없는 글이에요' }, 404);
    const u = await currentUser(request, d);
    const mine = !!(u && u.id === r.user_id);
    if (!mine && (r.status === 'hidden' || r.status === 'reported')) return json({ error: '신고가 들어와 운영자가 확인 중인 글이에요' }, 410);
    if (!mine) await d.prepare('UPDATE wsg_rooms SET views = views + 1 WHERE id = ?').bind(id).run();
    const { user_id, reports, ...pub } = r;
    if (!u) delete pub.contact;
    return json({ room: pub, mine, login: !!u, now, seekers: await seekers(d, r.sgg).catch(() => 0) });
  }

  // ---------- 이 지역에서 방을 찾는 사람 수 ----------
  if (path === 'seekers' && M === 'GET') return json({ seekers: /^\d{5}$/.test(q.get('sgg') || '') ? await seekers(d, q.get('sgg')) : 0 });

  // ---------- 사진 ----------
  if (path === 'photo' && M === 'GET') {
    const id = int(q.get('id'), 1, 1e12), i = int(q.get('i'), 0, MAX_PHOTO - 1) ?? 0;
    const p = id && await d.prepare('SELECT mime, data FROM wsg_room_photos WHERE room_id = ? AND idx = ?').bind(id, i).first();
    if (!p) return new Response('', { status: 404 });
    return new Response(p.data instanceof ArrayBuffer ? p.data : new Uint8Array(p.data), { headers: { 'content-type': p.mime, 'cache-control': 'public, max-age=86400' } });
  }

  // ---------- 신고 ----------
  if (path === 'report' && M === 'POST') {
    const b = await request.json().catch(() => ({}));
    const id = int(b.id, 1, 1e12); if (!id) return json({ error: '잘못된 요청이에요' }, 400);
    const u = await currentUser(request, d);
    const who = u ? 'u:' + u.id : 'ip:' + (await sha256((request.headers.get('cf-connecting-ip') || '') + '|wsg-room')).slice(0, 24);
    const r = await d.prepare('INSERT OR IGNORE INTO wsg_room_reports (room_id, who, reason, created) VALUES (?, ?, ?, ?)').bind(id, who, clip(b.reason, 100), new Date().toISOString()).run();
    if (r.meta?.changes) {
      await d.prepare('UPDATE wsg_rooms SET reports = reports + 1 WHERE id = ?').bind(id).run();
      await d.prepare("UPDATE wsg_rooms SET status = 'reported' WHERE id = ? AND status = 'open' AND reports >= 3").bind(id).run();
      const rr = await d.prepare('SELECT title, reports, status FROM wsg_rooms WHERE id = ?').bind(id).first();
      if (rr) await enqueueAdmin(d, env, { key: `rep:room:${id}:${who}`, subject: `[월세각 관리] 방 넘겨요 신고 (${rr.reports}건)`, lead: `「${rr.title}」 글에 신고가 들어왔어요.${rr.status === 'reported' ? ' 3건이 모여 숨겨졌어요.' : ''}`, lines: [clip(b.reason, 100) ? '신고 이유: ' + clip(b.reason, 100) : ''].filter(Boolean), url: url.origin + '/admin/rooms/' }).catch(() => {});
    }
    return json({ ok: true });
  }

  // ---------- 내 글 관리 ----------
  if (path === 'action' && M === 'POST') {
    const u = await currentUser(request, d);
    if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
    const b = await request.json().catch(() => ({}));
    const id = int(b.id, 1, 1e12);
    const r = id && await d.prepare('SELECT id, status FROM wsg_rooms WHERE id = ? AND user_id = ?').bind(id, u.id).first();
    if (!r) return json({ error: '내 글이 아니에요' }, 404);
    if (b.action === 'done') await d.prepare("UPDATE wsg_rooms SET status = 'done' WHERE id = ?").bind(id).run();
    else if (b.action === 'renew') {
      if (r.status === 'reported' || r.status === 'hidden') return json({ error: '신고로 숨겨진 글은 연장할 수 없어요' }, 400);
      await d.prepare("UPDATE wsg_rooms SET status = 'open', expires = ? WHERE id = ?").bind(now + DAYS * 864e5, id).run();
    } else if (b.action === 'delete') await d.batch([
      d.prepare('DELETE FROM wsg_room_photos WHERE room_id = ?').bind(id),
      d.prepare('DELETE FROM wsg_room_reports WHERE room_id = ?').bind(id),
      d.prepare('DELETE FROM wsg_rooms WHERE id = ?').bind(id),
    ]);
    else return json({ error: 'action은 done·renew·delete 중 하나예요' }, 400);
    return json({ ok: true });
  }

  // ---------- 관리자 ----------
  if (path === 'admin') {
    const { err } = await requireAdmin(request, env);
    if (err) return err;
    if (M === 'GET') {
      const st = ['reported', 'hidden', 'open', 'done'].includes(q.get('status')) ? q.get('status') : 'reported';
      const { results } = await d.prepare(`SELECT r.*, u.nickname, u.email, (SELECT GROUP_CONCAT(reason, ' / ') FROM wsg_room_reports p WHERE p.room_id = r.id AND reason <> '') AS report_reasons FROM wsg_rooms r LEFT JOIN wsg_users u ON u.id = r.user_id WHERE r.status = ? ORDER BY r.id DESC LIMIT 300`).bind(st).all();
      const c = await d.prepare('SELECT status, COUNT(*) n FROM wsg_rooms GROUP BY status').all();
      return json({ status: st, counts: Object.fromEntries(c.results.map(r => [r.status, r.n])), list: results, now });
    }
    const b = await request.json().catch(() => ({}));
    const id = int(b.id, 1, 1e12); if (!id) return json({ error: 'id가 필요해요' }, 400);
    if (b.action === 'ok') await d.batch([d.prepare("UPDATE wsg_rooms SET status = 'open', reports = 0 WHERE id = ?").bind(id), d.prepare('DELETE FROM wsg_room_reports WHERE room_id = ?').bind(id)]);
    else if (b.action === 'hide') await d.prepare("UPDATE wsg_rooms SET status = 'hidden' WHERE id = ?").bind(id).run();
    else if (b.action === 'delete') await d.batch([d.prepare('DELETE FROM wsg_room_photos WHERE room_id = ?').bind(id), d.prepare('DELETE FROM wsg_room_reports WHERE room_id = ?').bind(id), d.prepare('DELETE FROM wsg_rooms WHERE id = ?').bind(id)]);
    else return json({ error: 'action은 ok·hide·delete 중 하나예요' }, 400);
    return json({ ok: true });
  }

  // ---------- 글쓰기 ----------
  if (path === '' && M === 'POST') {
    const u = await currentUser(request, d);
    if (!u) return json({ error: '로그인이 필요해요', code: 'login' }, 401);
    const b = await request.json().catch(() => null);
    if (!b || typeof b !== 'object') return json({ error: '잘못된 요청이에요' }, 400);
    const P = await places(env, request);
    const kind = KINDS.includes(b.kind) ? b.kind : null;
    if (!kind) return json({ error: '글 종류(계약 승계·단기 양도)를 골라 주세요' }, 400);
    const sgg = String(b.sgg || ''), dong = clip(b.dong, 30), dongs = P.sgg.get(sgg);
    if (!dongs) return json({ error: '시·군·구를 목록에서 골라 주세요', field: 'sggQ' }, 400);
    if (!PILOT.test(sgg)) return json({ error: '지금은 서울·인천·경기 지역만 올릴 수 있어요. 곧 넓힐게요', field: 'sggQ' }, 400);
    if (!dong || (dongs.size && !dongs.has(dong))) return json({ error: '동네를 목록에서 골라 주세요', field: 'dong' }, 400);
    const univ = P.univ.has(b.univ) ? b.univ : null;
    let stn = clip(b.stn, 60) || null; if (stn && !(await stations(env, request)).has(stn)) stn = null;
    const o = {
      htype: HTYPES.includes(b.htype) ? b.htype : 'etc', size: SIZES.includes(b.size) ? b.size : 'one',
      area: b.area === '' || b.area == null ? null : Math.round(Math.min(Math.max(+b.area || 0, 0), 100) * 10) / 10 || null,
      floor: clip(b.floor, 10) || null,
      dep: int(b.dep, 0, 200000), rent: int(b.rent, 0, 1000), fee: int(b.fee, 0, 100),
      move_in: ymd(b.move_in), lease_end: ym(b.lease_end), short_to: ymd(b.short_to),
      opts: Array.isArray(b.opts) ? [...new Set(b.opts.filter(x => OPTS.includes(x)))].join(',') : '',
      title: clip(b.title, 40), body: String(b.body ?? '').replace(/[<>]/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 800),
      contact: String(b.contact || '').trim(),
      landlord_ok: b.landlord_ok ? 1 : 0,
    };
    if (o.dep == null || o.rent == null) return json({ error: '보증금과 월세를 만원 단위로 적어 주세요 (전세면 월세 0)', field: 'dep' }, 400);
    if (!o.move_in) return json({ error: '입주 가능한 날을 골라 주세요', field: 'move_in' }, 400);
    if (kind === 'succ' && !o.lease_end) return json({ error: '남은 계약이 끝나는 달을 골라 주세요', field: 'lease_end' }, 400);
    if (kind === 'short' && (!o.short_to || o.short_to <= o.move_in)) return json({ error: '단기 양도가 끝나는 날을 입주일 뒤로 골라 주세요', field: 'short_to' }, 400);
    if (!o.landlord_ok) return json({ error: kind === 'short' ? '집주인 동의를 받아야 단기 양도를 올릴 수 있어요' : '집주인에게 새 세입자와 계약할 수 있는지 확인해야 올릴 수 있어요', field: 'landlord_ok' }, 400);
    if (!/^https:\/\/open\.kakao\.com\/o\/[A-Za-z0-9]{4,20}$/.test(o.contact)) return json({ error: '연락받을 카카오 오픈채팅 링크(https://open.kakao.com/o/…)를 넣어 주세요', field: 'contact' }, 400);
    if (o.title.length < 4) return json({ error: '제목을 4자 이상 적어 주세요', field: 'title' }, 400);
    for (const k of ['title', 'body', 'floor']) { const why = blocked(o[k]) || scam(o[k]); if (why) return json({ error: why, field: k }, 400); }
    // 사진: 브라우저에서 줄이고 다시 저장해 위치 정보(EXIF)를 지운 JPEG·WEBP만
    const photos = [];
    for (const p of (Array.isArray(b.photos) ? b.photos : []).slice(0, MAX_PHOTO)) {
      const m = /^data:(image\/(?:jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(p || '');
      if (!m) return json({ error: '사진 형식을 읽지 못했어요. 다시 골라 주세요' }, 400);
      const bytes = b64ToBytes(m[2]);
      if (bytes.length > PHOTO_BYTES) return json({ error: '사진이 너무 커요. 다시 골라 주세요' }, 400);
      photos.push({ mime: m[1], bytes });
    }
    const day = new Date(now - 864e5).toISOString();
    const c = await d.prepare("SELECT SUM(created > ?) AS today, SUM(status = 'open' AND expires > ?) AS open FROM wsg_rooms WHERE user_id = ?").bind(day, now, u.id).first();
    if ((c?.today || 0) >= 3) return json({ error: '글은 하루 3개까지 올릴 수 있어요' }, 429);
    if ((c?.open || 0) >= 3) return json({ error: '올려 둔 글이 3개예요. 거래가 끝난 글은 「거래 완료」로 바꿔 주세요' }, 429);
    const r = await d.prepare(`INSERT INTO wsg_rooms (user_id, kind, sgg, dong, univ, stn, htype, size, area, floor, dep, rent, fee, move_in, lease_end, short_to, opts, title, body, contact, landlord_ok, photos, status, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`)
      .bind(u.id, kind, sgg, dong, univ, stn, o.htype, o.size, o.area, o.floor, o.dep, o.rent, o.fee, o.move_in, kind === 'succ' ? o.lease_end : null, kind === 'short' ? o.short_to : null, o.opts, o.title, o.body, o.contact, o.landlord_ok, photos.length, new Date(now).toISOString(), now + DAYS * 864e5).run();
    const id = r.meta?.last_row_id;
    if (id && photos.length) await d.batch(photos.map((p, i) => d.prepare('INSERT INTO wsg_room_photos (room_id, idx, mime, data) VALUES (?, ?, ?, ?)').bind(id, i, p.mime, p.bytes)));
    let notified = 0;
    if (id) try { notified = await notifyRoom(d, { id, user_id: u.id, kind, sgg, univ, title: o.title, dep: o.dep, rent: o.rent, fee: o.fee, move_in: o.move_in }, url.origin, `${P.name.get(sgg) || ''} ${dong}`.trim()); } catch (e) {}
    return json({ ok: true, id, notified });
  }
  return json({ error: 'not found' }, 404);
}
