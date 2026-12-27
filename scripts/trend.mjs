// 월별 원룸 중간 월세 그래프 (올해 · 작년 같은 달 · 거래 건수 · 월별 표). 학교·동네 페이지가 같이 쓴다.
// mo: [{k:'yymm', n, m, pn, pm}]  (pm·pn: 작년 같은 달, 없으면 생략)
const fmt = n => n == null || !isFinite(n) ? '-' : Math.round(n).toLocaleString('ko-KR');
const ym = s => `20${s.slice(0, 2)}.${s.slice(2, 4)}`;
const lastYear = k => String(+k.slice(0, 2) - 1).padStart(2, '0') + k.slice(2);
const monthName = k => `20${k.slice(0, 2)}년 ${+k.slice(2)}월`;
function peakMonths(mo) {
  const ok = mo.slice(0, -1).filter(m => m.m != null && m.n >= 10);
  if (ok.length < 3) return null;
  const hi = ok.reduce((a, b) => (b.m > a.m ? b : a)), lo = ok.reduce((a, b) => (b.m < a.m ? b : a));
  return hi.m > lo.m ? { hi, lo } : null;
}
export { lastYear };
export function trendSvg(mo) {
  const pts = mo.filter(m => m.m != null && m.n >= 3);
  if (pts.length < 3) return '';
  const pk = peakMonths(mo);
  const W = 680, H = 300, L = 40, Rg = 12, T = 22, B = 46, bw = (W - L - Rg) / mo.length;
  const okP = m => m.pm != null && m.pn >= 3, okM = m => m.m != null && m.n >= 3;
  const pv = mo.filter(okP).map(m => m.pm);
  const vals = pts.map(m => m.m), all = vals.concat(pv);
  const step = (Math.max(...all) - Math.min(...all)) > 20 ? 10 : 5;
  const lo = Math.max(0, Math.floor(Math.min(...all) / step) * step - step), hi = Math.ceil(Math.max(...all) / step) * step + step;
  const maxN = Math.max(...mo.map(m => m.n)), ch = H - T - B;
  const x = i => L + bw * i + bw / 2, y = v => T + ch - (v - lo) / ((hi - lo) || 1) * ch;
  const ticks = []; for (let v = lo; v <= hi + 0.01; v += step) ticks.push(v);
  const poly = (f, ok) => mo.map((m, i) => ok(m) ? `${x(i).toFixed(1)},${y(f(m)).toFixed(1)}` : null).filter(Boolean).join(' ');
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="월별 원룸 중간 월세 (올해·작년 같은 달)">
${ticks.map(v => `<line x1="${L}" x2="${W - Rg}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#eee6df" stroke-width="1"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" font-size="11" fill="#8a817a" text-anchor="end">${v}</text>`).join('')}
${mo.map((m, i) => { const h = m.n / maxN * ch * 0.45; return `<rect x="${(L + bw * i + 4).toFixed(1)}" y="${(T + ch - h).toFixed(1)}" width="${(bw - 8).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="#fde5cf"><title>${ym(m.k)} 거래 ${m.n}건</title></rect>`; }).join('')}
${pv.length > 1 ? `<polyline points="${poly(m => m.pm, okP)}" fill="none" stroke="#a8a29e" stroke-width="2.5" stroke-dasharray="6 5" stroke-linejoin="round"/>` : ''}
${mo.map((m, i) => okP(m) ? `<circle cx="${x(i).toFixed(1)}" cy="${y(m.pm).toFixed(1)}" r="3.2" fill="#a8a29e"><title>작년 ${ym(lastYear(m.k))} 중간 월세 ${fmt(m.pm)}만원 (${m.pn}건)</title></circle><text x="${x(i).toFixed(1)}" y="${(y(m.pm) + (okM(m) && m.m < m.pm ? -8 : 15)).toFixed(1)}" font-size="10.5" fill="#8a817a" text-anchor="middle">${fmt(m.pm)}</text>` : '').join('')}
<polyline points="${poly(m => m.m, okM)}" fill="none" stroke="#c2410c" stroke-width="3" stroke-linejoin="round"/>
${mo.map((m, i) => okM(m) ? `<circle cx="${x(i).toFixed(1)}" cy="${y(m.m).toFixed(1)}" r="4.2" fill="#c2410c"><title>${ym(m.k)} 중간 월세 ${fmt(m.m)}만원 (${m.n}건)</title></circle><text x="${x(i).toFixed(1)}" y="${(y(m.m) + (okP(m) && m.m < m.pm ? 16 : -9)).toFixed(1)}" font-size="12" font-weight="700" fill="#c2410c" text-anchor="middle">${fmt(m.m)}</text>` : '').join('')}
${mo.map((m, i) => `<text x="${x(i).toFixed(1)}" y="${H - B + 18}" font-size="12.5" fill="#4a423c" text-anchor="middle">${i === 0 || m.k.slice(2) === '01' ? `<tspan font-size="10.5" fill="#8a817a">'${m.k.slice(0, 2)}.</tspan>` : ''}${+m.k.slice(2)}월</text><text x="${x(i).toFixed(1)}" y="${H - 14}" font-size="10" fill="#b5aaa1" text-anchor="middle">${m.n}건</text>`).join('')}
${pk ? [['hi', '최고', -24], ['lo', '최저', 30]].map(([w, t, dy]) => { const i = mo.indexOf(pk[w]); return `<text x="${x(i).toFixed(1)}" y="${(y(pk[w].m) + dy).toFixed(1)}" font-size="11" font-weight="700" fill="${w === 'hi' ? '#b91c1c' : '#1d4ed8'}" text-anchor="middle">${t}</text>`; }).join('') : ''}
</svg>`;
  // 월별 표: 올해 · 작년 같은 달 · 차이 (가로로 밀어 보기)
  const diffs = mo.map(m => okM(m) && okP(m) ? Math.round(m.m) - Math.round(m.pm) : null);
  const cell = v => `<td style="padding:5px 8px;text-align:center;white-space:nowrap">${v}</td>`;
  const table = `<div style="overflow-x:auto;margin-top:10px;-webkit-overflow-scrolling:touch"><table style="border-collapse:collapse;font-size:13px;min-width:100%">
<tr style="color:#8a817a"><th style="padding:5px 8px;text-align:left;white-space:nowrap;font-weight:600">월</th>${mo.map(m => cell(`${+m.k.slice(2)}월`)).join('')}</tr>
<tr style="border-top:1px solid #eee6df"><th style="padding:5px 8px;text-align:left;white-space:nowrap;color:#c2410c">올해</th>${mo.map(m => cell(okM(m) ? `<b>${fmt(m.m)}</b>` : '–')).join('')}</tr>
${pv.length ? `<tr style="border-top:1px solid #eee6df"><th style="padding:5px 8px;text-align:left;white-space:nowrap;color:#8a817a">작년</th>${mo.map(m => cell(okP(m) ? fmt(m.pm) : '–')).join('')}</tr>
<tr style="border-top:1px solid #eee6df"><th style="padding:5px 8px;text-align:left;white-space:nowrap">차이</th>${diffs.map(d => cell(d == null ? '–' : `<span style="color:${d > 0 ? '#b91c1c' : d < 0 ? '#1d4ed8' : '#4a423c'};font-weight:700">${d > 0 ? '▲' + d : d < 0 ? '▼' + -d : '0'}</span>`)).join('')}</tr>` : ''}
<tr style="border-top:1px solid #eee6df;color:#8a817a"><th style="padding:5px 8px;text-align:left;white-space:nowrap;font-weight:600">거래</th>${mo.map(m => cell(m.n + '건')).join('')}</tr>
</table></div>`;
  const dd = diffs.filter(d => d != null), avg = dd.length >= 3 ? dd.reduce((a, b) => a + b, 0) / dd.length : null;
  return svg + `
<div class="legend"><span><i style="background:#c2410c"></i>올해 월별 중간 월세(만원)</span>${pv.length > 1 ? '<span><i style="background:#a8a29e"></i>작년 같은 달</span>' : ''}<span><i style="background:#fde5cf"></i>거래 건수</span><span>최근 달은 신고가 덜 들어와 적게 보여요</span></div>
${avg != null ? `<p class="peak">작년 같은 달과 비교하면 평균 <b class="${avg > 0 ? 'hi' : 'lo'}">${avg > 0 ? '+' : ''}${avg.toFixed(1)}만원</b> ${avg > 0.4 ? '올랐어요' : avg < -0.4 ? '내렸어요' : '비슷해요'}. <small>(두 해 모두 거래 3건 이상인 ${dd.length}개 달 기준)</small></p>` : ''}
${pk ? `<p class="peak">가장 비싼 달은 <b class="hi">${monthName(pk.hi.k)} 중간 ${fmt(pk.hi.m)}만원</b>, 가장 싼 달은 <b class="lo">${monthName(pk.lo.k)} ${fmt(pk.lo.m)}만원</b>이에요. 차이 ${fmt(Math.round(pk.hi.m) - Math.round(pk.lo.m))}만원. <small>거래 10건 이상인 달만, 신고가 덜 들어온 이번 달은 빼고 비교했어요.</small></p>` : ''}
${table}`;
}
