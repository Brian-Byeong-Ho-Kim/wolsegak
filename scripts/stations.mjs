// 전국 철도·지하철역 목록 만들기 (OpenStreetMap, ODbL)
// - 역 이름·좌표·노선·시군구를 public/data/stations.json 에 저장한다.
// - 카카오 결과는 쓰지 않는다(저장 금지). OSM 데이터는 출처 표시 조건으로 저장·재배포 가능.
import { readFile, writeFile } from 'node:fs/promises';

const EPS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const Q = `[out:json][timeout:900];
area["ISO3166-1"="KR"][admin_level=2]->.kr;
node["railway"="station"](area.kr)->.st;
foreach.st->.s(
  .s out body;
  rel(bn.s)["public_transport"="stop_area"]->.sa;
  ( node(r.sa); way(r.sa); )->.sp;
  ( rel(bn.sp)["route"~"^(subway|light_rail|train|monorail)$"]; rel(bw.sp)["route"~"^(subway|light_rail|train|monorail)$"]; rel(bn.s)["route"~"^(subway|light_rail|train|monorail)$"]; );
  out tags;
  .s is_in;
  area._["boundary"="administrative"]["admin_level"~"^[4-7]$"];
  out tags;
);`;

async function overpass() {
  let last;
  for (const ep of EPS) {
    for (let t = 0; t < 2; t++) {
      try {
        const r = await fetch(ep, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'wolsegak.com station list (support@wolsegak.com)' }, body: 'data=' + encodeURIComponent(Q) });
        if (!r.ok) { last = ep + ' ' + r.status; await new Promise(s => setTimeout(s, 20000)); continue; }
        const j = await r.json();
        if (j.elements && j.elements.length > 100) return j.elements;
        last = ep + ' 결과가 너무 적음 ' + (j.elements || []).length + ' ' + (j.remark || '');
      } catch (e) { last = ep + ' ' + e.message; }
    }
  }
  throw new Error('Overpass 실패: ' + last);
}

const idx = JSON.parse(await readFile('public/data/index.json', 'utf8'));
const SGG = idx.sgg.map(g => ({ code: g.code, name: g.name, toks: g.name.split(' ') }));
const els = await overpass();
console.log('받은 요소', els.length);

// 응답은 역 하나마다 [역 노드, 노선들..., 행정구역들...] 순서로 온다
const raw = []; let cur = null;
for (const e of els) {
  if (e.type === 'node') { cur = { tags: e.tags || {}, lat: e.lat, lng: e.lon, routes: [], adm: {} }; raw.push(cur); }
  else if (!cur) continue;
  else if (e.type === 'relation') cur.routes.push(e.tags || {});
  else if (e.type === 'area') { const lv = (e.tags || {}).admin_level; if (lv) cur.adm[lv] = (e.tags['name:ko'] || e.tags.name || '').trim(); }
}

const lineOf = t => {
  const nm = String(t['name:ko'] || t.name || '').split(':')[0].replace(/\(.*?\)/g, '').trim();
  const last = nm.split(/\s+/).pop() || '';
  if (/(선|라인)$/.test(last)) return last;
  if (t.ref && /^[0-9]+$/.test(t.ref)) return t.ref + '호선';
  return '';
};
const LNAME = { 'A선': '공항철도', '공항선': '공항철도' };
function normLines(arr) { const out = []; arr.filter(Boolean).map(l => LNAME[l] || l).forEach(l => { const k = l.replace(/[·ㆍ]/g, ''); if (!out.some(o => o.replace(/[·ㆍ]/g, '') === k)) out.push(l); }); return out; }
const SIDO = { 경상남도: '경남', 경상북도: '경북', 전라남도: '전남', 전라북도: '전북', 전북특별자치도: '전북', 충청남도: '충남', 충청북도: '충북', 강원도: '강원', 강원특별자치도: '강원', 경기도: '경기', 제주특별자치도: '제주', 세종특별자치시: '세종', 전남광주통합특별시: '전남광주' };
const short = s => SIDO[s] || s.replace(/특별시|광역시/, '') || s;
function sggOf(adm) {
  const p = adm['4'] || '', c6 = adm['6'] || adm['5'] || '', c7 = adm['7'] || '';
  const tryName = (want) => {
    if (!want) return null;
    let c = SGG.filter(g => g.toks[g.toks.length - 1] === want);
    if (c.length > 1 && p) { const pc = c.filter(g => g.name.startsWith(p) || g.toks[0].startsWith(p.slice(0, 2))); if (pc.length) c = pc; }
    if (c.length > 1 && c6) { const cc = c.filter(g => g.name.includes(c6)); if (cc.length) c = cc; }
    return c.length === 1 ? c[0] : null;
  };
  return tryName(c7) || tryName(c6) || (c6 && c7 ? SGG.find(g => g.name.endsWith(c6 + ' ' + c7)) : null) || null;
}

const out = [];
for (const s of raw) {
  let n = (s.tags['name:ko'] || s.tags.name || '').trim();
  if (!n || /[a-zA-Z]{4,}/.test(n) && !/[가-힣]/.test(n)) continue;
  n = n.replace(/\s+/g, '');
  if (!/역$/.test(n)) n += '역';
  const g = sggOf(s.adm);
  if (!g) continue;
  const lines = normLines(s.routes.map(lineOf));
  const prev = out.find(o => o.n === n && Math.hypot((o.lat - s.lat) * 111, (o.lng - s.lng) * 88) < 0.8);
  if (prev) { prev.lines = normLines(prev.lines.concat(lines)); continue; }
  out.push({ n, lat: +s.lat.toFixed(5), lng: +s.lng.toFixed(5), lines, sgg: g.code, region: short(g.toks[0]) + ' ' + g.toks.slice(1).join(' ') });
}
// 같은 이름 다른 역(동명이역)은 슬러그에 시군구를 붙인다
const cnt = {}; out.forEach(o => cnt[o.n] = (cnt[o.n] || 0) + 1);
out.forEach(o => { o.slug = cnt[o.n] > 1 ? o.n + '-' + o.region.split(' ').pop() : o.n; });
const seen = {}; out.forEach(o => { if (seen[o.slug]) o.slug += '-' + o.sgg; seen[o.slug] = 1; });
out.sort((a, b) => a.n.localeCompare(b.n, 'ko'));
if (out.length < 300) { console.log('역이 너무 적어 저장하지 않음', out.length); process.exit(0); }
await writeFile('public/data/stations.json', JSON.stringify({ v: 1, updated: new Date().toISOString().slice(0, 10), source: '© OpenStreetMap contributors (ODbL)', list: out }));
console.log('역', out.length, '개 저장. 노선 있는 역', out.filter(o => o.lines.length).length);
