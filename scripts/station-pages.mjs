// 역 주변 시세 페이지 만들기: /station/ (검색) + /station/{역}/ (역별, 검색엔진용)
// - 역 목록은 public/data/stations.json (OpenStreetMap 기반, 저장 가능)
// - 역별 페이지에는 시군구 전체 원룸형 중앙값(우리 실거래 자료)만 미리 넣고,
//   거리별 집계는 화면을 열 때 계산한다(카카오 결과는 저장하지 않음).
// - 저장이 허용된 공공 좌표 파일로 만든 public/data/geo/*.json 이 있으면 화면에서 그걸 먼저 쓴다(브이월드 지오코더 결과는 저장 금지라 쓰지 않음).
import { reviewSection } from './review-snip.mjs';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { affiliateSection } from './affiliate.mjs';   // 쿠팡 파트너스 3종 제휴(메인과 같은 섹션)
import { ORG, WEBSITE, dataset, makeCheaper, cheaperText, socialLine } from './aeo.mjs';   // AEO: 주체·출처·짧은 답변

const SITE = 'https://www.wolsegak.com';
const root = new URL('../', import.meta.url);
const pub = new URL('public/', root);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };
const dist = (a, b) => { const t = Math.PI / 180, dLa = (b.lat - a.lat) * t, dLo = (b.lng - a.lng) * t; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLo / 2) ** 2; return 2 * 6371000 * Math.asin(Math.sqrt(h)); };
const ONE = r => r[0] !== 3 && r[2] <= 23 && r[4] > 0 && r[3] <= 2000 && r[8] !== 2;

const LOGO = '<svg width="24" height="24" viewBox="0 0 64 64"><path d="M10 32 32 13l22 19v19a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="#fff"/><path d="m22 37 7 7 13-14" stroke="#ff6b3d" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function body({ h1, sub, intro = '', extra = '', tail = '', preset = null, v, lines = false }) {
  const search = (bottom) => `<section class="card${bottom ? ' other' : ''}">
  ${bottom ? '<h2>다른 역 보기</h2>' : ''}<form class="srch srchw" id="f" role="search">
    <div class="acw"><input id="q" placeholder="역 이름 (예: 신림, ㅅㄹ)" autocomplete="off" enterkeyhint="search" aria-label="역 이름" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ac"><ul id="ac" class="ac hide" role="listbox"></ul></div>
    <button class="btn" type="submit">시세 보기</button>
  </form>
  ${bottom ? '' : '<p class="ex">예시 <button type="button" data-q="신림역">신림역</button><button type="button" data-q="서울대입구역">서울대입구역</button><button type="button" data-q="회기역">회기역</button><button type="button" data-q="신촌역">신촌역</button><button type="button" data-q="강남역">강남역</button></p>'}
  <div class="picks hide" id="picks"></div>
  <p class="msg" id="msg">${bottom ? '<a href="/station/#lines">노선도에서 고르기 →</a>' : '역 이름 일부나 초성(예: ㅅㄹ)만 입력해도 후보가 떠요. 아래 노선도에서 골라도 돼요.'}</p>
</section>
`;
  // 역별 페이지: 결과 → 판정 → 지도 → 이사 준비(제휴) → 동네 표 → 설명·다른 역 순서 (첫 화면에 숫자와 판정이 보이게)
  return `<body${preset ? ' class="stpage"' : ''}>
<div class="wrap split">
<header>
  <a class="logo" href="/" aria-label="홈으로">${LOGO}</a>
  <div class="brand"><p class="kick">역 주변 시세</p><h1>${esc(h1)}</h1><p>${esc(sub)}</p></div>
  <nav class="topr" aria-label="페이지 이동"><a class="nav" href="/station/">역 찾기</a><a class="nav" href="/">홈</a></nav>
</header>
${preset ? '' : search(false)}
${lines ? `<section class="card" id="lines" data-v="${v.dv}">
  <h2>노선도에서 고르기</h2>
  <div class="tabs" id="cityTabs" role="group" aria-label="도시"></div>
  <div class="lchips" id="lineChips" role="group" aria-label="노선"></div>
  <div class="lmap" id="lineMap" aria-label="노선도"></div>
  <p class="lnote"><button type="button" id="lineAll" class="linkbtn">전체 노선 보기</button> · 지도 위 선은 역과 역을 이은 것이라 실제 선로와 조금 다를 수 있어요. 역 점을 누르면 그 역 시세로 가요.</p>
  <div id="lineList"></div>
