// /rooms/photo/?id=&i= : 방 사진 (검색·미리보기 수집기가 /api/를 막아 두는 robots.txt를 따르므로 /api/ 밖에서도 보여 준다)
import { db } from '../../../lib/auth.js';
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, id = Math.round(+q.get('id')), i = Math.min(4, Math.max(0, Math.round(+q.get('i') || 0)));
  const d = await db(env);
  const p = d && id > 0 && await d.prepare("SELECT p.mime, p.data FROM wsg_room_photos p JOIN wsg_rooms r ON r.id = p.room_id WHERE p.room_id = ? AND p.idx = ? AND r.status NOT IN ('hidden', 'reported')").bind(id, i).first();
  if (!p) return new Response('', { status: 404 });
  return new Response(p.data instanceof ArrayBuffer ? p.data : new Uint8Array(p.data), { headers: { 'content-type': p.mime, 'cache-control': 'public, max-age=86400' } });
}
