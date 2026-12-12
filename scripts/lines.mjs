// 도시철도 노선별 역 순서 만들기 (OpenStreetMap, ODbL) → public/data/lines.json
// stations.json 의 역(slug)과 이어 붙인다. 공식 노선도 그림은 쓰지 않는다(우리가 좌표로 직접 그림).
import { readFile, writeFile } from 'node:fs/promises';

const EPS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const Q = `[out:json][timeout:900][maxsize:1073741824];
( rel["route"~"^(subway|light_rail|monorail)$"](33.0,124.5,38.7,131.0); rel["route"="train"]["network"~"전철|광역|도시철도|공항철도"](33.0,124.5,38.7,131.0); )->.r;
.r out body;
( node(r.r:"stop"); node(r.r:"stop_entry_only"); node(r.r:"stop_exit_only"); );
out body qt;`;
async function overpass() {
  let last;
  for (const ep of EPS) for (let t = 0; t < 2; t++) {
    try {
      const r = await fetch(ep, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'wolsegak.com line list (support@wolsegak.com)' }, body: 'data=' + encodeURIComponent(Q) });
      if (!r.ok) { last = ep + ' ' + r.status; console.log(last); await new Promise(s => setTimeout(s, 45000)); continue; }
      const tx = await r.text(); if (tx[0] !== '{') { last = ep + ' ' + (tx.match(/<strong[^>]*>(.*?)<\/strong>/s) || tx.match(/remark[^>]*>(.*?)</s) || [, tx.slice(-400)])[1].replace(/\s+/g, ' '); console.log(last); await new Promise(s => setTimeout(s, 45000)); continue; } const j = JSON.parse(tx); if (j.elements && j.elements.length > 500) return j.elements; last = ep + ' 적음 ' + (j.remark || '');
    } catch (e) { last = ep + ' ' + e.message; }
  }
  throw new Error('Overpass 실패: ' + last);
}
const st = JSON.parse(await readFile(new URL('../public/data/stations.json', import.meta.url), 'utf8')).list;
const els = await overpass();
const nodes = new Map(); els.filter(e => e.type === 'node').forEach(n => nodes.set(n.id, n));
const rels = els.filter(e => e.type === 'relation');
console.log('노선 관계', rels.length, '노드', nodes.size);

