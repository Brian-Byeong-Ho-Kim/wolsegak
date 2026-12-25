// 새 방·새 리뷰가 올라오면 조건이 맞는 알림 신청자에게 메일을 대기열에 넣는다
import { enqueue } from './mail.js';
const won = m => { m = Math.round(m); return m >= 10000 ? `${Math.floor(m / 10000)}억${m % 10000 ? ' ' + (m % 10000).toLocaleString('ko-KR') : ''}만` : `${m.toLocaleString('ko-KR')}만`; };
export const priceText = r => (r.rent > 0 ? `보증금 ${won(r.dep)} / 월세 ${r.rent}만원` : `전세 ${won(r.dep)}원`) + (r.fee != null ? ` · 관리비 ${r.fee}만원` : '');

export async function notifyRoom(d, room, origin, placeName) {
  const now = Date.now();
  const { results } = await d.prepare(`SELECT DISTINCT user_id, kind FROM wsg_alerts WHERE expires > ? AND user_id <> ? AND (
      (kind = 'area' AND sgg = ?)
      OR (kind = 'room' AND (sgg = ? OR (univ IS NOT NULL AND univ = ?))
          AND (room_kind IS NULL OR room_kind = 'any' OR room_kind = ?)
          AND (max_rent IS NULL OR ? <= max_rent) AND (max_dep IS NULL OR ? <= max_dep)
          AND (move_to IS NULL OR ? <= move_to)))`)
    .bind(now, room.user_id, room.sgg, room.sgg, room.univ || '', room.kind, room.rent, room.dep, room.move_in).all();
  const seen = new Set();
  for (const a of results) {
    if (seen.has(a.user_id)) continue; seen.add(a.user_id);
    await enqueue(d, {
      key: `room:${room.id}:${a.user_id}`, userId: a.user_id, delayMin: 2,
      subject: `[월세각] ${placeName}에 ${room.kind === 'short' ? '단기 양도' : '계약 승계'} 방이 올라왔어요`,
      lead: a.kind === 'room' ? '등록해 둔 「방 구해요」 조건에 맞는 방이에요.' : '관심 지역에 새 방이 올라왔어요.',
      lines: [room.title, `${placeName}${room.univ ? ' · ' + room.univ + ' 근처' : ''}`, priceText(room)],
      button: '방 보러 가기', url: `${origin}/rooms/view/?id=${room.id}&from=alert`,
      foot: '계약은 반드시 집주인과 직접 하고, 글쓴이에게 돈을 먼저 보내지 마세요. 알림은 월세각 마이페이지에서 끄거나 바꿀 수 있어요.',
    });
  }
  return seen.size;
}

export async function notifyReview(d, rv, origin, placeName, pageUrl) {
  const { results } = await d.prepare("SELECT DISTINCT user_id FROM wsg_alerts WHERE kind = 'area' AND reviews = 1 AND sgg = ? AND expires > ? AND user_id <> ?").bind(rv.sgg, Date.now(), rv.user_id).all();
  for (const a of results) await enqueue(d, {
    key: `review:${rv.sgg}:${a.user_id}:${new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10)}`, userId: a.user_id, delayMin: 2,
    subject: `[월세각] ${placeName}에 새 동네 리뷰가 올라왔어요`, lead: '관심 지역에 살아 본 사람의 리뷰가 새로 올라왔어요. (같은 지역 리뷰 알림은 하루 한 번만 보내요)',
    lines: [rv.good ? '👍 ' + rv.good : '', rv.bad ? '👎 ' + rv.bad : ''].filter(Boolean),
    button: '리뷰 보러 가기', url: pageUrl,
  });
  return results.length;
}

export async function seekers(d, sgg) {
  return (await d.prepare("SELECT COUNT(DISTINCT user_id) n FROM wsg_alerts WHERE kind = 'room' AND sgg = ? AND expires > ?").bind(sgg, Date.now()).first())?.n || 0;
}
