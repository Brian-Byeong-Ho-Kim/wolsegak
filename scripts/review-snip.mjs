// 학교·역·동네 페이지에 넣는 「여기 살아본 사람들」(동네 리뷰) 칸. 내용은 /review/widget.js가 불러온다.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const V = createHash('md5').update(readFileSync(new URL('../public/review/widget.js', import.meta.url))).digest('hex').slice(0, 8);
export function reviewSection({ sgg, dong = '', stn = '', place = '', univ = '' }) {
  const pilot = /^(11|28|41)/.test(String(sgg));   // 「방 넘겨요」 시범 지역: 서울·인천·경기
  const rooms = pilot ? `<p style="margin:14px 0 0;font-size:14px">🔑 계약 기간이 남은 방을 넘기거나 단기로 구한다면 <a href="/rooms/?${univ ? 'univ=' + encodeURIComponent(univ) : 'sgg=' + esc(sgg)}"><b>방 넘겨요</b> 게시판</a>에서 직거래할 수 있어요.</p>` : '';
  return `<section class="card" id="rv" data-sgg="${esc(sgg)}" data-dong="${esc(dong)}" data-stn="${esc(stn)}"><h2><i class="ic ic-thumb" aria-hidden="true"></i> 여기 살아본 사람들${place ? ` <small style="font-weight:500;color:var(--sub,#6d635c);font-size:13px">${esc(place)}</small>` : ''}</h2><div class="rvb"><p style="font-size:13px;color:#6d635c;margin:6px 0 0">리뷰 불러오는 중…</p></div>${rooms}</section><script src="/review/widget.js?v=${V}" defer></script>`;
}