</section>
` : ''}<section class="card hide" id="res">
  <div class="st-h"><h2 id="stName"></h2><span id="stLines"></span></div>
  <div class="cond" id="cond">
    <div class="views" id="views" role="group" aria-label="집 크기">
      <button type="button" data-v="one" aria-pressed="true">원룸형 월세</button>
      <button type="button" data-v="two" aria-pressed="false">투룸형 월세</button>
      <button type="button" data-v="jeon" aria-pressed="false">소형 전세</button>
    </div>
    <div class="views sm tt" id="ttypes" role="group" aria-label="집 종류">
      <button type="button" data-t="all" aria-pressed="true">빌라·오피스텔 모두</button>
      <button type="button" data-t="villa" aria-pressed="false">연립·다세대만</button>
      <button type="button" data-t="off" aria-pressed="false">오피스텔만</button>
    </div>
    <form class="judge" id="judge" novalidate>
      <p class="jt" id="jTitle">본 방 조건 <small>(선택 · 넣으면 판정까지)</small></p>
      <div class="jrow">
        <label>보증금<span class="u"><input id="jDep" inputmode="numeric" placeholder="500" autocomplete="off">만원</span></label>
        <label id="jRentWrap">월세<span class="u"><input id="jRent" inputmode="numeric" placeholder="55" autocomplete="off">만원</span></label>
        <label>관리비<span class="u"><input id="jFee" inputmode="numeric" placeholder="7" autocomplete="off">만원</span></label>
        <button class="btn" type="submit">판정하기</button>
      </div>
      <p class="jh err" id="jMsg"></p>
    </form>
    <p class="jh" id="jHint"></p>
  </div>
  <div class="rings" id="rings"></div>
  <p class="cap">역에서 직선거리별 <b>빌라·오피스텔</b> 계약 중앙값 · 최근 12개월 신규 계약 · 관리비 제외</p>
  <div class="save hide" id="save"></div>
  <div class="acts hide" id="acts">
    <a class="btn act1" id="mktLink" href="/">📊 이 동네 시세 자세히 보기</a>
  </div>
  <details class="more"><summary>기준 자세히</summary>
    <p class="basis" id="basis"></p>
  </details>
  <div id="smapWrap"><div id="smap"></div><div class="prog" id="prog">지도 불러오는 중…</div></div>
  <button type="button" class="condFab hide" id="condFab">⚙️ 조건 바꾸기</button>
  <div class="legend"><span><i style="background:var(--r1)"></i>300m 안</span><span><i style="background:var(--r2)"></i>300~650m</span><span><i style="background:var(--r3)"></i>650m~1km</span><span>점을 누르면 거래와 「판정」 버튼</span></div>
</section>

<section class="card hide" id="dongCard">
  <h2>역 주변 동네별 시세 <small style="font-weight:500;color:var(--sub);font-size:13px">단독·다가구 포함</small></h2>
  <p class="lead" style="font-size:13.5px;margin:0">단독·다가구는 주소가 공개되지 않아 건물 위치를 알 수 없어요. 그래서 역 1km 안에 걸친 동네(법정동) 전체 거래로 따로 보여 드려요.</p>
  <table><thead><tr><th>동네</th><th>역에서</th><th id="dongCol">원룸형 월세 중앙값</th><th>거래</th></tr></thead><tbody id="dongs"></tbody></table>
</section>
${intro}${extra}${preset ? search(true) : ''}${tail}
<footer>${socialLine}<br><a href="/">이 방 월세 판정하기</a> · <a href="/station/">역 주변 시세</a> · <a href="/u/">학교별 시세</a> · <a href="/updates/">업데이트 소식</a> · <a href="/terms/">이용약관</a> · <a href="/privacy/">개인정보처리방침</a><br><small>역 위치: © OpenStreetMap contributors (ODbL) · 실거래: 국토교통부</small><br><small>이티컴퍼니 · <a href="mailto:support@wolsegak.com">support@wolsegak.com</a></small></footer>
</div>
${preset ? `<script>window.__ST=${JSON.stringify(preset).replace(/</g, '\\u003c')};</script>` : ''}
<script src="/station/app.js?v=${v.js}" defer></script>${lines ? `<script src="/station/lines.js?v=${v.lj}" defer></script>` : ''}
</body>
</html>
`;
}

