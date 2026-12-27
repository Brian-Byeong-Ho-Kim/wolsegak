// 시세 탭(/prices/) — 앱 「시세 둘러보기」와 같은 화면: 학교별·동네별·역 주변, 검색, 지역 고르기.
// 실행: node scripts/prices.mjs (pages.mjs 끝에서도 부른다). 데이터는 public/data/index.json·univ_m.json·stations.json.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const P = f => new URL(f, root);
const J = f => JSON.parse(readFileSync(P(f), 'utf8'));
const idx = J('public/data/index.json'), um = J('public/data/univ_m.json'), st = J('public/data/stations.json');
const dirs = d => existsSync(P(d)) ? new Set(readdirSync(P(d), { withFileTypes: true }).filter(x => x.isDirectory()).map(x => x.name)) : new Set();
const uDir = dirs('public/u/'), dDir = dirs('public/dong/'), sDir = dirs('public/station/');
const SIDO = { '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천', '광주광역시': '광주', '대전광역시': '대전', '울산광역시': '울산', '세종특별자치시': '세종', '경기도': '경기' };
const short = n => { const p = n.split(' '); return (SIDO[p[0]] || p[0].replace(/(특별자치도|특별자치시|도)$/, '')) + ' ' + p.slice(1).join(' '); };

// 학교: [표시 이름, 지역, 중간 월세, 상세 페이지 여부, 검색용 주소]
const U = idx.univ.map(u => {
  const m = um[u.name + '|' + u.campus] || 0;
  const label = u.name + (u.campus && u.campus !== '본교' && !u.name.includes(u.campus.replace(/캠퍼스$/, '')) ? ' ' + u.campus : '');
  return [label, u.name, u.sgg, short(u.addr.split(' ').slice(0, 2).join(' ')), m, uDir.has(u.name) ? 1 : 0, u.addr];
}).filter(x => x[4] > 0);
// 시군구: [코드, 이름, 거래 수, 원룸 중간 월세, [동, 상세 페이지 여부]]
const G = idx.sgg.map(s => {
  const sn = short(s.name).replace(' ', '-').replace(/ /g, '-');
  return [s.code, s.name, s.n, s.m1 || 0, (s.d || []).map(d => [d, dDir.has(sn + '-' + d) ? 1 : 0])];
});
// 역: [이름, 지역, 노선, 시군구, 상세 페이지 여부]
const S = st.list.map(s => [s.n, s.region, (s.lines || []).join(', '), s.sgg, sDir.has(s.slug || s.n) ? (s.slug || s.n) : '']);

