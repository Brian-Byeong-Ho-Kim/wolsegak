// 아이폰 앱 판정 테스트의 정답 만들기. public/index.html의 run() 계산 부분을 그대로 잘라 실행한다.
// 사이트 판정식을 고쳤으면: node scripts/ios-fixtures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error('index.html에서 못 찾음: ' + a); return html.slice(i, j); };
const quant = cut('const q = (a, p) =>', '\n');
const body = cut('  const base = [];', "  $('#baitCard').classList");
const judge = new Function('sets', 'state', 'dep', 'rent', 'my0', 'feeV', `
  ${quant}
  const fmt = String, won = String, shortName = String; let last;
  const $ = s => ({ value: s === '#ckFee' ? (feeV ?? '') : '' });
  const areaVal = () => my0;
  const types = state.types, onlyNew = true;
  const ranges = my0 > 0 ? [[my0 * 0.75, my0 * 1.25]] : [[0, 23]];
  const inArea = a => ranges.some(([lo, hi]) => a > lo && a <= hi);
  ${body}
  const back = v => wolse ? v - dep * rate / 12 : v * (my > 0 ? my : midArea);
  return { n, pct, cls, bait, feeTrick, dongFallback, low: back(q(vals, .25)), mid: back(q(vals, .5)), high: back(q(vals, .75)) };`);
const src = JSON.parse(readFileSync(new URL('../public/data/sgg/11110.json', import.meta.url), 'utf8'));
// 저장소 크기를 줄이려고 3건 중 1건만. 정답도 같은 자료로 계산한다.
const set = { code: src.code, name: src.name, dongs: src.dongs, rows: src.rows.filter((_, i) => i % 3 === 0) };
const cases = [];
const add = (dong, jeonse, dep, rent, area, fee) => {
  const r = judge([set], { types: new Set([0, 1, 2]), dongs: new Set(dong ? [dong] : []), mode: jeonse ? 'jeonse' : 'wolse', rate: 0.06, places: ['11110'] }, dep, jeonse ? 0 : rent, area ?? NaN, fee);
  const verdict = r.bait ? 'bait' : r.feeTrick ? 'feeTrick' : { 'v-good': 'good', 'v-ok': 'ok', 'v-warn': 'warn', 'v-bad': 'bad', 'v-none': 'none' }[r.cls];
  const f = x => Number.isFinite(x) ? x : null;
  cases.push({ dong, jeonse, dep, rent, area, fee, verdict, n: r.n, pct: f(r.pct), low: f(r.low), mid: f(r.mid), high: f(r.high), dongFallback: r.dongFallback });
};
for (const dong of [null, '명륜3가', '창신동', '계동']) for (const dep of [0, 300, 500, 1000, 2000, 5000]) for (const rent of [15, 35, 50, 58, 65, 90]) add(dong, false, dep, rent, null, null);
for (const area of [16.5, 20, 33, 80]) for (const rent of [40, 60, 100]) add(null, false, 1000, rent, area, null);
for (const fee of [5, 20, 40]) add(null, false, 500, 20, null, fee);
for (const dep of [5000, 10000, 15000, 25000]) for (const area of [null, 20, 33]) add(null, true, dep, 0, area, null);
const out = new URL('../ios/WolsegakTests/Fixtures/', import.meta.url);
writeFileSync(new URL('sgg.json', out), JSON.stringify(set));
writeFileSync(new URL('cases.json', out), JSON.stringify(cases));
const tally = {}; cases.forEach(c => tally[c.verdict] = (tally[c.verdict] || 0) + 1);
console.log(cases.length + '개', tally, 'fallback', cases.filter(c => c.dongFallback).length);
