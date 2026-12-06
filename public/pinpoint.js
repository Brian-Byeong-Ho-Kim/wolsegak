// 지도에서 한 곳을 찍으면: 그 위치 주소 + 가까운 실거래(지도에 그려진 건물 중) + 주변 생활 정보.
// 사용: WsgPin.attach({ map, geocoder, deals: () => dealShown, showDealPop, refresh, marker })
//       지도 클릭 때 WsgPin.at(lat, lng), 실거래 그리기가 끝날 때 WsgPin.done()
// 카카오 좌표·주소는 저장하지 않고 화면에 보이는 동안만 쓴다.
(function () {
  const css = document.createElement('style');
  css.textContent = [
    '.ppin{width:22px;height:22px;border-radius:50% 50% 50% 0;background:#ff6b3d;border:3px solid #fff;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.35)}',
    '.ppop{background:#fff;border:1.5px solid #1f1a17;border-radius:12px;padding:10px 12px;font:500 13px/1.5 "Pretendard Variable",Pretendard,sans-serif;color:#1f1a17;box-shadow:0 4px 16px rgba(0,0,0,.25);width:270px;max-height:340px;overflow-y:auto;transform:translateY(-40px)}',
    '.ppop .x{float:right;cursor:pointer;margin-left:10px;opacity:.7}',
    '.ppop .ad{display:block;font-weight:700;font-size:14px;margin-right:18px}',
    '.ppop .sub{font-size:12px;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ppop .cp{border:0;background:none;color:#c2410c;font:600 12px inherit;cursor:pointer;padding:0;margin-left:4px}',
    '.ppop .pdh{margin-top:8px;font-weight:700;font-size:12.5px}',
    '.ppop .pdl button{display:flex;gap:6px;width:100%;text-align:left;border:0;border-top:1px solid #f1e6de;background:none;padding:5px 0;font:inherit;font-size:12.5px;cursor:pointer;color:inherit;align-items:baseline}',
    '.ppop .pdl button:hover{background:#fff7f1}',
    '.ppop .pdl .m{flex:0 0 46px;color:#c2410c;font-weight:700}',
    '.ppop .pdl .n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ppop .pdl .p{flex:0 0 auto;font-weight:700}',
    '.ppop .pdl .e{opacity:.65;font-size:12px;padding:4px 0}',
    '.ppop.pin-top{border:0;box-shadow:none;padding:0;width:auto;max-height:none;overflow:visible;transform:none;background:none}',
    '.ppop.pin-top .sub{white-space:normal}'
  ].join('');
  document.head.appendChild(css);

  let ctx = null, ov = null, mk = null, pt = null, el = null, waitT = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hav = (a, b, c, d) => { const R = 6371e3, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const fmtM = m => m < 1000 ? Math.round(m / 10) * 10 + 'm' : (m / 1000).toFixed(1) + 'km';
  const won = v => v >= 10000 ? (Math.floor(v / 10000) + '억' + (v % 10000 ? ' ' + (v % 10000).toLocaleString() : '')) : v.toLocaleString() + '만';
  const price = r => r[4] <= 0 ? '전세 ' + won(r[3]) : r[3].toLocaleString() + '/' + r[4];

  function close() {
    clearTimeout(waitT);
    if (ov) ov.setMap(null); if (mk) mk.setMap(null);
    if (window.WsgSafe) WsgSafe.clear();
    if (window.WsgNearby && WsgNearby.clear) WsgNearby.clear();
    ov = mk = el = pt = null;
  }
  function isOpen() { return !!(ov || mk && el); }

  function fill(final) {
    if (!el || !pt || !ctx) return;
    const host = el.__deals || el;
    const box = host.querySelector('.pdl'); if (!box) return;
    const list = [];
    for (const v of (ctx.deals() || new Map()).values()) {
      if (!v.g || !v.pos) continue;
      const d = hav(pt.lat, pt.lng, v.pos.lat, v.pos.lng);
      if (d <= 800) list.push({ v, d });
    }
    list.sort((a, b) => a.d - b.d);
    const top = list.slice(0, 8);
    host.querySelector('.pdh').textContent = top.length ? `가까운 실거래 ${list.length > 8 ? '8곳 (800m 안 ' + list.length + '곳)' : top.length + '곳'}` : '가까운 실거래';
    if (!top.length) {
      box.innerHTML = `<div class="e">${final ? '800m 안에 지도에 표시된 최근 실거래가 없어요. 실거래 표시를 켜고 조금 확대해 보세요.' : '주변 실거래 찾는 중…'}</div>`;
      return;
    }
    box.innerHTML = '';
    for (const { v, d } of top) {
      const g = v.g, d0 = g.deals[0];
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = `<span class="m">${fmtM(d)}</span><span class="n">${esc(g.nm || (g.dong + ' ' + g.jb))}</span><span class="p">${price(d0)}${g.deals.length > 1 ? ' <small style="font-weight:500;opacity:.6">외 ' + (g.deals.length - 1) + '</small>' : ''}</span>`;
      b.onclick = ev => { ev.stopPropagation(); const p = new kakao.maps.LatLng(v.pos.lat, v.pos.lng); close(); ctx.showDealPop(g, p); };
      box.appendChild(b);
    }
  }

  function geocode(lat, lng, cb) {
    ctx.geocoder.coord2Address(lng, lat, (res, st) => {
      const a = st === kakao.maps.services.Status.OK && res[0];
      const road = a && a.road_address && a.road_address.address_name, jibun = a && a.address && a.address.address_name;
      const bld = a && a.road_address && a.road_address.building_name;
      cb({ main: road || jibun, road, jibun, bld });
    });
  }
  function addrLine(host, a) {
    const sub = [a.bld ? a.main : '', a.road && a.jibun ? '지번 ' + a.jibun.split(' ').slice(-2).join(' ') : ''].filter(Boolean).join(' · ');
    host.innerHTML = esc(sub || (a.main ? '' : '도로·산 등 주소가 없는 곳일 수 있어요'));
    if (a.main) {
      const cp = document.createElement('button'); cp.className = 'cp'; cp.type = 'button'; cp.textContent = '주소 복사';
      cp.onclick = ev => { ev.stopPropagation(); try { navigator.clipboard.writeText(a.main); cp.textContent = '복사됨 ✓'; } catch (e) {} };
      host.appendChild(cp);
    }
  }

  function at(lat, lng) {
    if (!ctx) return;
    close();
    pt = { lat, lng };
    const map = ctx.map, pos = new kakao.maps.LatLng(lat, lng);
    const safe = window.WsgCctv && WsgCctv.isOn && WsgCctv.isOn() && window.WsgSafe;
    const usePanel = window.WsgNearby && WsgNearby.hasPanel && WsgNearby.hasPanel();
    window.wsgEvent && window.wsgEvent(safe ? 'safe_route' : 'map_pin');

    if (usePanel) {
      // 지도 위에는 핀만, 글은 모두 옆 패널에
      const pin = document.createElement('div'); pin.className = 'ppin'; pin.__pin = true;
      mk = new kakao.maps.CustomOverlay({ position: pos, content: pin, xAnchor: .5, yAnchor: 1.15, zIndex: 56, map });
      el = pin; const mine = pin;
      const top = document.createElement('div'); top.className = 'ppop pin-top'; top.innerHTML = '<div class="sub">주소 찾는 중…</div>';
      const title = safe ? '안심 동선 · 이 위치에서 출발' : '이 위치';
      if (safe) {
        const box = WsgNearby.showPanel(pin, title, close);
        box.appendChild(top);
        const list = document.createElement('div'); list.className = 'sfl'; box.appendChild(list);
        WsgSafe.plan(map, lat, lng, list);
      } else {
        const bottom = document.createElement('div'); bottom.className = 'ppop pin-top';
        bottom.innerHTML = '<div class="pdh">가까운 실거래</div><div class="pdl"><div class="e">주변 실거래 찾는 중…</div></div>';
        el = pin; el.__deals = bottom;
        WsgNearby.attach(pin, lat, lng, { title, top, bottom, onClose: close });
        if (map.getLevel() > 4) map.setLevel(4, { anchor: pos });
        map.panTo(pos);
        ctx.refresh && ctx.refresh();
        clearTimeout(waitT); waitT = setTimeout(() => done(), 9000);
      }
      geocode(lat, lng, a => {
        if (mine !== el) return;
        if (a.main) WsgNearby.setTitle(safe ? '안심 동선 · ' + (a.bld || a.main) : (a.bld || a.main));
        addrLine(top.querySelector('.sub'), a);
      });
      return;
    }

    // 패널을 쓸 수 없는 지도: 예전처럼 말풍선
    if (ctx.marker !== false) mk = new kakao.maps.CustomOverlay({ position: pos, content: '<div class="ppin"></div>', xAnchor: .5, yAnchor: 1.15, zIndex: 55, map });
    el = document.createElement('div'); el.className = 'ppop';
    el.innerHTML = '<span class="x" aria-label="닫기">✕</span><b class="ad">주소 찾는 중…</b><div class="sub"></div><div class="nlinks" style="display:none"></div><div class="pdh">가까운 실거래</div><div class="pdl"><div class="e">주변 실거래 찾는 중…</div></div>';
    el.querySelector('.x').onclick = ev => { ev.stopPropagation(); close(); };
    ov = new kakao.maps.CustomOverlay({ position: pos, content: el, yAnchor: 1, clickable: true, zIndex: 70, map });
    const mine = el;
    geocode(lat, lng, a => {
      if (mine !== el) return;
      el.querySelector('.ad').textContent = a.main ? (a.bld || a.main) : '주소를 찾지 못했어요';
      addrLine(el.querySelector('.sub'), a);
    });
    if (safe) {
      el.querySelector('.pdh').textContent = '안심 동선 (이 위치에서 출발)';
      const box = el.querySelector('.pdl'); box.className = 'sfl';
      WsgSafe.plan(map, lat, lng, box);
      return;
    }
    if (window.WsgNearby && WsgNearby.attach) WsgNearby.attach(el, lat, lng);
    if (map.getLevel() > 4) map.setLevel(4, { anchor: pos });
    map.panTo(pos);
    ctx.refresh && ctx.refresh();
    clearTimeout(waitT); waitT = setTimeout(() => done(), 9000);
  }
  function done() { if (pt && el && (el.__deals || el).querySelector('.pdl')) fill(true); }

  window.WsgPin = { attach(o) { ctx = o; }, at, done, close, isOpen, cur: () => (pt ? { lat: pt.lat, lng: pt.lng } : null) };
})();
