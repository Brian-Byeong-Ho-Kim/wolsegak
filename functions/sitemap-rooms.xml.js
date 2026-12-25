// 게시 중인 「방 넘겨요」 글 주소 목록 (검색엔진용)
import { db } from '../lib/auth.js';
export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin.replace('://wolsegak.com', '://www.wolsegak.com');
  let rows = [];
  try { const d = await db(env); rows = (await d.prepare("SELECT id, created FROM wsg_rooms WHERE status = 'open' AND expires > ? ORDER BY id DESC LIMIT 5000").bind(Date.now()).all()).results; } catch (e) {}
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${origin}/rooms/</loc><changefreq>daily</changefreq><priority>0.6</priority></url>\n${rows.map(r => `<url><loc>${origin}/rooms/view/?id=${r.id}</loc><lastmod>${String(r.created).slice(0, 10)}</lastmod><changefreq>daily</changefreq><priority>0.5</priority></url>`).join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}
