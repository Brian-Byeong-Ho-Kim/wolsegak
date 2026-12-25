// 로그인 공통 (Cloudflare Pages Functions + D1)
// 저장하는 것: 회원 번호, 로그인 방식별 고유 ID, 이메일(받은 경우), 닉네임, 세션(해시), 저장한 관심 지역·비교 목록.
// 비밀번호는 저장하지 않는다(이메일은 일회용 로그인 링크).
export const SESSION_DAYS = 30;
export const COOKIE = 'wsg_sid';

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export function rand(bytes = 32) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function sha256(s) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function cookies(request) {
  const out = {};
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
export function setCookie(name, value, { maxAge, secure = true, path = '/' } = {}) {
  return `${name}=${encodeURIComponent(value)}; Path=${path}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}${maxAge != null ? `; Max-Age=${maxAge}` : ''}`;
}
export const isLocal = request => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(request.url).hostname);

export async function db(env) {
  const d = env.STATS_DB || env.DB;
  if (!d) return null;
  if (!db.ready) {
    await d.batch([
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_users (id TEXT PRIMARY KEY, email TEXT, nickname TEXT, created TEXT NOT NULL, last_login TEXT)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_users_email ON wsg_users(email)'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_accounts (provider TEXT NOT NULL, provider_id TEXT NOT NULL, user_id TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY (provider, provider_id))'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_sessions (id_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL)'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_login_tokens (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, ip TEXT, expires INTEGER NOT NULL, created INTEGER NOT NULL)'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_saved (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated TEXT NOT NULL)'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_notice_queue (user_id TEXT NOT NULL, url TEXT NOT NULL, kind TEXT NOT NULL, title TEXT, region TEXT, end TEXT, send_at INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, url, kind))'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_notice_queue_due ON wsg_notice_queue(send_at)'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_notice_mail (user_id TEXT NOT NULL, created INTEGER NOT NULL)'),
      // 동네 리뷰 「여기 어때요」: 건물 주소·동호수는 받지 않는다. status: ok(공개, 쓰면 바로) · pending(신고 3건 이상, 운영자 확인 전까지 숨김) · hidden(운영자가 숨김)
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, sgg TEXT NOT NULL, dong TEXT NOT NULL, stn TEXT, kind TEXT, htype TEXT, dep INTEGER, rent INTEGER, fee INTEGER, year INTEGER, r_value INTEGER, r_quiet INTEGER, r_care INTEGER, good TEXT, bad TEXT, tags TEXT, status TEXT NOT NULL DEFAULT \'pending\', reports INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, reviewed TEXT)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_reviews_place ON wsg_reviews(sgg, dong, status)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_reviews_stn ON wsg_reviews(stn, status)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_reviews_user ON wsg_reviews(user_id)'),
      // 「방 넘겨요」 게시판: kind succ(계약 승계) · short(단기 양도). 올리면 바로 공개, 30일 뒤 자동으로 목록에서 내려감
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_rooms (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, kind TEXT NOT NULL, sgg TEXT NOT NULL, dong TEXT NOT NULL, univ TEXT, stn TEXT, htype TEXT, size TEXT, area REAL, floor TEXT, dep INTEGER, rent INTEGER, fee INTEGER, move_in TEXT, lease_end TEXT, short_to TEXT, opts TEXT, title TEXT, body TEXT, contact TEXT, landlord_ok INTEGER NOT NULL DEFAULT 0, photos INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT \'open\', reports INTEGER NOT NULL DEFAULT 0, views INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, expires INTEGER NOT NULL)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_rooms_list ON wsg_rooms(status, expires, sgg)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_rooms_user ON wsg_rooms(user_id)'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_room_photos (room_id INTEGER NOT NULL, idx INTEGER NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL, PRIMARY KEY (room_id, idx))'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_room_reports (room_id INTEGER NOT NULL, who TEXT NOT NULL, reason TEXT, created TEXT NOT NULL, PRIMARY KEY (room_id, who))'),
      // 알림: kind room(방 구해요 조건) · area(관심 지역 새 리뷰·방). 60일 뒤 만료(마이페이지에서 연장)
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, kind TEXT NOT NULL, sgg TEXT, univ TEXT, room_kind TEXT, max_dep INTEGER, max_rent INTEGER, move_from TEXT, move_to TEXT, reviews INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, expires INTEGER NOT NULL)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_alerts_sgg ON wsg_alerts(sgg, kind, expires)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_alerts_user ON wsg_alerts(user_id)'),
      // 동네 질문·답변 (올리면 바로 공개, 신고 3건이면 숨김)
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_questions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, sgg TEXT NOT NULL, dong TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT \'ok\', reports INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_questions_place ON wsg_questions(sgg, dong, status)'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_answers (id INTEGER PRIMARY KEY AUTOINCREMENT, q_id INTEGER NOT NULL, user_id TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT \'ok\', reports INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL)'),
      d.prepare('CREATE INDEX IF NOT EXISTS wsg_answers_q ON wsg_answers(q_id, status)'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_cm_reports (kind TEXT NOT NULL, ref_id INTEGER NOT NULL, who TEXT NOT NULL, reason TEXT, created TEXT NOT NULL, PRIMARY KEY (kind, ref_id, who))'),
      // 리뷰 「도움돼요」 (회원 u:ID 또는 비회원 IP 변환값으로 한 번만)
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_review_likes (review_id INTEGER NOT NULL, who TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY (review_id, who))'),
      d.prepare('CREATE TABLE IF NOT EXISTS wsg_review_reports (review_id INTEGER NOT NULL, who TEXT NOT NULL, reason TEXT, created TEXT NOT NULL, PRIMARY KEY (review_id, who))'),
    ]);
    db.ready = true;
  }
  return d;
}