const logo = '<a class="logo" href="/" aria-label="홈으로"><svg width="24" height="24" viewBox="0 0 64 64"><path d="M10 32 32 13l22 19v19a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="#fff"/><path d="m22 37 7 7 13-14" stroke="#ff6b3d" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></a>';
const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>시세 둘러보기 — 학교별·동네별·역 주변 원룸 월세 | 월세각</title>
<meta name="description" content="전국 대학가·동네·역 주변 원룸 중간 월세를 한 번에. 국토교통부 전월세 실거래가 최근 12개월(${idx.from.slice(0, 4)}.${idx.from.slice(4)}~${idx.to.slice(0, 4)}.${idx.to.slice(4)}) 기준.">
<link rel="canonical" href="https://www.wolsegak.com/prices/">
<meta property="og:title" content="시세 둘러보기 | 월세각"><meta property="og:url" content="https://www.wolsegak.com/prices/"><meta property="og:image" content="https://www.wolsegak.com/og/default.png">
<meta name="theme-color" content="#fff8f3">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/ds.css?v=2">
<style>
body{background:#fff8f3}
.wrap{max-width:640px;margin:0 auto;padding:0 0 24px}
.top{display:flex;align-items:center;gap:10px;padding:16px 20px 4px}
.top h1{margin:0;font-size:26px;font-weight:900;letter-spacing:-.5px;color:#1f1a17}
.top p{margin:2px 0 0;font-size:13.5px;color:#5a514b}
.top .logo{flex:none}
.kinds{display:flex;gap:8px;padding:12px 20px 0}
.kinds button{flex:1;height:68px;border:0;border-radius:16px;background:#fff;color:#1f1a17;font:700 15px/1.2 "Pretendard Variable",sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-shadow:0 1px 0 #efe3da;cursor:pointer}
.kinds button span{font-size:22px}
.kinds button[aria-selected=true]{background:#1f1a17;color:#fff}
.srch{padding:12px 20px 0}
.srch input{width:100%;box-sizing:border-box;height:50px;border:1.5px solid #efe3da;border-radius:14px;background:#fff;padding:0 16px;font:500 16px "Pretendard Variable",sans-serif;color:#1f1a17}
.srch input:focus{outline:none;border-color:#ff6b3d}
.regs{display:flex;gap:6px;overflow-x:auto;padding:10px 20px;scrollbar-width:none}.regs::-webkit-scrollbar{display:none}
.regs button{flex:none;border:1.5px solid #efe3da;background:#fff;color:#3a332e;border-radius:999px;padding:7px 14px;font:700 14px "Pretendard Variable",sans-serif;cursor:pointer}
.regs button[aria-pressed=true]{background:#1f1a17;border-color:#1f1a17;color:#fff}
.list{margin:0 20px;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #efe3da}
.row{display:flex;align-items:center;gap:10px;padding:14px 16px;border-top:1px solid #f4ece6;text-decoration:none;color:inherit}
.row:first-child{border-top:0}
.row:active{background:#fff6f0}
.rk{width:26px;flex:none;font-weight:900;font-size:15px;color:#5a514b}.rk.t{color:#c2410c}
.rn{flex:1;min-width:0}.rn b{display:block;font-size:15px;color:#1f1a17;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rn small{display:block;font-size:12.5px;color:#5a514b}
.rbar{height:5px;border-radius:9px;background:#fff1e8;margin-top:6px;overflow:hidden}.rbar i{display:block;height:100%;background:#ff6b3d;border-radius:9px}
.rv{flex:none;text-align:right}.rv b{display:block;font-size:18px;font-weight:900;color:#1f1a17}.rv small{font-size:12px;color:#5a514b}
.go{flex:none;font-size:13px;font-weight:700;color:#c2410c}
.dg{padding:14px 16px;border-top:1px solid #f4ece6}.dg:first-child{border-top:0}
.dg a.h{display:flex;justify-content:space-between;align-items:center;text-decoration:none;color:inherit}
.dg .h b{font-size:15px;color:#1f1a17}.dg .h small{display:block;font-size:12.5px;color:#5a514b}
.pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.pills a{font-size:13px;font-weight:700;text-decoration:none;color:#1f1a17;background:#fff1e8;border-radius:999px;padding:6px 11px}
.pills a.m{background:#f6f1ec;color:#5a514b}
.empty{padding:28px 16px;text-align:center;color:#5a514b;font-size:14px}
.more{display:block;width:100%;border:0;background:#fff;padding:14px;font:700 14px "Pretendard Variable",sans-serif;color:#c2410c;border-top:1px solid #f4ece6;cursor:pointer}
.src{margin:14px 20px 0;font-size:12px;color:#5a514b}
.src a{color:#5a514b}
</style>
<script src="/visit.js" defer></script>
</head>
<body>
<div class="wrap">
<div class="top">${logo}<div><h1>시세 둘러보기</h1><p>원룸 실거래 중간 월세 · 최근 12개월</p></div></div>
<div class="kinds" role="tablist" aria-label="시세 종류">
  <button type="button" role="tab" data-k="u" aria-selected="true"><span>🎓</span>학교별</button>
  <button type="button" role="tab" data-k="d" aria-selected="false"><span>🏘</span>동네별</button>
  <button type="button" role="tab" data-k="s" aria-selected="false"><span>🚇</span>역 주변</button>
</div>
<div class="srch"><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="학교 이름이나 동 검색" aria-label="검색"></div>
<div class="regs" id="regs" role="group" aria-label="지역"></div>
<div class="list" id="list" aria-live="polite"></div>
<p class="src">국토교통부 전월세 실거래가 · 신규 월세 계약 기준 · ${idx.updated} 업데이트 · <a href="/map/">🗺 지도에서 보기</a></p>
</div>
<script>
var U=${JSON.stringify(U)},G=${JSON.stringify(G)},S=${JSON.stringify(S)};
var REG=[['서울','11'],['경기','41'],['인천','28'],['부산','26'],['대구','27'],['대전','30'],['광주','29'],['전체','']];
var st={k:'u',r:'11',q:'',n:60};
try{var sv=JSON.parse(sessionStorage.getItem('wsg-prices')||'null');if(sv)st=Object.assign(st,sv,{n:60});}catch(e){}
var h=new URLSearchParams(location.search);if(h.get('k'))st.k=h.get('k');
var $=function(s){return document.querySelector(s)};
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var e=encodeURIComponent;
var slug=function(n){var p=n.split(' ');var m={'서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종','경기도':'경기'};return (m[p[0]]||p[0])+'-'+p.slice(1).join('-')};
function regs(){$('#regs').innerHTML=REG.map(function(r){return '<button type="button" data-r="'+r[1]+'" aria-pressed="'+(st.r===r[1])+'">'+r[0]+'</button>'}).join('');$('#regs').hidden=false}
function dongRows(q){
  var out=[];G.forEach(function(g){if(st.r&&g[0].indexOf(st.r)!==0)return;var hit=g[4].filter(function(d){return d[0].indexOf(q)>=0});if(hit.length)out.push([g,hit])});return out;
}
function dLink(g,d){return d[1]?'/dong/'+e(slug(g[1])+'-'+d[0])+'/':'/map/?go='+e(g[1]+' '+d[0])+'&budget=1'}
function render(){
  try{sessionStorage.setItem('wsg-prices',JSON.stringify({k:st.k,r:st.r,q:st.q}))}catch(x){}
  document.querySelectorAll('.kinds button').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.k===st.k))});
  $('#q').placeholder=st.k==='u'?'학교 이름이나 동 검색':st.k==='d'?'동 이름 검색 (예: 신림동, 봉천)':'역 이름 검색 (예: 신촌)';
  if($('#q').value!==st.q)$('#q').value=st.q;
  regs();
  var q=st.q.trim(),L=$('#list'),html='',cnt=0;
  if(st.k==='u'){
    var list=U.filter(function(u){return (!st.r||u[2].indexOf(st.r)===0)&&(!q||u[0].indexOf(q)>=0||u[6].indexOf(q)>=0)}).sort(function(a,b){return b[4]-a[4]});
    if(!list.length&&q){var dr=dongRows(q);if(dr.length)return dongView(dr)}
    var top=list.length?list[0][4]:1;cnt=list.length;
    html=list.slice(0,st.n).map(function(u,i){var href=u[5]?'/u/'+e(u[1])+'/':'/map/?kw='+e(u[1])+'&budget=1';return '<a class="row" href="'+href+'"><span class="rk'+(i<3?' t':'')+'">'+(i+1)+'</span><span class="rn"><b>'+esc(u[0])+'</b><small>'+esc(u[3])+'</small><span class="rbar"><i style="width:'+Math.round(u[4]/top*100)+'%"></i></span></span><span class="rv"><b>'+u[4]+'만</b><small>중간 월세</small></span></a>'}).join('');
  }else if(st.k==='d'){
    if(q){var dr2=dongRows(q);if(dr2.length)return dongView(dr2)}
    var gl=G.filter(function(g){return (!st.r||g[0].indexOf(st.r)===0)&&(!q||g[1].indexOf(q)>=0)}).sort(function(a,b){return b[2]-a[2]});cnt=gl.length;
    html=gl.slice(0,st.n).map(function(g){var pd=g[4].filter(function(d){return d[1]}).slice(0,8);return '<div class="dg"><a class="h" href="/map/?go='+e(g[1])+'&budget=1"><span><b>'+esc(g[1])+'</b><small>최근 12개월 실거래 '+g[2].toLocaleString()+'건'+(g[3]?' · 원룸 중간 '+g[3]+'만':'')+'</small></span><span class="go">🗺 지도</span></a>'+(pd.length?'<div class="pills">'+pd.map(function(d){return '<a href="'+dLink(g,d)+'">'+esc(d[0])+'</a>'}).join('')+'</div>':'')+'</div>'}).join('');
  }else{
    var sl=S.filter(function(s){return (!st.r||s[3].indexOf(st.r)===0)&&(!q||s[0].indexOf(q)>=0)});cnt=sl.length;
    html=sl.slice(0,st.n).map(function(s){var href=s[4]?'/station/'+e(s[4])+'/':'/map/?kw='+e(s[0])+'&budget=1';return '<a class="row" href="'+href+'"><span class="rn"><b>'+esc(s[0])+'</b><small>'+esc(s[1])+' · '+esc(s[2])+'</small></span><span class="go">시세 보기</span></a>'}).join('');
  }
  L.innerHTML=(html||'<p class="empty">「'+esc(q)+'」 검색 결과가 없어요. 지역을 「전체」로 바꿔 보세요.</p>')+(cnt>st.n?'<button type="button" class="more" id="more">더 보기 ('+(cnt-st.n).toLocaleString()+'곳)</button>':'');
  var m=$('#more');if(m)m.onclick=function(){st.n+=80;render()};
}
function dongView(rows){
  $('#list').innerHTML=rows.slice(0,40).map(function(x){var g=x[0];return '<div class="dg"><a class="h" href="/map/?go='+e(g[1])+'&budget=1"><span><b>'+esc(g[1])+'</b><small>원룸 중간 '+(g[3]||'-')+'만</small></span><span class="go">🗺 지도</span></a><div class="pills">'+x[1].slice(0,8).map(function(d){return '<a class="'+(d[1]?'':'m')+'" href="'+dLink(g,d)+'">'+(d[1]?'':'🗺 ')+esc(d[0])+'</a>'}).join('')+'</div></div>'}).join('');
}
document.querySelector('.kinds').onclick=function(ev){var b=ev.target.closest('button');if(!b)return;st.k=b.dataset.k;st.q='';st.n=60;render()};
$('#regs').onclick=function(ev){var b=ev.target.closest('button');if(!b)return;st.r=b.dataset.r;st.n=60;render()};
var tm;$('#q').oninput=function(){clearTimeout(tm);var v=this.value;tm=setTimeout(function(){st.q=v;st.n=60;render()},120)};
render();
</script>
</body>
</html>
`;
mkdirSync(P('public/prices/'), { recursive: true });
writeFileSync(P('public/prices/index.html'), html);
console.log('시세 탭: 학교 ' + U.length + ' · 시군구 ' + G.length + ' · 역 ' + S.length + ' · ' + Math.round(html.length / 1024) + 'KB');
