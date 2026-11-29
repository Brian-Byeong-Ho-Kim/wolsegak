// 전국 공공 CCTV 위치(행정안전부_CCTV정보 조회서비스, 공공데이터포털 15155042)를 받아
// 지도에서 쓰기 좋게 0.05도(약 5km) 칸으로 나눈 작은 파일로 만든다.
// 사용: DATA_GO_KR_KEY=... node scripts/cctv.mjs
// 결과: public/data/cctv/meta.json, public/data/cctv/t/{위도칸}_{경도칸}.json
//   각 칸: { k: [설치목적 목록], p: [[위도, 경도, 카메라대수, 목적번호], ...] }
// 응답 형식이 조금 달라도 동작하도록, 위·경도는 값의 범위(위도 33~39, 경도 124~132)로 찾는다.
import { mkdir, writeFile, rm } from 'node:fs/promises';

const KEY = process.env.DATA_GO_KR_KEY;
const BASE = 'https://apis.data.go.kr/1741000/cctv_info';
const OUT = new URL('../public/data/cctv/', import.meta.url);
let ROWS = 1000, RP = 'numOfRows';
if (!KEY) { console.log('DATA_GO_KR_KEY 가 없어 CCTV 갱신을 건너뜁니다.'); process.exit(0); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(path, page) {
  const u = `${BASE}${path}?serviceKey=${encodeURIComponent(KEY)}&pageNo=${page}&${RP}=${ROWS}&returnType=json&type=json&_type=json`;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(u, { headers: { accept: 'application/json' } });
      const t = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status} ${t.slice(0, 200)}`);
      try { return JSON.parse(t); } catch { throw new Error('JSON 아님: ' + t.slice(0, 300)); }
    } catch (e) { if (i === 3) throw e; await sleep(1500 * (i + 1)); }
  }
}
// 응답 안에서 레코드 배열과 전체 건수를 찾는다
function findRows(o) {
  let best = null;
  (function walk(x) {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { if (x.length && typeof x[0] === 'object' && (!best || x.length > best.length)) best = x; x.forEach(walk); return; }
    for (const v of Object.values(x)) walk(v);
  })(o);
  if (!best) {   // item 이 하나일 때 객체로 오는 경우
    const it = o?.response?.body?.items?.item; if (it && typeof it === 'object') best = [it];
  }
  return best || [];
}
function findTotal(o) {
  let t = null;
  (function walk(x) { if (!x || typeof x !== 'object' || t != null) return; for (const [k, v] of Object.entries(x)) { if (/^total_?count$/i.test(k) && +v > 0) { t = +v; return; } walk(v); } })(o);
  return t;
}
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
function parse(rec) {
  // 행정안전부 응답 필드(2026-11 확인): WGS84_LAT, WGS84_LOT, CAM_CNTOM(카메라대수), INSTL_PRPS_SE_NM(설치목적)
  if (rec.WGS84_LAT != null && rec.WGS84_LOT != null) {
    const lat = num(rec.WGS84_LAT), lng = num(rec.WGS84_LOT);
    if (!(lat > 33 && lat < 39 && lng > 124 && lng < 132)) return null;
    const c = num(rec.CAM_CNTOM);
    return { lat, lng, cnt: c > 0 && c < 100 ? Math.round(c) : 1, purp: String(rec.INSTL_PRPS_SE_NM || '').trim() };
  }
  let lat = null, lng = null, cnt = 1, purp = '';
  for (const [k, v] of Object.entries(rec)) {
    const n = num(v);
    if (n != null && lat == null && n > 33 && n < 39 && /la|위도|y/i.test(k)) lat = n;
    else if (n != null && lng == null && n > 124 && n < 132 && /lo|경도|x/i.test(k)) lng = n;
    if (/cam_?(cnt|qty|co|num)|대수|수량/i.test(k) && !/pixel|day|일수/i.test(k) && n != null && n > 0 && n < 100) cnt = Math.round(n);
    if (/purp|prps|목적|용도/i.test(k) && v) purp = String(v).trim();
  }
  if (lat == null || lng == null) {   // 키 이름으로 못 찾으면 값 범위만으로
    for (const v of Object.values(rec)) { const n = num(v); if (n == null) continue; if (lat == null && n > 33 && n < 39) lat = n; else if (lng == null && n > 124 && n < 132) lng = n; }
  }
  return lat != null && lng != null ? { lat, lng, cnt, purp } : null;
}

let path = null, first = null;
for (const p of ['/info', '/getCctvInfo', '/getCctvInfoList', '']) {
  try { const j = await get(p, 1); if (findRows(j).length) { path = p; first = j; break; } console.log(`${BASE}${p}: 레코드 없음 →`, JSON.stringify(j).slice(0, 300)); }
  catch (e) { console.log(`${BASE}${p}: ${e.message}`); }
}
if (!path && path !== '') { console.log('CCTV API 응답을 받지 못했어요. 공공데이터포털에서 「행정안전부_CCTV정보 조회서비스」 활용신청을 확인하세요. 기존 파일은 그대로 둡니다.'); process.exit(0); }
// 한 쪽 크기: 서버가 numOfRows 를 무시하고 100건씩 줄 수 있어 다른 이름도 시험해 본다
for (const rp of ['numOfRows', 'perPage', 'pageSize', 'num_of_rows']) {
  RP = rp;
  try { const j = await get(path, 1); const n = findRows(j).length; if (n > findRows(first).length) { first = j; } if (n >= ROWS) break; } catch {}
}
ROWS = findRows(first).length; RP = 'numOfRows';
for (const rp of ['numOfRows', 'perPage', 'pageSize', 'num_of_rows']) { RP = rp; try { const j = await get(path, 1); if (findRows(j).length === ROWS) break; } catch {} }
const total = findTotal(first);
console.log('한 쪽', ROWS, '건 (' + RP + ')');
console.log('주소:', BASE + path, '전체:', total, '첫 레코드 키:', Object.keys(findRows(first)[0] || {}).join(','));

const all = [];
const add = j => { for (const r of findRows(j)) { const x = parse(r); if (x) all.push(x); } };
add(first);
const pages = total ? Math.ceil(total / ROWS) : 1;
let failed = 0;
// 6개씩 나란히 받기
for (let p = 2; p <= pages; p += 6) {
  const batch = [];
  for (let q = p; q < p + 6 && q <= pages; q++) batch.push(get(path, q).then(add).catch(e => { failed++; if (failed <= 3) console.log(q + '쪽 실패:', e.message.slice(0, 200)); }));
  await Promise.all(batch);
  if (failed > Math.max(20, pages * 0.02)) { console.log('실패가 많아 중단합니다. 기존 파일을 유지합니다.'); process.exit(0); }
  if ((p - 2) % 200 === 0) console.log(`${p}/${pages}쪽 · ${all.length}곳`);
  await sleep(80);
}
console.log(`받기 끝: ${pages}쪽, 실패 ${failed}쪽`);
if (all.length < 1000) { console.log('받은 CCTV가 너무 적어(' + all.length + ') 기존 파일을 유지합니다.'); process.exit(0); }

const kinds = [], kIdx = new Map(), tiles = new Map();
const cut = v => Math.round(v * 1e5) / 1e5;
for (const c of all) {
  const pk = c.purp || '기타';
  if (!kIdx.has(pk)) { kIdx.set(pk, kinds.length); kinds.push(pk); }
  const key = `${Math.floor(c.lat * 20)}_${Math.floor(c.lng * 20)}`;
  if (!tiles.has(key)) tiles.set(key, []);
  tiles.get(key).push([cut(c.lat), cut(c.lng), c.cnt, kIdx.get(pk)]);
}
await rm(new URL('t/', OUT), { recursive: true, force: true });
await mkdir(new URL('t/', OUT), { recursive: true });
for (const [k, p] of tiles) await writeFile(new URL(`t/${k}.json`, OUT), JSON.stringify({ k: kinds, p }));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
await writeFile(new URL('meta.json', OUT), JSON.stringify({ updated: today, n: all.length, cams: all.reduce((s, c) => s + c.cnt, 0), tiles: tiles.size, grid: 20, src: '행정안전부 CCTV정보 조회서비스(공공데이터포털)' }));
console.log(`CCTV ${all.length}곳, 칸 ${tiles.size}개 저장`);
