// AEO(답변 엔진 최적화) 공용 조각: 검색엔진·AI 답변 엔진이 "월세각"이라는 주체와 출처, 숫자의 기준을
// 정확히 읽어 가도록 구조화 데이터(JSON-LD)와 짧은 답변 문장을 만든다. API를 호출하지 않는다.
import { readFile } from 'node:fs/promises';

export const SITE = 'https://www.wolsegak.com';
export const YT_CHANNEL = 'https://www.youtube.com/@wolsegak';
export const YT_CHANNEL_ID = 'https://www.youtube.com/channel/UC8EqceTaKwGpFSYisJi9Wqg';
export const INSTAGRAM = 'https://www.instagram.com/wolsegak/';
export const SOURCE = { '@type': 'Dataset', name: '국토교통부 전월세 실거래가 자료', url: 'https://rt.molit.go.kr/', publisher: { '@type': 'GovernmentOrganization', name: '국토교통부' } };

// 사이트 전체에서 같은 @id로 가리키는 운영 주체
export const ORG = {
  '@type': 'Organization', '@id': SITE + '/#org', name: '월세각', alternateName: ['wolsegak', '월세각 wolsegak'],
  url: SITE + '/', logo: SITE + '/icons/icon-512.png', email: 'support@wolsegak.com',
  description: '국토교통부 전월세 실거래가로 대학가·사회초년생 원룸 월세가 적정한지 비교해 주는 무료 서비스',
  parentOrganization: { '@type': 'Organization', name: '이티컴퍼니' },
  sameAs: [YT_CHANNEL, YT_CHANNEL_ID, INSTAGRAM],
};
export const WEBSITE = { '@type': 'WebSite', '@id': SITE + '/#website', name: '월세각', url: SITE + '/', inLanguage: 'ko', publisher: { '@id': SITE + '/#org' } };

// 화면에도 보이는 SNS 링크 한 줄 (구조화 데이터의 sameAs와 같은 주소)
export const socialLine = `<a href="${YT_CHANNEL}" rel="me noopener" target="_blank">유튜브 @wolsegak</a> · <a href="${INSTAGRAM}" rel="me noopener" target="_blank">인스타그램 @wolsegak</a>`;

// 한 지역 숫자 묶음을 Dataset으로 (출처·기간·지역·표본 수를 기계가 읽게)
export function dataset({ name, description, url, period, place, n, dateModified }) {
  const [a, b] = period.split('~').map(x => x.replace('.', '-'));
  return {
    '@type': 'Dataset', name, description, url, inLanguage: 'ko', isAccessibleForFree: true,
    creator: { '@id': SITE + '/#org' }, isBasedOn: SOURCE, dateModified,
    temporalCoverage: `${a}/${b}`, spatialCoverage: { '@type': 'Place', name: place, address: { '@type': 'PostalAddress', addressCountry: 'KR', addressLocality: place } },
    variableMeasured: [{ '@type': 'PropertyValue', name: '원룸형 월세 중간값', unitText: '만원' }, { '@type': 'PropertyValue', name: '거래 건수', value: n }],
    measurementTechnique: '아파트를 뺀 전용 23㎡ 이하, 보증금 2천만원 이하, 갱신 제외 신규 월세 계약의 중간값',
  };
}

// 공개된 유튜브 쇼츠 → VideoObject (학교 페이지 아래 "영상으로 보기"와 같은 목록)
export function videoLd(v, about) {
  return {
    '@type': 'VideoObject', name: v.title, description: `${about} 원룸 월세 시세를 국토교통부 실거래 기준으로 짧게 정리한 영상 (월세각 유튜브)`,
    thumbnailUrl: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, uploadDate: v.date,
    contentUrl: `https://www.youtube.com/shorts/${v.id}`, embedUrl: `https://www.youtube.com/embed/${v.id}`,
    publisher: { '@id': SITE + '/#org' },
  };
}
export async function loadVideos(pub) {
  try { const j = JSON.parse(await readFile(new URL('data/yt_videos.json', pub), 'utf8')); delete j._note; return j; } catch { return {}; }
}

// 근처의 더 싼 시군구: 기준 지점(학교·역)에서 구 중심까지 직선 10km 안, 원룸형 중간 월세가 5만원 이상 낮은 곳 (최대 2곳)
// 구 중심 = 그 구의 역·대학 좌표 평균(추정). 같은 시·도만 본다(통학권 밖 비교를 줄이려고).
export async function makeCheaper(index, pub) {
  const pts = new Map();
  const add = (c, la, lo) => { if (!pts.has(c)) pts.set(c, []); pts.get(c).push([la, lo]); };
  try { for (const s of JSON.parse(await readFile(new URL('data/stations.json', pub), 'utf8')).list) add(s.sgg, s.lat, s.lng); } catch {}
  try { const g = JSON.parse(await readFile(new URL('data/univ_geo.json', pub), 'utf8')); for (const u of index.univ) { const p = g[u.name + '|' + u.campus]; if (p) add(u.sgg, p[0], p[1]); } } catch {}
  const cen = new Map([...pts].map(([c, a]) => [c, [a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[1], 0) / a.length]]));
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const short = n => n.split(' ').slice(1).join(' ') || n;
  return (code, lat, lng) => {
    const base = index.sgg.find(s => s.code === code);
    if (!base || base.m1 == null || base.c1 < 150 || lat == null) return [];
    const sido = code.slice(0, 2);
    return index.sgg.filter(s => s.code !== code && s.code.slice(0, 2) === sido && s.m1 != null && s.c1 >= 150 && cen.has(s.code) && Math.round(s.m1) <= Math.round(base.m1) - 5)
      .map(s => ({ name: short(s.name), m: Math.round(s.m1), n: s.c1, km: Math.round(km(lat, lng, ...cen.get(s.code))) }))
      .filter(s => s.km <= 10).sort((a, b) => a.m - b.m || a.km - b.km).slice(0, 2);
  };
}
export const cheaperText = (place, m, list) => list.length
  ? `같은 시·도에서 직선 10km 안팎이면서 원룸 중간 월세가 더 낮은 곳은 ${list.map(c => `${c.name} ${c.m}만원(약 ${c.km}km, ${c.n.toLocaleString('ko-KR')}건)`).join(', ')}이에요. ${place}보다 월 ${m - list[0].m}만원, 1년이면 ${(m - list[0].m) * 12}만원 낮아요. 구 전체 중간값이라 동네마다 다르고, 거리는 구 중심까지의 추정 직선거리라 통학 시간은 직접 확인하세요.`
  : '';