const LNAME = { 'A선': '공항철도', '공항선': '공항철도' };
const lineOf = t => {
  const nm = String(t['name:ko'] || t.name || '').split(':')[0].replace(/\(.*?\)/g, '').trim();
  const tk = nm.split(/\s+/); let last = tk.pop() || '';
  if (/지선$/.test(last) && tk.length) return tk.pop() + ' ' + last;
  if (/(선|라인)$/.test(last)) return LNAME[last] || last.replace(/(.)·(.)/, '$1·$2');
  if (t.ref && /^[0-9]+$/.test(t.ref)) return t.ref + '호선';
  return '';
};
const urban = t => {
  const s = [t.network, t.name, t['name:ko'], t.operator, t.service].join(' ');
  if (/공항철도/.test(s)) return true;
  if (/KTX|SRT|무궁화|ITX|새마을|누리로|관광/.test(s)) return false;
  return t.route !== 'train' || /전철|광역|도시철도|지하철|경전철|Metro|Subway/i.test(s);
};
const dist = (a, b) => Math.hypot((a.lat - b.lat) * 111000, (a.lng - b.lng) * 88000);
const norm = n => String(n || '').replace(/\s+/g, '').replace(/\(.*?\)/g, '').replace(/역$/, '');
const byBase = new Map(); st.forEach(s => { const b = norm(s.n); (byBase.get(b) || byBase.set(b, []).get(b)).push(s); });
function matchStation(n) {
  const nm = norm((n.tags || {})['name:ko'] || (n.tags || {}).name);
  const p = { lat: n.lat, lng: n.lon };
  let best = null, bd = 1e9;
  (byBase.get(nm) || []).forEach(s => { const d = dist(p, s); if (d < bd) { bd = d; best = s; } });
  if (best && bd < 1200) return best;
  st.forEach(s => { const d = dist(p, s); if (d < bd) { bd = d; best = s; } });   // 이름이 달라도 아주 가까우면
  return bd < (nm ? 150 : 350) ? best : null;
}
// 도시: 노선 역들의 지역 다수결
const slugInfo = new Map(st.map(s => [s.slug, s]));
const CITY = [
  { id: 'capital', name: '서울·수도권', test: r => /^(서울|경기|인천)/.test(r) },
  { id: 'busan', name: '부산', test: r => /^(부산|경남|울산)/.test(r) },
  { id: 'daegu', name: '대구', test: r => /^(대구|경북)/.test(r) },
  { id: 'daejeon', name: '대전', test: r => /^(대전|세종)/.test(r) },
  { id: 'gwangju', name: '광주', test: r => /^전남광주/.test(r) },
];
const groups = new Map();   // 노선 이름 → 경로 후보들
for (const r of rels) {
  const t = r.tags || {}; if (!urban(t)) continue;
  let ln = lineOf(t); if (!ln) continue;
  if (/^\d+호선$/.test(ln) && /인천/.test([t.network, t.name, t['name:ko'], t.operator].join(' '))) ln = '인천 ' + ln;   // 인천 1·2호선은 서울 1·2호선과 구분
  const seq = [];
  for (const m of r.members || []) {
    if (m.type !== 'node' || !/^stop/.test(m.role || '')) continue;
    const n = nodes.get(m.ref); if (!n) continue;
    const s = matchStation(n); if (!s) continue;
    if (seq[seq.length - 1] !== s.slug && !seq.includes(s.slug)) seq.push(s.slug);
  }
  if (seq.length < 3) continue;
  const regs0 = seq.map(x => (slugInfo.get(x) || {}).region || '');
  const ci0 = CITY.findIndex(c => regs0.filter(c.test).length > regs0.length / 2);
  if (ci0 < 0) continue;
  if (/^\d+호선$/.test(ln) && regs0.filter(r => /^인천/.test(r)).length > regs0.length * .6) ln = '인천 ' + ln;   // 역 대부분이 인천이면 인천 도시철도
  const key = ci0 + '|' + ln.replace(/[·ㆍ]/g, '');
  const g = groups.get(key) || groups.set(key, { name: ln, city: ci0, color: '', routes: [] }).get(key);
  if (/·/.test(ln) && !/·/.test(g.name)) g.name = ln;
  if (!g.color && /^#?[0-9a-fA-F]{6}$/.test(t.colour || '')) g.color = (t.colour[0] === '#' ? '' : '#') + t.colour;
  g.routes.push(seq);
}
const cities = CITY.map(c => ({ id: c.id, name: c.name, lines: [] }));
for (const g of groups.values()) {
  g.routes.sort((a, b) => b.length - a.length);
  const main = g.routes[0];
  const seen = new Set(main);
  const branches = [];
  for (const r of g.routes.slice(1)) {
    const extra = r.filter(x => !seen.has(x));
    if (extra.length >= 2) {
      // 갈라지는 지점(본선과 만나는 역)을 앞에 붙인다
      const i = r.findIndex(x => !seen.has(x)), j = r.length - 1 - [...r].reverse().findIndex(x => !seen.has(x));
      const seg = r.slice(Math.max(0, i - 1), Math.min(r.length, j + 2));
      seg.forEach(x => seen.add(x)); branches.push(seg);
    }
  }
  cities[g.city].lines.push({ name: g.name, color: g.color || '#78716c', s: main, br: branches });
}
// 노선 색: 운영기관이 정한 노선 색(사실 정보)으로 맞춘다. 없으면 OSM 값
const COL = {"capital": {"1호선": "#0052A4", "2호선": "#00A84D", "3호선": "#EF7C1C", "4호선": "#00A5DE", "5호선": "#996CAC", "6호선": "#CD7C2F", "7호선": "#747F00", "8호선": "#E6186C", "9호선": "#BDB092", "인천 1호선": "#7CA8D5", "인천 2호선": "#ED8B00", "수인·분당선": "#F5A200", "경의·중앙선": "#77C4A3", "경춘선": "#0C8E72", "서해선": "#8FC31F", "신분당선": "#D4003B", "우이신설선": "#B0CE18", "경강선": "#003DA5", "신림선": "#6789CA", "골드라인": "#A17800", "공항철도": "#0090D2", "2호선 성수지선": "#00A84D", "2호선 신정지선": "#00A84D", "에버라인": "#509F22", "의정부선": "#FDA600"}, "busan": {"1호선": "#F06A00", "2호선": "#81BF48", "3호선": "#BB8C00", "4호선": "#217DCB", "부산김해경전철": "#8652A1", "동해선": "#0054A6"}, "daegu": {"1호선": "#D93F5C", "2호선": "#00AA80", "3호선": "#FFB100"}, "daejeon": {"1호선": "#007448"}, "gwangju": {"1호선": "#009088"}};
cities.forEach(c => c.lines.forEach(l => { const k = (COL[c.id] || {})[l.name]; if (k) l.color = k; }));
const ORDER = n => { const m = /^(\d+)호선$/.exec(n); return m ? +m[1] : 100; };
cities.forEach(c => c.lines.sort((a, b) => ORDER(a.name) - ORDER(b.name) || b.s.length - a.s.length || a.name.localeCompare(b.name, 'ko')));
const used = cities.filter(c => c.lines.length);
console.log(used.map(c => c.name + ': ' + c.lines.map(l => l.name + '(' + l.s.length + ')').join(', ')).join('\n'));
if (!used.length || used[0].lines.length < 5) { console.log('노선이 너무 적어 저장하지 않음'); process.exit(0); }
await writeFile(new URL('../public/data/lines.json', import.meta.url), JSON.stringify({ v: 1, updated: new Date().toISOString().slice(0, 10), source: '© OpenStreetMap contributors (ODbL)', cities: used }));
