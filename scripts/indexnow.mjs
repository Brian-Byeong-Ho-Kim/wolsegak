// IndexNow: 바뀐 페이지 주소를 Bing·네이버 등 IndexNow 참여 검색엔진에 바로 알린다.
// (ChatGPT 검색은 Bing 색인을 많이 쓰므로 Bing에 빨리 들어가는 것이 중요)
//
//   node scripts/indexnow.mjs            → INDEXNOW_BASE(없으면 HEAD~1)부터 HEAD까지 바뀐 public/ 파일의 주소만
//   node scripts/indexnow.mjs --all      → sitemap.xml의 모든 주소
//
// 키 파일 public/<KEY>.txt 를 사이트 루트에 둔다. 이번 변경에 키 파일이 새로 들어오면 전체 주소를 보낸다.
// 실패해도 배포를 막지 않도록 항상 0으로 끝난다.
import { readFile, readdir } from 'node:fs/promises';
import { execSync } from 'node:child_process';

const SITE = 'https://www.wolsegak.com';
const HOST = 'www.wolsegak.com';
const pub = new URL('../public/', import.meta.url);

const keyFile = (await readdir(pub)).find(f => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) { console.log('IndexNow 키 파일이 없어 건너뜀'); process.exit(0); }
const key = (await readFile(new URL(keyFile, pub), 'utf8')).trim();

const sitemap = await readFile(new URL('sitemap.xml', pub), 'utf8');
const inSitemap = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));

let urls;
const base = process.env.INDEXNOW_BASE || 'HEAD~1';
let changed = [];
try { changed = execSync(`git diff --name-only ${base} HEAD -- public`, { encoding: 'utf8' }).split('\n').filter(Boolean); } catch {}
if (process.argv.includes('--all') || changed.includes(`public/${keyFile}`)) {
  urls = [...inSitemap];
} else {
  const set = new Set();
  for (const f of changed) {
    const p = f.replace(/^public\//, '');
    if (p.endsWith('index.html')) {
      const dir = p.slice(0, -'index.html'.length);
      const u = SITE + '/' + dir.split('/').map(encodeURIComponent).join('/');
      if (inSitemap.has(u)) set.add(u);
    } else if (p === 'llms.txt') set.add(`${SITE}/llms.txt`);
  }
  urls = [...set];
}
if (!urls.length) { console.log('알릴 주소 없음'); process.exit(0); }

let sent = 0;
for (let i = 0; i < urls.length; i += 10000) {
  const urlList = urls.slice(i, i + 10000);
  try {
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key, keyLocation: `${SITE}/${keyFile}`, urlList }),
    });
    console.log(`IndexNow ${urlList.length}개 → HTTP ${r.status}`);
    if (r.ok) sent += urlList.length;
  } catch (e) { console.log('IndexNow 실패:', e.message); }
}
console.log(`IndexNow 전송 ${sent}/${urls.length}`);
