// 실거래 지번 좌표 미리 만들기 (브이월드 지오코더 — 공공 출처라 저장 가능)
// - 결과: public/data/geo/{시군구}.json  { v, updated, lots: { "동|지번": [lat, lng] | 0 } }  (0 = 못 찾음, 다시 묻지 않음)
// - 역 주변 시세 화면은 이 좌표가 있으면 카카오 조회 없이 바로 거리를 계산한다.
// - VWORLD_KEY 가 없으면 아무 것도 하지 않는다.
// - 하루 조회량 한도를 넘지 않도록 실행마다 BUDGET 건까지만 묻고, 다음 실행에서 이어서 한다.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const KEY = process.env.VWORLD_KEY;
if (!KEY) { console.log('VWORLD_KEY 가 없어 건너뜀'); process.exit(0); }
const BUDGET = +(process.env.GEO_BUDGET || 35000);
const pub = new URL('../public/', import.meta.url);
const idx = JSON.parse(await readFile(new URL('data/index.json', pub), 'utf8'));
let stations = [];
try { stations = JSON.parse(await readFile(new URL('data/stations.json', pub), 'utf8')).list; } catch (e) {}

// 순서: 역이 많은 시군구 먼저(수도권 노선역 우선) → 나머지
const score = {};
stations.forEach(s => { score[s.sgg] = (score[s.sgg] || 0) + (s.lines.length ? 2 : 1); });
const order = idx.sgg.map(g => g.code).sort((a, b) => (score[b] || 0) - (score[a] || 0) || ((/^(11|41|28)/.test(b) ? 1 : 0) - (/^(11|41|28)/.test(a) ? 1 : 0)));

async function vworld(address) {
  const u = 'https://api.vworld.kr/req/address?service=address&request=getcoord&version=2.0&crs=epsg:4326&refine=true&simple=true&format=json&type=PARCEL&domain=https://www.wolsegak.com&key=' + KEY + '&address=' + encodeURIComponent(address);
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(u); if (!r.ok) { await new Promise(s => setTimeout(s, 1500)); continue; }
      const j = await r.json(), res = j.response || {};
      if (res.status === 'OK' && res.result && res.result.point) return [+(+res.result.point.y).toFixed(6), +(+res.result.point.x).toFixed(6)];
      if (res.status === 'NOT_FOUND') return 0;
      if (res.status === 'ERROR') { const e = (res.error || {}); if (/LIMIT|KEY|INVALID/i.test(e.code || '')) throw new Error('브이월드 오류 ' + e.code + ' ' + (e.text || '')); return null; }
    } catch (e) { if (/브이월드 오류/.test(e.message)) throw e; await new Promise(s => setTimeout(s, 1500)); }
  }
  return null;   // 일시 오류: 저장하지 않고 다음에 다시
}

await mkdir(new URL('data/geo/', pub), { recursive: true });
let used = 0, stop = false;
for (const code of order) {
  if (stop || used >= BUDGET) break;
  let a; try { a = JSON.parse(await readFile(new URL(`data/addr/${code}.json`, pub), 'utf8')); } catch (e) { continue; }
  let g = { v: 1, updated: '', lots: {} };
  try { g = JSON.parse(await readFile(new URL(`data/geo/${code}.json`, pub), 'utf8')); } catch (e) {}
  const want = new Set();
  a.rows.forEach(r => { if (r[0] !== 3 && r[2] <= 60 && r[9]) want.add(a.dongs[r[1]] + '|' + r[9]); });
  const todo = [...want].filter(k => !(k in g.lots));
  if (!todo.length) continue;
  const take = todo.slice(0, BUDGET - used);
  let i = 0, got = 0;
  async function worker() {
    while (i < take.length && !stop) {
      const k = take[i++], [dong, jb] = k.split('|');
      try { const c = await vworld(a.name + ' ' + dong + ' ' + jb); used++; if (c !== null) { g.lots[k] = c; if (c) got++; } }
      catch (e) { console.log(e.message); stop = true; }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  g.updated = new Date().toISOString().slice(0, 10);
  await writeFile(new URL(`data/geo/${code}.json`, pub), JSON.stringify(g));
  console.log(`${a.name}: ${take.length}건 조회, ${got}건 좌표, 남은 ${todo.length - take.length}건`);
}
const { readdir } = await import('node:fs/promises');
const codes = (await readdir(new URL('data/geo/', pub))).filter(f => /^\d+\.json$/.test(f)).map(f => f.slice(0, -5));
await writeFile(new URL('data/geo/index.json', pub), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), codes }));
console.log('이번 실행 조회', used, '건');
