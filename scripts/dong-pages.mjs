// 서울 동네별 원룸 월세 페이지(public/dong/…)를 만든다. API를 호출하지 않는다.
// 범위: 서울, 원룸형(아파트 제외·전용 23㎡ 이하·보증금 2천만원 이하·월세 있는 신규 계약·최근 12개월) 거래 30건 이상 동.
// 사용: node scripts/dong-pages.mjs  (동네 페이지 생성 + sitemap.xml에 동네 주소 추가)
// pages.mjs에서도 buildDongPages()를 불러 sitemap에 합친다(station-pages 패턴).
import { reviewSection } from './review-snip.mjs';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { affiliateSection } from './affiliate.mjs';
import { trendSvg, lastYear } from './trend.mjs';   // 쿠팡 파트너스 3종 제휴(메인과 같은 섹션)

const SITE = 'https://www.wolsegak.com';
const root = new URL('../', import.meta.url);
const pub = new URL('public/', root);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => n == null || !isFinite(n) ? '-' : Math.round(n).toLocaleString('ko-KR');
const won = m => { m = Math.round(m); return m >= 10000 ? `${Math.floor(m / 10000)}억${m % 10000 ? ' ' + (m % 10000).toLocaleString('ko-KR') : ''}만원` : `${m.toLocaleString('ko-KR')}만원`; };
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };
const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const slugOfDefault = u => {
  let s = u.name.replace(/\s+/g, '').replace(/[()（）]/g, m => /[(（]/.test(m) ? '-' : '').replace(/[\/?#%]/g, '');
  if (u.campus !== '본교' && !/[(（]/.test(u.name)) s += '-' + u.campus;
  return s.replace(/-+$/, '');
};

export async function buildDongPages(index, slugOf = slugOfDefault) {
  // 동네 페이지도 /u/u.css를 쓰므로, 스타일을 고쳤을 때 브라우저 캐시가 예전 파일을 붙들지 않게 내용 해시를 붙인다
  const ucssV = createHash('md5').update(await readFile(new URL('u/u.css', pub))).digest('hex').slice(0, 8);
  const period = `${index.from.slice(0, 4)}.${index.from.slice(4)}~${index.to.slice(0, 4)}.${index.to.slice(4)}`;
  const seoul = index.sgg.filter(s => s.name.startsWith('서울특별시 '));
  const all = []; // {gu, dong, slug, path, n, m, p25, p75, dep, guM, guN, areaRows, code}
  for (const s of seoul) {
    const gu = s.name.split(' ')[1];
    const d = JSON.parse(await readFile(new URL(`data/sgg/${s.code}.json`, pub), 'utf8'));
    const R = d.rows.filter(r => r[8] !== 2);
    const w = R.filter(r => r[0] !== 3 && r[2] <= 23 && r[4] > 0 && r[3] <= 2000);
    // 작년 같은 달 비교용 (public/data/prev/ 가 있을 때)
    let pw = [];
    try { const pv = JSON.parse(await readFile(new URL(`data/prev/${s.code}.json`, pub), 'utf8')); pw = pv.rows.filter(r => r[8] !== 2 && r[0] !== 3 && r[2] <= 23 && r[4] > 0 && r[3] <= 2000).map(r => [pv.dongs[r[1]], r[4], String(r[7]).padStart(6, '0').slice(0, 4)]); } catch {}
    const byDong = new Map();
    for (const r of w) { const k = d.dongs[r[1]]; if (!byDong.has(k)) byDong.set(k, []); byDong.get(k).push(r); }
    for (const [dong, rows] of byDong) {
      if (rows.length < 30) continue;
      const rents = rows.map(r => r[4]);
      const bands = [[0, 23, '23㎡ 이하 (원룸, ~7평)'], [23, 36, '23~36㎡ (1.5룸·투룸, 7~11평)'], [36, 60, '36~60㎡ (11~18평)'], [60, 85, '60~85㎡ (18~26평)']];
      const dongRows = R.filter(r => d.dongs[r[1]] === dong);
      const areaRows = bands.map(([lo, hi, l]) => {
        const a = dongRows.filter(r => r[0] !== 3 && r[2] > lo && r[2] <= hi && r[4] > 0 && r[3] <= (hi <= 23 ? 2000 : 5000)).map(r => r[4]);
        return { l, n: a.length, m: med(a), dep: hi <= 23 ? 2000 : 5000 };
      }).filter(a => a.n >= 5);
      const months = {};
      for (const r of rows) { const k = String(r[7]).padStart(6, '0').slice(0, 4); (months[k] ||= []).push(r[4]); }
      const pmon = {};
      for (const [dn, rent, k] of pw) if (dn === dong) (pmon[k] ||= []).push(rent);
      const mo = Object.keys(months).sort().map(k => { const a = pmon[lastYear(k)] || []; return { k, n: months[k].length, m: med(months[k]), pn: a.length, pm: a.length >= 3 ? med(a) : null }; });
      const slug = `서울-${gu}-${dong}`;
      all.push({ gu, dong, slug, path: `/dong/${encodeURIComponent(slug)}/`, code: s.code,
        n: rows.length, m: med(rents), p25: q(rents, .25), p75: q(rents, .75),
        dep: med(rows.map(r => r[3])), guM: s.m1, guN: s.c1, areaRows, mo, sggName: s.name });
    }
  }
  all.sort((a, b) => a.gu.localeCompare(b.gu, 'ko') || b.n - a.n);

  const foot = `<footer>
<div>데이터: 국토교통부 전월세 실거래가 자료(단독/다가구·연립다세대·오피스텔·아파트). 최근 12개월(${period}), 전용 85㎡ 이하, 갱신 계약 제외. ${esc(index.updated)} 갱신.</div>
<div>실거래 신고에는 관리비가 없어요. 같은 건물이라도 층·방향·옵션에 따라 가격이 달라요. 월세각은 공공데이터로 만든 참고 서비스이며, 법률·금융 자문이 아닙니다.</div>
<div style="margin-top:10px">방 구하기 가이드 · <a href="/guide/dorm-rejected/">기숙사 떨어지면</a> · <a href="/guide/seoul-ranking/">서울 대학가 월세 순위</a> · <a href="/guide/how-to-judge/">이 월세 비싼 걸까</a> · <a href="/guide/lease/">계약 가이드</a> · <a href="/guide/brokerage-fee/">중개수수료</a> · <a href="/youth/support/">청년 주거 지원</a></div>
<div style="margin-top:10px"><a href="/dong/">서울 동네별 월세</a> · <a href="/u/">학교별 월세 시세</a> · <a href="/station/">역 주변 시세</a> · <a href="/terms/">이용약관</a> · <a href="/privacy/">개인정보처리방침</a></div>
<div style="margin-top:6px;line-height:1.7">이티컴퍼니 · <a href="mailto:support@wolsegak.com">support@wolsegak.com</a></div>
<div style="margin-top:4px;font-weight:600;color:var(--ink)">© 2026 이티컴퍼니</div>
</footer>
</div>
</body>
</html>
`;
  const head = ({ title, desc, path, extra = '' }) => `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="월세각">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/og/default.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/ds.css?v=2"><link rel="stylesheet" href="/u/u.css?v=${ucssV}">
<script src="/visit.js" defer></script>
${extra}
<script src="/mypage-btn.js?v=3" defer></script></head>
<body>
<div class="wrap">
<header><a class="home" href="/"><span class="logo"><svg width="22" height="22" viewBox="0 0 64 64"><path d="M10 32 32 13l22 19v19a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="#fff"/><path d="m22 37 7 7 13-14" stroke="#ff6b3d" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span><b>월세각</b><small>이 월세, 각 나오나?</small></span></a><nav class="topr"><a class="tb" href="/"><i class="ic ic-home" aria-hidden="true"></i> 홈</a></nav></header>
`;

  await rm(new URL('dong/', pub), { recursive: true, force: true });
  await mkdir(new URL('dong/', pub), { recursive: true });

  for (const p of all) {
    const diff = p.guM != null ? Math.round(p.m - p.guM) : null;
    const diffText = diff == null ? '' : diff === 0 ? `${p.gu} 전체 중간값과 같아요` : `${p.gu} 전체 중간값(${fmt(p.guM)}만원)보다 ${fmt(Math.abs(diff))}만원 ${diff > 0 ? '비싸요' : '싸요'}`;
    const title = `${p.gu} ${p.dong} 원룸 월세 중간값 ${fmt(p.m)}만원 | 월세각`;
    const desc = `${p.gu} ${p.dong} 원룸 실거래 ${p.n.toLocaleString()}건 기준 보증금 2천만원 이하 중간 월세 ${fmt(p.m)}만원, 절반이 ${fmt(p.p25)}~${fmt(p.p75)}만원. ${diffText}. 국토교통부 실거래가 기준.`;
    const others = all.filter(x => x.gu === p.gu && x !== p)
      .sort((a, b) => Math.abs(a.m - p.m) - Math.abs(b.m - p.m)).slice(0, 8);
    const schools = (index.univ || []).filter(u => u.sgg === p.code).slice(0, 12);
    const faq = [
      [`${p.dong} 원룸 월세는 보통 얼마예요?`, `${p.gu} ${p.dong}에서 최근 12개월 신고된 원룸형(아파트 제외, 전용 23㎡ 이하) 월세 계약 중 보증금 2천만원 이하 ${p.n.toLocaleString()}건의 중간 월세는 ${fmt(p.m)}만원이고, 절반이 ${fmt(p.p25)}~${fmt(p.p75)}만원 사이였어요. 중간 보증금은 ${won(p.dep)}이에요.`],
      [`${p.dong}은 ${p.gu}에서 비싼 동네인가요?`, diffText ? `${diffText}. 구 전체 중간값은 같은 기준 ${p.guN.toLocaleString()}건으로 낸 값이에요.` : '구 전체와 비교할 거래가 적어요.'],
      ['관리비도 포함된 가격인가요?', '아니요. 실거래 신고에는 관리비가 없어서 월세만 비교해요. 관리비가 큰 집은 실제 부담이 더 커요.'],
    ];
    const ld = [
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: '월세각', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: '서울 동네별 월세', item: SITE + '/dong/' },
        { '@type': 'ListItem', position: 3, name: `${p.gu} ${p.dong}`, item: SITE + p.path }] },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([qq, a]) => ({ '@type': 'Question', name: qq, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ];
    const html = head({ title, desc, path: p.path, extra: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` }) + `
<nav class="crumb"><a href="/">월세각</a> › <a href="/dong/">서울 동네별 월세</a> › ${esc(p.gu)} ${esc(p.dong)}</nav>
<h1>${esc(p.gu)} ${esc(p.dong)} 원룸 월세 시세</h1>
<p class="lead">서울특별시 ${esc(p.gu)} ${esc(p.dong)} 실거래 기준 · ${period}</p>
<section class="hero">
  <div class="lab">${esc(p.dong)} 원룸 중간 월세</div>
  <div class="big">${fmt(p.m)}<small>만원</small></div>
  <div class="desc">절반이 <b>${fmt(p.p25)}~${fmt(p.p75)}만원</b> 사이 · 중간 보증금 ${won(p.dep)} · 거래 ${p.n.toLocaleString()}건${diffText ? ` · ${esc(diffText)}` : ''}</div>
  <div class="basis">기준: ${esc(p.dong)} 전체 · 원룸형 = 아파트를 뺀 전용 23㎡(7평) 이하 · 보증금 2천만원 이하 · 신규 계약(갱신 제외) · 최근 12개월 · 관리비 제외. 학교 페이지 숫자는 구 전체 기준이라 다를 수 있어요.</div>
</section>
<a class="cta" href="/?appmap=1&amp;go=${encodeURIComponent(p.sggName + ' ' + p.dong)}&amp;budget=1"><i class="ic ic-pin" aria-hidden="true"></i> 💰 내 예산으로 ${esc(p.dong)} 매물 찾기</a>
<p class="hint">보증금·월세 최대를 넣으면 ${esc(p.dong)}에서 예산 안에 실제로 계약된 건물을 지도에 🏠로 보여 드려요. 이미 본 방이 있다면 <a href="/?s=${p.code}&amp;d=${encodeURIComponent(p.dong)}">그 방이 비싼지 비교해 보기 →</a></p>
<section class="card"><h2><i class="ic ic-chart" aria-hidden="true"></i> 월별 중간 월세 <small>· 작년 같은 달과 비교</small></h2>${trendSvg(p.mo)}</section>
<p class="more" style="text-align:center"><a href="/?appmap=1&amp;go=${encodeURIComponent(p.sggName + ' ' + p.dong)}">🗺 지도에서 ${esc(p.dong)} 실거래 위치 보기 →</a></p>
${p.areaRows.length ? `<section class="card"><h2><i class="ic ic-ruler" aria-hidden="true"></i> 크기별 <small>· ${esc(p.dong)}, 아파트 제외</small></h2><table><tr><th>크기</th><th>중간 월세</th><th>거래</th></tr>${p.areaRows.map(a => `<tr><td>${a.l}<br><small>보증금 ${won(a.dep)} 이하</small></td><td><b>${fmt(a.m)}만원</b></td><td>${a.n.toLocaleString()}건</td></tr>`).join('')}</table></section>` : ''}
${affiliateSection()}
${reviewSection({ sgg: p.code, dong: p.dong, place: p.gu + ' ' + p.dong })}
<section class="card"><h2><i class="ic ic-bulb" aria-hidden="true"></i> 자주 묻는 질문</h2>${faq.map(([qq, a]) => `<h3>${esc(qq)}</h3><p>${esc(a)}</p>`).join('')}</section>
${others.length ? `<section class="card"><h2><i class="ic ic-pin" aria-hidden="true"></i> ${esc(p.gu)} 다른 동네</h2><div class="links">${others.map(x => `<a href="${x.path}">${esc(x.dong)} <small>${fmt(x.m)}만</small></a>`).join('')}</div></section>` : ''}
${schools.length ? `<section class="card"><h2><i class="ic ic-cap" aria-hidden="true"></i> ${esc(p.gu)} 학교별 월세 시세</h2><div class="links">${schools.map(u => `<a href="/u/${encodeURIComponent(slugOf(u))}/">${esc(u.name)}${u.campus !== '본교' && !/[(（]/.test(u.name) ? ' ' + esc(u.campus) : ''}</a>`).join('')}</div></section>` : ''}
<p class="more"><a href="/dong/">서울 동네별 월세 보기 →</a></p>
` + foot;
    await mkdir(new URL(`dong/${p.slug}/`, pub), { recursive: true });
    await writeFile(new URL(`dong/${p.slug}/index.html`, pub), html);
  }

  // 목록 페이지
  const byGu = new Map();
  for (const p of all) { if (!byGu.has(p.gu)) byGu.set(p.gu, []); byGu.get(p.gu).push(p); }
  const listTitle = '서울 동네별 원룸 월세 시세 | 월세각';
  const listDesc = `서울 ${all.length}개 동네의 원룸 실거래 중간 월세. 아파트 제외, 전용 23㎡ 이하, 보증금 2천만원 이하, 최근 12개월 신규 계약 기준.`;
  const listHtml = head({ title: listTitle, desc: listDesc, path: '/dong/' }) + `
<nav class="crumb"><a href="/">월세각</a> › 서울 동네별 월세</nav>
<h1>서울 동네별 원룸 월세 시세</h1>
<p class="lead">원룸형 거래 30건 이상인 서울 ${all.length}개 동 · ${period} · 관리비 제외</p>
${[...byGu].map(([gu, ps]) => `<section class="card"><h2>${esc(gu)} <small>${ps.length}개 동</small></h2><div class="links">${ps.map(p => `<a href="${p.path}">${esc(p.dong)} <small>${fmt(p.m)}만</small></a>`).join('')}</div></section>`).join('')}
${affiliateSection()}
` + foot;
  await writeFile(new URL('dong/index.html', pub), listHtml);

  return [['/dong/', '0.8', 'weekly'], ...all.map(p => [p.path, '0.7', 'weekly'])];
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const index = JSON.parse(await readFile(new URL('data/index.json', pub), 'utf8'));
  const urls = await buildDongPages(index);
  // sitemap.xml에 동네 주소만 추가 (pages.mjs 전체 실행은 학교 페이지 대량 재생성을 피한다)
  const smPath = new URL('sitemap.xml', pub);
  let sm = await readFile(smPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  const missing = urls.filter(([p]) => !sm.includes(`<loc>${SITE}${p}</loc>`));
  if (missing.length) {
    const add = missing.map(([p, pr, cf]) => `<url><loc>${SITE}${p}</loc><lastmod>${today}</lastmod><changefreq>${cf}</changefreq><priority>${pr}</priority></url>`).join('\n') + '\n';
    sm = sm.replace('</urlset>', add + '</urlset>');
    await writeFile(smPath, sm);
  }
  console.log(`동네 페이지 ${urls.length - 1}개 + 목록, sitemap 추가 ${missing.length}개`);
}
