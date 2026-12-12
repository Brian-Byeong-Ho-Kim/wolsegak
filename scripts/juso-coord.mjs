// 역 주변 시세 미리 집계 (주소정보 좌표제공 API)
// 1) data-src/juso-map/{시군구}.json : 실거래 지번 → 좌표제공 API 입력값 (도로명주소 한글 공개 자료로 만든 연결표)
// 2) 좌표제공 API로 건물 좌표를 받아 .cache/juso-coord/ 에만 둔다 (저장소·사이트에는 올리지 않음 — 개별 좌표 재제공 안 함)
// 3) 역마다 거리 구간별 계약 중앙값(좌표 없는 통계)만 public/data/sagg/{역}.json 으로 저장
// JUSO_COORD_KEY 가 없으면 좌표 조회는 건너뛰고, 이미 캐시에 있는 좌표로만 집계한다.
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import proj4 from 'proj4';

const KEY = process.env.JUSO_COORD_KEY || '';
const BUDGET = +(process.env.COORD_BUDGET || 40000);
const root = new URL('../', import.meta.url);
const pub = new URL('public/', root);
const CACHE = new URL('.cache/juso-coord/', root);
await mkdir(CACHE, { recursive: true });
const UTMK = '+proj=tmerc +lat_0=38 +lon_0=127.5 +k=0.9996 +x_0=1000000 +y_0=2000000 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs';
const toLL = (x, y) => { const [lng, lat] = proj4(UTMK, 'WGS84', [+x, +y]); return [+lat.toFixed(6), +lng.toFixed(6)]; };
const sleep = ms => new Promise(s => setTimeout(s, ms));

const mapDir = new URL('data-src/juso-map/', root);
const codes = (await readdir(mapDir)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
const stations = JSON.parse(await readFile(new URL('data/stations.json', pub), 'utf8')).list;

// ── 1) 좌표 받기
async function coord(v) {
  const [admCd, rn, ud, mn, sn] = v.split(',');
  const u = `https://business.juso.go.kr/addrlink/addrCoordApi.do?confmKey=${encodeURIComponent(KEY)}&admCd=${admCd}&rnMgtSn=${rn}&udrtYn=${ud}&buldMnnm=${mn}&buldSlno=${sn || 0}&resultType=json`;
  for (let t = 0; t < 4; t++) {
    try {
      const r = await fetch(u); if (!r.ok) { await sleep(1500 * (t + 1)); continue; }
      const j = await r.json(), c = (j.results || {}).common || {};
      if (c.errorCode === 'E0007') { await sleep(5000 * (t + 1)); continue; }
      if (c.errorCode && c.errorCode !== '0') throw new Error('좌표제공 API 오류 ' + c.errorCode + ' ' + c.errorMessage);
      const it = ((j.results || {}).juso || [])[0];
      return it && it.entX ? toLL(it.entX, it.entY) : 0;
    } catch (e) { if (/API 오류/.test(e.message)) throw e; await sleep(1500 * (t + 1)); }
  }
  return null;
}
// 역이 많은 시군구부터
const score = {}; stations.forEach(s => score[s.sgg] = (score[s.sgg] || 0) + (s.lines.length ? 2 : 1));
codes.sort((a, b) => (score[b] || 0) - (score[a] || 0));
let used = 0, stop = !KEY;
if (!KEY) console.log('JUSO_COORD_KEY 없음 — 캐시에 있는 좌표로만 집계');
const COORD = {};   // sgg -> { "법정동,도로명,지하,본번,부번": [lat,lng]|0 }
for (const c of codes) {
  let cc = {}; try { cc = JSON.parse(await readFile(new URL(`${c}.json`, CACHE), 'utf8')); } catch (e) {}
  COORD[c] = cc;
  if (stop || used >= BUDGET) continue;
  const m = JSON.parse(await readFile(new URL(`${c}.json`, mapDir), 'utf8'));
  const todo = [...new Set(Object.values(m))].filter(v => !(v in cc)).slice(0, BUDGET - used);
  if (!todo.length) continue;
  let i = 0, got = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (i < todo.length && !stop) {
      const v = todo[i++];
      try { const r = await coord(v); used++; if (r !== null) { cc[v] = r; if (r) got++; } }
      catch (e) { console.log(e.message); stop = true; }
      await sleep(60);
    }
  }));
  await writeFile(new URL(`${c}.json`, CACHE), JSON.stringify(cc));
  console.log(`${c}: ${todo.length}건 조회, ${got}건 좌표`);
}
console.log('좌표 조회', used, '건');