function head({ title, desc, canon, ld, v, noindex = false }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">${noindex ? '\n<meta name="robots" content="noindex,follow">' : ''}
<link rel="canonical" href="${canon}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canon}"><meta property="og:image" content="${SITE}/og/default.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://dapi.kakao.com"><link rel="preconnect" href="https://t1.daumcdn.net">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/ds.css?v=2"><link rel="stylesheet" href="/station/station.css?v=${v.css}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
<script src="/mypage-btn.js?v=3" defer></script><script src="/visit.js" defer></script>
</head>
`;
}

export async function buildStationPages(index, slugOf) {
  const h = async f => createHash('md5').update(await readFile(new URL(f, pub))).digest('hex').slice(0, 8);
  const v = { js: await h('station/app.js'), css: await h('station/station.css'), lj: await h('station/lines.js'), dv: (await h('data/lines.json').catch(() => '0')) + (await h('data/stations.json').catch(() => '0')).slice(0, 4) };
  // 검색 페이지
  await writeFile(new URL('station/index.html', pub), head({ title: '역 주변 월세 시세 — 역에서 5분·10분·15분 거리별 실거래 | 월세각', desc: '지하철역을 고르면 역 중심에서 직선 300m·650m·1km 구간별 원룸·투룸 월세와 소형 전세 계약 중앙값을 비교해요. 국토교통부 전월세 실거래 기준.', canon: SITE + '/station/', v }) +
    body({ h1: '역 주변 시세', sub: '역에서 거리별로 계약 중앙값이 얼마나 다른지', v, lines: true }));
  let st;
  try { st = JSON.parse(await readFile(new URL('data/stations.json', pub), 'utf8')); } catch (e) { console.log('역 목록 없음 — 역별 페이지는 건너뜀'); return []; }
  const sggCache = {};
  const cheaper = await makeCheaper(index, pub);
  const BUILT = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const sggData = async c => sggCache[c] !== undefined ? sggCache[c] : (sggCache[c] = await readFile(new URL(`data/sgg/${c}.json`, pub), 'utf8').then(JSON.parse).catch(() => null));
  // 예전 역별 페이지 정리 후 다시 만든다 (index.html·app.js·station.css 는 남김)
  const { readdir } = await import('node:fs/promises');
  for (const n of await readdir(new URL('station/', pub)).catch(() => [])) if (!/\./.test(n)) await rm(new URL(`station/${n}/`, pub), { recursive: true, force: true });
  const list = st.list.filter(s => index.sgg.some(g => g.code === s.sgg));
  const urls = [];
  for (const s of list) {
    const d = await sggData(s.sgg); if (!d) continue;
    const gname = index.sgg.find(g => g.code === s.sgg).name, gshort = gname.split(' ').slice(1).join(' ') || gname;
    const one = d.rows.filter(ONE).map(r => r[4]);
    const m = one.length >= 15 ? Math.round(med(one)) : null;
    const per = d.from && d.to ? `${d.from.slice(0, 4)}.${d.from.slice(4, 6)}~${d.to.slice(0, 4)}.${d.to.slice(4, 6)}` : '최근 12개월';
    const lines = s.lines.length ? s.lines.join('·') : '';
    const near = list.filter(o => o !== s).map(o => ({ o, d: dist(s, o) })).sort((a, b) => a.d - b.d).slice(0, 6);
    const univs = (index.univ || []).filter(u => u.sgg === s.sgg).slice(0, 8);
    const yr = (d.to || '').slice(0, 4) || BUILT.slice(0, 4);
    const sn = /역$/.test(s.n) ? s.n : s.n + '역';
    const title = m ? `${sn} 근처 원룸 월세 시세 ${yr} · ${gshort} 중간 ${m}만원 | 월세각` : `${sn} 근처 원룸 월세 시세 ${yr} — 역에서 거리별 실거래 | 월세각`;
    const desc = `${s.n}${lines ? '(' + lines + ')' : ''} 주변 원룸·투룸 월세와 소형 전세 실거래를 역에서 직선 300m·650m·1km 구간별 계약 중앙값으로 비교해요.${m ? ` ${gshort} 원룸형 월세 중앙값 ${m}만원(${per}, ${one.length.toLocaleString()}건).` : ''} 본 방 보증금·월세로 바로 판정해 보세요.`;
    const canon = `${SITE}/station/${encodeURIComponent(s.slug)}/`;
    const cheap = m ? cheaper(s.sgg, s.lat, s.lng) : [];
    const faq = m ? [
      [`${s.n} 근처 원룸 월세는 얼마예요?`, `${s.n}이 있는 ${gshort} 전체의 원룸형 월세 중앙값은 ${m}만원이에요(아파트 제외 전용 23㎡ 이하·보증금 2천만원 이하·신규 계약, ${per} 국토교통부 실거래 ${one.length.toLocaleString()}건, 관리비 제외). 역 바로 앞이 아니라 구 전체 값이에요. 역 중심 300m·650m·1km 구간별 중앙값은 이 페이지에서 바로 계산해 보여 드려요.`],
      ...(cheap.length ? [[`${s.n} 근처에서 월세가 더 싼 지역은 어디예요?`, cheaperText(gshort, m, cheap)]] : []),
      ['역에서 가까울수록 월세가 비싼가요?', '역마다 달라요. 이 페이지의 지도와 표에서 역 중심 직선 300m 안, 300~650m, 650m~1km 구간별 빌라·오피스텔 계약 중앙값을 비교해 보세요. 구간마다 거래가 5건 미만이면 "거래 적음"으로 표시해요.'],
    ] : [];
    const ld = { '@context': 'https://schema.org', '@graph': [ORG, WEBSITE,
      ...(faq.length ? [{ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : []),
      ...(m ? [dataset({ name: `${s.n}이 있는 ${gshort} 원룸형 월세 실거래 통계`, description: faq[0][1], url: canon, period: per.includes('~') ? per : '2026.01~2026.12', place: gname, n: one.length, dateModified: BUILT })] : []),
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '월세각', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: '역 주변 시세', item: SITE + '/station/' }, { '@type': 'ListItem', position: 3, name: s.n, item: canon }] },
      { '@type': 'TrainStation', name: s.n, address: { '@type': 'PostalAddress', addressRegion: gname.split(' ')[0], addressLocality: gshort, addressCountry: 'KR' }, geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng } },
      { '@type': 'WebPage', '@id': canon, name: title, description: desc, url: canon, inLanguage: 'ko', dateModified: BUILT, isPartOf: { '@id': SITE + '/#website' }, publisher: { '@id': SITE + '/#org' } }
    ] };
    let agg = null; try { agg = JSON.parse(await readFile(new URL(`data/sagg/${s.slug}.json`, pub), 'utf8')); } catch (e) {}
    const ac = agg && agg.r['one.all'];
    const aggHtml = ac && ac.some(c => c[0] >= 5) ? `<p class="kpi">역 중심 직선거리별 빌라·오피스텔 원룸형 월세 계약 중앙값: ${['300m 안', '300~650m', '650m~1km'].map((l, i) => `${l} <b>${ac[i][0] >= 5 ? ac[i][1] + '만원' : '거래 적음'}</b>(${ac[i][0]}건)`).join(' · ')}<small>(아파트 제외 전용 23㎡ 이하·보증금 2천만원 이하·신규 계약, ${esc(agg.period)}, 관리비 제외, 건물 위치: 행정안전부 주소정보)</small></p>` : '';
    const intro = `<section class="card seo"><p><b>${esc(s.n)}</b>${lines ? ` (${esc(lines)})` : ''}은 ${esc(s.region)}에 있어요. 아래에서 역 중심 직선거리 <b>300m 안·300~650m·650m~1km</b> 구간별로 원룸형·투룸형 월세와 소형 전세 계약 중앙값을 비교할 수 있어요.</p>${aggHtml}${m ? `<p class="kpi">${esc(gshort)} 전체 원룸형 월세 중앙값 <b>${m}만원</b> <small>(단독·다가구 포함, 아파트 제외 전용 23㎡ 이하·보증금 2천만원 이하·신규 계약, ${per}, ${one.length.toLocaleString()}건, 관리비 제외)</small></p>` : ''}</section>`;
    // 쿠팡 추천은 시세 표를 다 본 뒤 아래쪽(리뷰 바로 위)에
    const tail = `${affiliateSection()}${reviewSection({ sgg: s.sgg, stn: s.slug, place: s.n + '·' + gshort + ' 리뷰' })}${faq.length ? `<section class="card seo"><h2>자주 묻는 질문</h2>${faq.map(([q, a]) => `<h3 style="font-size:15px;margin:14px 0 4px">${esc(q)}</h3><p style="margin:0">${esc(a)}</p>`).join('')}</section>` : ''}`;
    const extra = `<section class="card links"><p style="margin:0 0 10px"><a href="/station/#lines">🚇 노선도에서 다른 역 고르기 →</a></p>${near.length ? `<h2>가까운 역</h2><p class="chips">${near.map(x => `<a href="/station/${encodeURIComponent(x.o.slug)}/">${esc(x.o.n)} <small>${(x.d / 1000).toFixed(1)}km</small></a>`).join('')}</p>` : ''}${univs.length ? `<h2>${esc(gshort)} 학교별 시세</h2><p class="chips">${univs.map(u => `<a href="/u/${encodeURIComponent(slugOf ? slugOf(u) : u.name)}/">${esc(u.name)}</a>`).join('')}</p>` : ''}</section>`;
    const preset = { n: s.n, slug: s.slug, lat: s.lat, lng: s.lng, lines: s.lines, sgg: s.sgg, region: s.region };
    await mkdir(new URL(`station/${s.slug}/`, pub), { recursive: true });
    await writeFile(new URL(`station/${s.slug}/index.html`, pub), head({ title, desc, canon, ld, v, noindex: !m }) + body({ h1: `${s.n} 주변 원룸 월세`, sub: `${s.region}${lines ? ' · ' + lines : ''}`, intro, extra, tail, preset, v }));
    if (m) urls.push([`/station/${encodeURIComponent(s.slug)}/`, s.lines.length ? '0.6' : '0.4', 'weekly']);  // 구 원룸 거래가 15건 미만이면 noindex·사이트맵 제외
  }
  console.log(`역별 페이지 ${urls.length}곳`);
  return urls;
}
