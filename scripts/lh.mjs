// LH 임대주택 공고 목록 → public/youth/live.json (청년주거 페이지가 먼저 읽는 최신 공고)
// 한국토지주택공사_분양임대공고문 조회 서비스 (공공데이터포털, 활용신청 필요)
// 결과 형식: [{ title, region, posted, end, status, url, kind }] — 기존 notices.json 과 같은 모양
// 실패하면 기존 파일을 그대로 둔다.
import { writeFile } from 'node:fs/promises';

const KEY = process.env.DATA_GO_KR_KEY;
if (!KEY) { console.log('DATA_GO_KR_KEY 가 없어 건너뜁니다.'); process.exit(0); }
const BASE = 'https://apis.data.go.kr/B552555/lhLeaseNoticeInfo1/lhLeaseNoticeInfo1';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getJSON(url) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      const t = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status} ${t.slice(0, 200)}`);
      try { return JSON.parse(t); } catch { throw new Error('JSON 아님: ' + t.slice(0, 300)); }
    } catch (e) { if (i === 3) throw e; await sleep(2000 * (i + 1)); }
  }
}
// 응답 안에서 공고 배열(PAN_NM 이 있는 객체들)을 찾는다
function rows(o) {
  let best = [];
  (function walk(x) {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { if (x.length && x[0] && typeof x[0] === 'object' && 'PAN_NM' in x[0] && x.length > best.length) best = x; x.forEach(walk); return; }
    Object.values(x).forEach(walk);
  })(o);
  return best;
}
const day = v => { const s = String(v || '').replace(/[^0-9]/g, ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : ''; };

const out = new Map();
let first = null;
for (let page = 1; page <= 20; page++) {
  const url = `${BASE}?serviceKey=${encodeURIComponent(KEY)}&PG_SZ=100&PAGE=${page}&PAN_SS=${encodeURIComponent('공고중')}`;
  let j;
  try { j = await getJSON(url); } catch (e) { console.log(page, '쪽 실패:', e.message.slice(0, 300)); break; }
  if (page === 1) first = j;
  const list = rows(j);
  if (page === 1) console.log('첫 쪽', list.length, '건', list[0] ? '키: ' + Object.keys(list[0]).join(',') : JSON.stringify(j).slice(0, 400));
  for (const r of list) {
    // 청년주거 페이지는 apply.lh.or.kr 상세 주소의 panId 로 공고를 구분한다. API 의 ID 칸으로 같은 모양의 주소를 만든다
    const raw = String(r.DTL_URL || r.DTL_URL_MOB || '');
    const pick = (k, re) => String(r[k] || (raw.match(re) || [])[1] || '').trim();
    const panId = pick('PAN_ID', /PAN_ID[:=](\w+)/i), ccr = pick('CCR_CNNT_SYS_DS_CD', /CCR_CNNT_SYS_DS_CD[:=](\w+)/i) || '03';
    const upp = pick('UPP_AIS_TP_CD', /UPP_AIS_TP_CD[:=](\w+)/i), ais = pick('AIS_TP_CD', /[^_]AIS_TP_CD[:=](\w+)/i);
    if (!panId) continue;
    const url = 'https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?' + new URLSearchParams({ mi: '1026', panId, ccrCnntSysDsCd: ccr, uppAisTpCd: upp, aisTpCd: ais });
    const n = { title: String(r.PAN_NM || '').trim(), region: String(r.CNP_CD_NM || '').trim(), posted: day(r.PAN_NT_ST_DT || r.PAN_DT), end: day(r.CLSG_DT), status: String(r.PAN_SS || '').trim(), url, kind: String(r.AIS_TP_CD_NM || r.UPP_AIS_TP_NM || '').trim() };
    if (n.title && n.end) out.set(new URL(n.url).searchParams.get('panId') + '|' + n.title, n);
  }
  if (list.length < 100) break;
  await sleep(300);
}
const list = [...out.values()].sort((a, b) => (b.posted || '').localeCompare(a.posted || ''));
if (list.length < 5) { console.log(`받은 공고가 너무 적어(${list.length}) 기존 파일을 유지합니다.`); process.exit(0); }
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
await writeFile(new URL('../public/youth/live.json', import.meta.url), JSON.stringify({ updated: today, list }));
console.log(`LH 공고 ${list.length}건 저장 (${today})`);
