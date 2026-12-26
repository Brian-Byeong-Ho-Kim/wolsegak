// 자취 입주 체크리스트(/checklist/) — 쿠팡 파트너스 상품 링크. 실행: node scripts/checklist.mjs
// 링크는 쿠팡 파트너스에서 상품 페이지로 만든 것(검색 링크는 쿠팡이 막음). 가격은 만든 날 기준 참고값.
// 대가성 문구(AFFILIATE_FTC)는 공정위 표시광고 심사지침상 필수라 지우지 않는다.
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { AFFILIATE_FTC } from './affiliate.mjs';
const L = id => 'https://link.coupang.com/a/' + id;
const PRICED = '2026년 12월 26일';
export const ITEMS = {
  lock: { n: '휴대용 문 잠금장치', e: '🔐', p: 14010, u: L('jLm8D6Eh5g'), w: '문틈에 끼워 안쪽에서 한 번 더 잠가요. 공구·구멍 없이 쓰고 이사 갈 때 가져가요.' },
  window: { n: '창문 잠금 스토퍼', e: '🪟', p: 9900, u: L('jMPXEPCKxU'), w: '저층·복도 쪽 창문이 끝까지 열리지 않게 고정해요. 4개 묶음.' },
  sensor: { n: '무선 LED 센서등', e: '💡', p: 13000, u: L('jMPRRoX1d6'), w: '현관·복도가 어두우면 붙이기만 하면 돼요. 사람이 오면 자동으로 켜져요.' },
  extinguisher: { n: '가정용 소화기 3.3kg', e: '🧯', p: 18000, u: L('jMQmCCAfE4'), w: '원룸은 주방과 침대가 가까워요. 현관 근처에 하나 두세요.' },
  multitap: { n: '개별 스위치 멀티탭 4구', e: '🔌', p: 11350, u: L('jMPVBcqUOy'), w: '원룸은 콘센트가 부족해요. 쓰지 않는 기기는 스위치로 대기전력을 끊어요.' },
  bulb: { n: 'LED 전구 3개', e: '💡', p: 7240, u: L('jMPZsLju0q'), w: '나간 전구가 그대로인 방이 많아요. 입주 날 바로 갈아 끼워요(규격 확인).' },
  shower: { n: '녹물 제거 샤워기 + 필터', e: '🚿', p: 29800, u: L('jLm2xHAvOC'), w: '오래된 건물은 처음 물을 틀면 녹물이 나와요. 필터 색으로 물 상태도 보여요.' },
  plunger: { n: '뚫어뻥 + 케이스', e: '🪠', p: 7910, u: L('jMP3YARU1Q'), w: '막히고 나서 사러 가면 늦어요. 이사 첫날 하나 두세요.' },
  trap: { n: '하수구 냄새 차단 트랩', e: '🕳️', p: 24400, u: L('jMP2AYzJn2'), w: '욕실 하수구 냄새·날벌레가 올라오는 걸 막아요. 끼우기만 하면 돼요.' },
  driver: { n: '미니 드라이버 8종', e: '🪛', p: 3480, u: L('jMQnoOg3MG'), w: '가구 조립·나사 조이기에 꼭 한 번은 필요해요.' },
  mop: { n: '막대걸레 + 물걸레 청소포', e: '🧹', p: 9990, u: L('jMP4SCgIyy'), w: '짐 넣기 전 바닥 청소용. 원룸은 청소기보다 이게 먼저예요.' },
  topper: { n: '접이식 메모리폼 토퍼', e: '🛏️', p: 39600, u: L('jLm4kLlKBU'), w: '옵션 매트리스가 낡았거나 바닥에서 잘 때 냉기·허리 부담을 줄여요.' },
  curtain: { n: '붙이는 암막 커튼', e: '🌙', p: 6800, u: L('jMP5WDUuNE'), w: '못·레일 없이 붙여요. 옆 건물과 가까운 원룸에서 사생활 보호에도 좋아요.' },
  hanger: { n: '스탠드 행거', e: '👕', p: 11990, u: L('jMP6whHIpU'), w: '붙박이장이 작은 방에서 옷 걸 자리를 바로 만들어요.' },
  box: { n: '대용량 리빙박스 2개', e: '📦', p: 10620, u: L('jMP7be8nIq'), w: '계절 옷·이불을 넣어 침대 밑이나 옷장 위에 쌓아요.' },
  rack: { n: '접이식 빨래 건조대', e: '🧺', p: 12450, u: L('jMP7TnbUui'), w: '베란다가 없는 원룸도 접어서 세워 둘 수 있어요.' },
  kettle: { n: '스테인리스 전기포트 1L', e: '🫖', p: 21800, u: L('jMP8U4ICjY'), w: '컵라면·커피·젖병 소독까지. 자취 첫 가전으로 많이 사요.' },
  rice: { n: '미니 전기밥솥(찜기 포함)', e: '🍚', p: 24900, u: L('jMP9rZtPrg'), w: '1~3인용이라 원룸 주방에 둬도 자리를 적게 차지해요.' },
  draft: { n: '우레탄 문풍지', e: '🌬️', p: 3650, u: L('jMP90n7F7c'), w: '창문·현관 틈으로 들어오는 찬바람을 막아요. 붙였다 떼도 자국이 적어요.' },
  bubble: { n: '창문 단열 뽁뽁이', e: '🫧', p: 9680, u: L('jMQawIGUGO'), w: '홑창·오래된 샷시라면 겨울 난방비가 확 달라져요.' },
  ebed: { n: '전기요 싱글', e: '♨️', p: 45900, u: L('jMQbP7xkWG'), w: '난방이 약한 방에서 보일러보다 적은 전기로 잠자리를 데워요.' },
  mold: { n: '바르는 곰팡이 제거제', e: '🧽', p: 5310, u: L('jMP1qBXDBA'), w: '욕실 실리콘·창틀의 검은 곰팡이에 발라 두면 돼요.' },
  damp: { n: '옷장용 습기제거제 8개', e: '💧', p: 11960, u: L('jMQdbacmjs'), w: '북향·반지하·저층은 옷장 안부터 곰팡이가 생겨요.' },
  dehum: { n: '컴팩트 저소음 제습기', e: '🌫️', p: 31990, u: L('jMQfcAPvfE'), w: '결로가 심한 방이나 장마철 빨래 말릴 때 써요.' },
  earplug: { n: '수면 이어플러그 15쌍', e: '🤫', p: 10480, u: L('jMQexpzEfk'), w: '벽이 얇은 원룸에서 옆방·도로 소음에 잠을 설칠 때.' },
  screen: { n: '방충망 보수 테이프', e: '🦟', p: 5500, u: L('jMQl2QTMQe'), w: '찢어진 방충망을 집주인 수리 전에 바로 막아요.' },
};
const STAGES = [
  { id: 'contract', t: '계약 직후 · 안전부터', d: '이사 전에 주문해 두면 입주 날 바로 달 수 있어요.', k: ['lock', 'window', 'sensor', 'extinguisher'] },
  { id: 'movein', t: '입주 날 · 바로 쓰는 것', d: '짐 풀기 전에 필요한 것들이에요.', k: ['mop', 'multitap', 'bulb', 'shower', 'plunger', 'trap', 'driver'] },
  { id: 'week', t: '첫 주 · 살기 편하게', d: '며칠 살아 보고 필요하면 사도 늦지 않아요.', k: ['topper', 'curtain', 'hanger', 'box', 'rack', 'kettle', 'rice'] },
];
const PROBLEMS = [
  { tag: '외풍·추움', k: ['draft', 'bubble', 'ebed'] },
  { tag: '곰팡이·결로', k: ['mold', 'damp', 'dehum'] },
  { tag: '방음 약함', k: ['earplug'] },
  { tag: '벌레', k: ['screen', 'trap'] },
];
const BUNDLES = [
  { t: '3만원대로 기본만', k: ['lock', 'multitap', 'bulb'] },
  { t: '10만원 안쪽으로 편하게', k: ['lock', 'multitap', 'bulb', 'shower', 'curtain', 'mop', 'rack'] },
];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const won = n => n.toLocaleString('ko-KR') + '원';
const row = k => { const it = ITEMS[k]; return `<li class="ck"><label class="ckb"><input type="checkbox" data-k="${k}" aria-label="${esc(it.n)} 준비 완료"></label><span class="ce" aria-hidden="true">${it.e}</span><span class="ct"><b>${esc(it.n)}</b><small>${esc(it.w)}</small></span><a class="cb" href="${it.u}" target="_blank" rel="sponsored noopener noreferrer">약 ${won(it.p)}<span>쿠팡에서 보기</span></a></li>`; };
const me = readFileSync(new URL('../public/me/index.html', import.meta.url), 'utf8');
const svg = me.slice(me.indexOf('<a class="logo"'), me.indexOf('</a>', me.indexOf('<a class="logo"')) + 4);
const cssV = createHash('md5').update(readFileSync(new URL('../public/rooms/rooms.css', import.meta.url))).digest('hex').slice(0, 8);
const all = Object.keys(ITEMS);
const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: '자취방 입주 체크리스트', itemListElement: STAGES.flatMap(s => s.k).map((k, i) => ({ '@type': 'ListItem', position: i + 1, name: ITEMS[k].n })) };
const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>자취방 입주 체크리스트 — 계약 직후·입주 날·첫 주에 챙길 것 | 월세각</title>
<meta name="description" content="원룸·자취방 계약 직후부터 입주 첫 주까지 챙길 것을 순서대로 정리했어요. 외풍·곰팡이·방음·벌레 같은 방 문제별 해결 물품과 3만원·10만원 예산 묶음까지.">
<link rel="canonical" href="https://www.wolsegak.com/checklist/">
<meta property="og:title" content="자취방 입주 체크리스트 | 월세각"><meta property="og:description" content="계약 직후·입주 날·첫 주에 챙길 것, 방 문제별 해결 물품"><meta property="og:url" content="https://www.wolsegak.com/checklist/"><meta property="og:image" content="https://www.wolsegak.com/og/default.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/ds.css?v=2"><link rel="stylesheet" href="/rooms/rooms.css?v=${cssV}">
<style>
.ftc{font-size:12.5px;color:var(--sub);background:var(--soft);border-radius:12px;padding:9px 12px;margin:0 0 12px}
.prog{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700}.prog .bar{flex:1;height:10px;border-radius:999px;background:var(--soft);overflow:hidden}.prog .bar i{display:block;height:100%;width:0;background:var(--brand);transition:width .2s}
.jump{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 0}.jump a{font-size:13px;font-weight:600;text-decoration:none;color:var(--ink);background:var(--soft);border-radius:999px;padding:6px 12px}
ul.cl{list-style:none;margin:8px 0 0;padding:0}
.ck{display:flex;align-items:center;gap:10px;padding:11px 0;border-top:1px solid var(--line)}.ck:first-child{border-top:0}
.ckb input{width:22px;height:22px;accent-color:var(--brand);cursor:pointer}
.ce{font-size:22px;width:28px;text-align:center;flex:none}
.ct{flex:1;min-width:0}.ct b{display:block;font-size:15px}.ct small{display:block;color:var(--sub);font-size:12.5px;line-height:1.5}
.ck.done .ct b{text-decoration:line-through;color:var(--sub)}
.cb{flex:none;text-align:center;text-decoration:none;font-weight:800;font-size:13px;color:#fff;background:var(--brand);border-radius:10px;padding:7px 10px;line-height:1.25}.cb span{display:block;font-size:11px;font-weight:600;opacity:.9}
.ptag{display:inline-block;font-size:12.5px;font-weight:700;background:#fff1e8;color:var(--brand-ink);border-radius:999px;padding:3px 10px;margin:14px 0 0}
.bd{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line);font-size:14px}.bd:first-of-type{border-top:0}.bd small{color:var(--sub)}
@media(max-width:480px){.ct small{font-size:12px}.cb{padding:6px 8px;font-size:12px}}
</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script src="/visit.js" defer></script>
</head>
<body>
<div class="wrap">
<header>
  ${svg}
  <div><h1>자취방 입주 체크리스트</h1><p>계약 직후부터 첫 주까지, 순서대로</p></div>
  <a class="back" href="/"><i class="ic ic-home" aria-hidden="true"></i> 홈으로</a>
</header>
<section class="card">
  <p class="ftc">${AFFILIATE_FTC}</p>
  <div class="prog"><span id="progT">0 / ${all.length}</span><div class="bar"><i id="progB"></i></div></div>
  <p class="desc" style="margin:8px 0 0">준비한 것을 체크하면 이 기기에 저장돼요. 가격은 ${PRICED} 기준 참고값이라 바뀔 수 있어요.</p>
  <div class="jump">${STAGES.map(s => `<a href="#${s.id}">${esc(s.t.split(' · ')[0])}</a>`).join('')}<a href="#problem">방 문제별</a><a href="#budget">예산별</a></div>
</section>
${STAGES.map(s => `<section class="card" id="${s.id}"><h2>${esc(s.t)}</h2><p class="desc">${esc(s.d)}</p><ul class="cl">${s.k.map(row).join('')}</ul></section>`).join('\n')}
<section class="card" id="problem"><h2>방 문제별 해결템</h2><p class="desc">동네 리뷰에서 많이 나오는 불편이에요. 살아 보니 이런 문제가 있다면.</p>
${PROBLEMS.map(p => `<span class="ptag">${esc(p.tag)}</span><ul class="cl">${p.k.map(row).join('')}</ul>`).join('\n')}
</section>
<section class="card" id="budget"><h2>예산별 묶음</h2>
${BUNDLES.map(b => `<div class="bd"><span><b>${esc(b.t)}</b><br><small>${b.k.map(k => esc(ITEMS[k].n)).join(' · ')}</small></span><b style="white-space:nowrap">약 ${won(b.k.reduce((s, k) => s + ITEMS[k].p, 0))}</b></div>`).join('')}
<p class="desc" style="margin:8px 0 0">위 목록에서 같은 물품을 눌러 하나씩 담으면 돼요.</p>
</section>
<section class="card"><h2>방은 아직 못 구했나요?</h2><p class="desc" style="margin:4px 0 10px">보고 있는 방 월세가 적정한지 먼저 확인해 보세요. 살아 본 동네라면 리뷰도 남겨 주세요.</p>
<div class="actions"><a class="btn" href="/?from=checklist" style="flex:1">이 방 월세 판정하기</a><a class="btn ghost" href="/review/?from=checklist" style="flex:1">동네 리뷰 쓰기</a></div></section>
<p style="text-align:center;font-size:12.5px;color:var(--sub);margin:18px 0 30px"><a href="/">월세각</a> · <a href="/rooms/">방 넘겨요</a> · <a href="/guide/lease/">계약 가이드</a> · <a href="/terms/">이용약관</a> · <a href="/privacy/">개인정보처리방침</a><br>이티컴퍼니 · <a href="mailto:support@wolsegak.com">support@wolsegak.com</a></p>
</div>
<script>
(function(){
  var K='wsg-checklist',S={};try{S=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
  var boxes=[].slice.call(document.querySelectorAll('.ckb input')),total=${all.length};
  function paint(){var n=Object.keys(S).filter(function(k){return S[k]}).length;document.getElementById('progT').textContent=n+' / '+total+' 준비';document.getElementById('progB').style.width=(n/total*100)+'%';
    boxes.forEach(function(b){b.checked=!!S[b.dataset.k];b.closest('.ck').classList.toggle('done',b.checked)})}
  boxes.forEach(function(b){b.addEventListener('change',function(){S[b.dataset.k]=b.checked;try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}paint()})});
  document.querySelectorAll('.cb').forEach(function(a){a.addEventListener('click',function(){try{fetch('/api/visits',{method:'POST',body:JSON.stringify({k:'cm',l:'checklist_click'})})}catch(e){}})});
  paint();
})();
</script>
</body>
</html>
`;
writeFileSync(new URL('../public/checklist/index.html', import.meta.url), html);
console.log('checklist:', all.length, 'items');
