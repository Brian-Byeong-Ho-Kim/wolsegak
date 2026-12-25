// /rooms/view/?id= : 카톡·에브리타임·검색에 링크를 붙였을 때 제목·가격·사진 미리보기가 뜨도록
// 정적 페이지(public/rooms/view/index.html)에 그 글의 제목·설명·사진 정보를 넣어서 돌려준다. 화면 내용은 그대로 rooms.js가 그린다.
import { db } from '../../../lib/auth.js';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const won = m => { m = Math.round(m); return m >= 10000 ? `${Math.floor(m / 10000)}억${m % 10000 ? ' ' + (m % 10000).toLocaleString('ko-KR') : ''}만` : `${m.toLocaleString('ko-KR')}만`; };
let SG = null;
export async function onRequestGet({ request, env }) {
  const res = await env.ASSETS.fetch(new URL('/rooms/view/', request.url));
  const url = new URL(request.url), id = +url.searchParams.get('id');
  if (!(id > 0)) return res;
  let r = null;
  try { const d = await db(env); r = d && await d.prepare("SELECT id, kind, sgg, dong, univ, size, htype, area, dep, rent, fee, move_in, lease_end, short_to, title, body, photos, status, expires FROM wsg_rooms WHERE id = ?").bind(id).first(); } catch (e) {}
  if (!r || r.status === 'hidden' || r.status === 'reported') return res;
  try { if (!SG) { const x = await (await env.ASSETS.fetch(new URL('/data/index.json', request.url))).json(); SG = Object.fromEntries(x.sgg.map(s => [s.code, s.name.split(' ').slice(1).join(' ')])); } } catch (e) { SG = {}; }
  const open = r.status === 'open' && r.expires > Date.now();
  const kind = r.kind === 'short' ? '단기 양도' : '계약 승계';
  const price = (r.rent > 0 ? `보증금 ${won(r.dep)} / 월세 ${r.rent}만` : `전세 ${won(r.dep)}`) + (r.fee != null ? ` · 관리비 ${r.fee}만` : '');
  const md = s => s ? `${+s.split('-')[1]}월${s.split('-')[2] ? ' ' + +s.split('-')[2] + '일' : ''}` : '';
  const when = r.kind === 'short' ? `${md(r.move_in)}~${md(r.short_to)}` : `${md(r.move_in)} 입주 · ${r.lease_end ? r.lease_end.slice(2, 4) + '년 ' + +r.lease_end.slice(5) + '월까지' : ''}`;
  const place = `${SG[r.sgg] || ''} ${r.dong}`.trim() + (r.univ ? ` · ${r.univ} 근처` : '');
  const title = `${open ? '' : '[마감] '}${r.title} | ${kind} · 방 넘겨요`;
  const desc = `${place} · ${price} · ${when}. ${(r.body || '').replace(/\s+/g, ' ').slice(0, 80)}`.trim();
  const canon = `${url.origin}/rooms/view/?id=${r.id}`;
  const img = r.photos ? `${url.origin}/rooms/photo/?id=${r.id}&i=0` : `${url.origin}/og/default.png`;
  const meta = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canon)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="월세각">
<meta property="og:title" content="${esc(`${r.title} (${kind})`)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canon)}"><meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">${open ? '' : '\n<meta name="robots" content="noindex">'}`;
  let html = await res.text();
  html = html.replace(/<title>[^<]*<\/title>\s*/, '').replace(/<meta name="description"[^>]*>\s*/, '').replace(/<meta name="robots"[^>]*>\s*/, '').replace('<link rel="icon"', meta + '\n<link rel="icon"');
  return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' } });
}
