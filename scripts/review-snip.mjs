// 학교·역·동네 페이지에 넣는 「여기 살아본 사람들」(동네 리뷰) 칸. 내용은 /review/widget.js가 불러온다.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const V = createHash('md5').update(readFileSync(new URL('../public/review/widget.js', import.meta.url))).digest('hex').slice(0, 8);
export function reviewSection({ sgg, dong = '', stn = '', place = '' }) {
  return `<section class="card" id="rv" data-sgg="${esc(sgg)}" data-dong="${esc(dong)}" data-stn="${esc(stn)}"><h2><i class="ic ic-thumb" aria-hidden="true"></i> 여기 살아본 사람들${place ? ` <small style="font-weight:500;color:var(--sub,#6d635c);font-size:13px">${esc(place)}</small>` : ''}</h2><div class="rvb"><p style="font-size:13px;color:#6d635c;margin:6px 0 0">리뷰 불러오는 중…</p></div></section><script src="/review/widget.js?v=${V}" defer></script>`;
}