// 로그인한 사용자 (없으면 null)
export async function currentUser(request, d) {
  const sid = cookies(request)[COOKIE];
  if (!sid || !d) return null;
  const row = await d.prepare('SELECT u.id, u.email, u.nickname, s.id_hash FROM wsg_sessions s JOIN wsg_users u ON u.id = s.user_id WHERE s.id_hash = ? AND s.expires > ?')
    .bind(await sha256(sid), Date.now()).first();
  if (!row) return null;
  const { results } = await d.prepare('SELECT provider FROM wsg_accounts WHERE user_id = ?').bind(row.id).all();
  return { id: row.id, email: row.email, nickname: row.nickname, providers: results.map(r => r.provider), sid_hash: row.id_hash };
}

// 로그인 방식별 계정 → 회원. 같은 (확인된) 이메일이면 기존 회원에 연결한다.
export async function upsertUser(d, { provider, providerId, email, emailVerified, nickname }) {
  const now = new Date().toISOString();
  const acc = await d.prepare('SELECT user_id FROM wsg_accounts WHERE provider = ? AND provider_id = ?').bind(provider, providerId).first();
  let userId = acc?.user_id;
  if (!userId && email && emailVerified) {
    const u = await d.prepare('SELECT id FROM wsg_users WHERE email = ?').bind(email).first();
    if (u) userId = u.id;
  }
  if (!userId) {
    userId = crypto.randomUUID();
    await d.prepare('INSERT INTO wsg_users (id, email, nickname, created, last_login) VALUES (?, ?, ?, ?, ?)').bind(userId, emailVerified ? email : null, nickname || null, now, now).run();
  } else {
    await d.prepare('UPDATE wsg_users SET last_login = ?, nickname = COALESCE(nickname, ?), email = COALESCE(email, ?) WHERE id = ?').bind(now, nickname || null, emailVerified ? email : null, userId).run();
  }
  if (!acc) await d.prepare('INSERT OR IGNORE INTO wsg_accounts (provider, provider_id, user_id, created) VALUES (?, ?, ?, ?)').bind(provider, providerId, userId, now).run();
  return userId;
}

export async function startSession(d, userId, request) {
  const sid = rand(32);
  await d.prepare('INSERT INTO wsg_sessions (id_hash, user_id, expires) VALUES (?, ?, ?)').bind(await sha256(sid), userId, Date.now() + SESSION_DAYS * 864e5).run();
  // 오래된 세션·토큰 정리
  await d.batch([
    d.prepare('DELETE FROM wsg_sessions WHERE expires < ?').bind(Date.now()),
    d.prepare('DELETE FROM wsg_login_tokens WHERE expires < ?').bind(Date.now() - 864e5),
  ]);
  return setCookie(COOKIE, sid, { maxAge: SESSION_DAYS * 86400, secure: !isLocal(request) });
}

// 로그인 뒤 돌아갈 주소: 같은 사이트의 경로만 허용
export function safeNext(v) {
  return typeof v === 'string' && /^\/(?!\/)[^\s\\]*$/.test(v) ? v.slice(0, 300) : '/';
}

// 데이터를 바꾸는 요청은 같은 사이트에서 온 것만 받는다 (SameSite 쿠키에 더해 한 번 더)
export function sameOrigin(request) {
  const o = request.headers.get('origin');
  return !o || o === new URL(request.url).origin;
}

// 회원과 그 회원의 모든 데이터를 지운다
export async function deleteUser(d, userId) {
  const u = await d.prepare('SELECT email FROM wsg_users WHERE id = ?').bind(userId).first();
  await d.batch([
    d.prepare('DELETE FROM wsg_saved WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_alerts WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_answers WHERE user_id = ? OR q_id IN (SELECT id FROM wsg_questions WHERE user_id = ?)').bind(userId, userId),
    d.prepare('DELETE FROM wsg_questions WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_review_likes WHERE who = ? OR review_id IN (SELECT id FROM wsg_reviews WHERE user_id = ?)').bind('u:' + userId, userId),
    d.prepare('DELETE FROM wsg_review_reports WHERE review_id IN (SELECT id FROM wsg_reviews WHERE user_id = ?)').bind(userId),
    d.prepare('DELETE FROM wsg_reviews WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_room_photos WHERE room_id IN (SELECT id FROM wsg_rooms WHERE user_id = ?)').bind(userId),
    d.prepare('DELETE FROM wsg_room_reports WHERE room_id IN (SELECT id FROM wsg_rooms WHERE user_id = ?)').bind(userId),
    d.prepare('DELETE FROM wsg_rooms WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_notice_queue WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_notice_mail WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_sessions WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_accounts WHERE user_id = ?').bind(userId),
    d.prepare('DELETE FROM wsg_login_tokens WHERE email = ?').bind(u?.email || ''),
    d.prepare('DELETE FROM wsg_users WHERE id = ?').bind(userId),
  ]);
}

// 관리자 확인: 로그인한 계정 이메일이 환경 변수 ADMIN_EMAILS(쉼표로 여러 개)에 있어야 한다.
export async function requireAdmin(request, env) {
  const d = await db(env);
  if (!d) return { err: json({ error: 'D1(STATS_DB)이 연결되지 않았어요' }, 503) };
  const allow = String(env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!allow.length) return { err: json({ error: 'ADMIN_EMAILS가 설정되지 않았어요', code: 'no_admin' }, 503) };
  const u = await currentUser(request, d);
  if (!u) return { err: json({ error: '로그인이 필요해요', code: 'login' }, 401) };
  if (!u.email || !allow.includes(u.email.toLowerCase())) return { err: json({ error: '관리자 계정이 아니에요', code: 'forbidden', you: u.email || null }, 403) };
  return { d, u };
}