// ── 2) 역별 집계 (좌표는 내보내지 않고 통계만)
const RATE = 0.06, BASE = 1000, R = [300, 650, 1000];
const VIEW = {
  one: r => r[0] !== 3 && r[2] <= 23 && r[4] > 0 && r[3] <= 2000 && r[8] !== 2,
  two: r => r[0] !== 3 && r[2] > 23 && r[2] <= 60 && r[4] > 0 && r[3] <= 5000 && r[8] !== 2,
  jeon: r => r[0] !== 3 && r[2] <= 40 && r[4] === 0 && r[8] !== 2,
};
const TYPES = { all: () => true, villa: r => r[0] === 1, off: r => r[0] === 2 };
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };
const dist = (a, b) => { const t = Math.PI / 180, dLa = (b[0] - a[0]) * t, dLo = (b[1] - a[1]) * t; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dLo / 2) ** 2; return 2 * 6371000 * Math.asin(Math.sqrt(h)); };
// 지번별 좌표와 거래를 한데 모은다 (격자에 넣어 가까운 것만 빠르게 찾기)
const grid = new Map(), cell = p => Math.floor(p[0] * 100) + ':' + Math.floor(p[1] * 100);
const cover = {};   // sgg -> [좌표 있는 지번 수, 전체 지번 수]
let period = '';
for (const c of codes) {
  let a; try { a = JSON.parse(await readFile(new URL(`data/addr/${c}.json`, pub), 'utf8')); } catch (e) { continue; }
  const m = JSON.parse(await readFile(new URL(`${c}.json`, mapDir), 'utf8')), cc = COORD[c] || {};
  if (!period && a.months && a.months.length) period = a.months[0].slice(0, 4) + '.' + a.months[0].slice(4) + '~' + a.months[a.months.length - 1].slice(0, 4) + '.' + a.months[a.months.length - 1].slice(4);
  const lots = new Map();
  a.rows.forEach(r => { if (r[0] === 3 || r[2] > 60 || !r[9]) return; const k = a.dongs[r[1]] + '|' + r[9]; (lots.get(k) || lots.set(k, []).get(k)).push(r); });
  let have = 0;
  for (const [k, rows] of lots) {
    const v = m[k], p = v ? cc[v] : null;
    if (!p) continue; have++;
    const key = cell(p); (grid.get(key) || grid.set(key, []).get(key)).push({ p, rows });
  }
  cover[c] = [have, lots.size];
}
await rm(new URL('data/sagg/', pub), { recursive: true, force: true });
await mkdir(new URL('data/sagg/', pub), { recursive: true });
let made = 0; const madeSlugs = [];
for (const s of stations) {
  const sp = [s.lat, s.lng];
  // 주변 시군구 좌표 확보율이 낮으면(95% 미만) 집계하지 않는다 → 화면에서 실시간 집계
  const near = [];
  const ci = Math.floor(s.lat * 100), cj = Math.floor(s.lng * 100);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) (grid.get((ci + i) + ':' + (cj + j)) || []).forEach(x => { const d = dist(sp, x.p); if (d <= R[2]) near.push({ d, rows: x.rows }); });
  if (!cover[s.sgg] || cover[s.sgg][0] / Math.max(1, cover[s.sgg][1]) < 0.95 || near.length < 20) continue;
  const out = { v: 1, slug: s.slug, period, made: new Date().toISOString().slice(0, 10), cov: +(cover[s.sgg][0] / cover[s.sgg][1]).toFixed(3), r: {} };
  for (const vk of Object.keys(VIEW)) for (const tk of Object.keys(TYPES)) {
    out.r[vk + '.' + tk] = [0, 1, 2].map(ri => {
      const rows = [];
      near.forEach(x => { const rg = x.d <= R[0] ? 0 : x.d <= R[1] ? 1 : 2; if (rg === ri) x.rows.forEach(r => { if (VIEW[vk](r) && TYPES[tk](r)) rows.push(r); }); });
      if (!rows.length) return [0];
      if (vk === 'jeon') return [rows.length, Math.round(med(rows.map(r => r[3])))];
      return [rows.length, Math.round(med(rows.map(r => r[4])) * 2) / 2, Math.round(med(rows.map(r => r[4] + (r[3] - BASE) * RATE / 12)) * 2) / 2];
    });
  }
  await writeFile(new URL(`data/sagg/${s.slug}.json`, pub), JSON.stringify(out));
  made++; madeSlugs.push(s.slug);
}
await writeFile(new URL('data/sagg/index.json', pub), JSON.stringify({ made: new Date().toISOString().slice(0, 10), slugs: madeSlugs }));
console.log('미리 집계한 역', made, '곳');
