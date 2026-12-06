// 전국 버스정류장 위치 → 지도용 칸 파일 (public/data/bus/t/{위도칸}_{경도칸}.json, 칸 = 0.05도)
// 1) 국토교통부(TAGO)_버스정류소정보: 도시 목록 → 도시별 정류소 전체 (서울 제외 대부분 지자체)
// 2) 서울특별시_정류소정보조회: 서울을 약 1.2km 격자로 나눠 좌표 기반 근접 정류소(반경 1km)를 모은다
// 사용: DATA_GO_KR_KEY=... node scripts/bus.mjs   (공공데이터포털에서 두 API 활용신청 필요)
// 실패하면 기존 파일을 그대로 둔다.
import { mkdir, writeFile, rm } from 'node:fs/promises';

const KEY = process.env.DATA_GO_KR_KEY;
if (!KEY) { console.log('DATA_GO_KR_KEY 가 없어 건너뜁니다.'); process.exit(0); }
const OUT = new URL('../public/data/bus/', import.meta.url);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const enc = encodeURIComponent(KEY);

async function getJSON(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      const t = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status} ${t.slice(0, 200)}`);
      try { return JSON.parse(t); } catch { throw new Error('JSON 아님: ' + t.slice(0, 300)); }
    } catch (e) { if (i === tries - 1) throw e; await sleep(2000 * (i + 1)); }
  }
}
const items = j => { const it = j?.response?.body?.items?.item; return Array.isArray(it) ? it : it ? [it] : []; };
const total = j => +(j?.response?.body?.totalCount || 0);

const all = new Map();   // 이름+좌표 기준 중복 제거
const add = (lat, lng, name, src) => {
  lat = +lat; lng = +lng; if (!(lat > 33 && lat < 39 && lng > 124 && lng < 132) || !name) return;
  const k = `${lat.toFixed(5)},${lng.toFixed(5)}`; if (!all.has(k)) all.set(k, [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5, String(name).trim(), src]);
};

// ---- 1) TAGO ----
const TAGO = 'https://apis.data.go.kr/1613000/BusSttnInfoInqireService';
let tagoOk = false;
try {
  const cj = await getJSON(`${TAGO}/getCtyCodeList?serviceKey=${enc}&_type=json`);
  const cities = items(cj);
  console.log('TAGO 도시', cities.length, '곳', cities.length ? '' : JSON.stringify(cj).slice(0, 300));
  for (const c of cities) {
    let page = 1, got = 0, n = 0;
    while (true) {
      const j = await getJSON(`${TAGO}/getSttnNoList?serviceKey=${enc}&cityCode=${c.citycode}&pageNo=${page}&numOfRows=1000&_type=json`).catch(e => { console.log(c.cityname, page, '쪽 실패', e.message.slice(0, 120)); return null; });
      if (!j) break;
      const it = items(j); n = total(j) || n;
      for (const s of it) add(s.gpslati, s.gpslong, s.nodenm, 't');
      got += it.length;
      if (!it.length || got >= n) break;
      page++; await sleep(150);
    }
    if (got) tagoOk = true;
    console.log(`  ${c.cityname}(${c.citycode}) ${got}곳`);
    await sleep(150);
  }
} catch (e) { console.log('TAGO 실패:', e.message.slice(0, 300)); }

// ---- 2) 서울 (격자 조회) ----
const SEOUL = 'http://ws.bus.go.kr/api/rest/stationinfo/getStationByPos';
let seoulN = 0;
try {
  const test = await getJSON(`${SEOUL}?serviceKey=${enc}&tmX=126.978&tmY=37.5665&radius=500&resultType=json`, 3);
  const hdr = test?.msgHeader; if (hdr && +hdr.headerCd !== 0 && +hdr.headerCd !== 4) throw new Error('서울 API: ' + hdr.headerMsg);
  const latStep = 0.011, lngStep = 0.0138;   // 약 1.2km
  for (let la = 37.42; la <= 37.71; la += latStep) for (let lo = 126.76; lo <= 127.19; lo += lngStep) {
    const j = await getJSON(`${SEOUL}?serviceKey=${enc}&tmX=${lo.toFixed(5)}&tmY=${la.toFixed(5)}&radius=1000&resultType=json`, 3).catch(() => null);
    const list = j?.msgBody?.itemList || [];
    for (const s of (Array.isArray(list) ? list : [list])) { const before = all.size; add(s.gpsY, s.gpsX, s.stationNm, 's'); if (all.size > before) seoulN++; }
    await sleep(60);
  }
  console.log('서울', seoulN, '곳');
} catch (e) { console.log('서울 실패:', e.message.slice(0, 300)); }

if (all.size < 5000) { console.log(`받은 정류장이 너무 적어(${all.size}) 기존 파일을 유지합니다.`); process.exit(0); }
const tiles = new Map();
for (const p of all.values()) { const k = `${Math.floor(p[0] * 20)}_${Math.floor(p[1] * 20)}`; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(p.slice(0, 3)); }
await rm(new URL('t/', OUT), { recursive: true, force: true });
await mkdir(new URL('t/', OUT), { recursive: true });
for (const [k, p] of tiles) await writeFile(new URL(`t/${k}.json`, OUT), JSON.stringify(p));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
await writeFile(new URL('meta.json', OUT), JSON.stringify({ updated: today, n: all.size, seoul: seoulN, tago: tagoOk, tiles: tiles.size, grid: 20, src: '국토교통부(TAGO) 버스정류소정보 · 서울특별시 정류소정보조회 (공공데이터포털)' }));
console.log(`버스정류장 ${all.size}곳, 칸 ${tiles.size}개 저장`);
