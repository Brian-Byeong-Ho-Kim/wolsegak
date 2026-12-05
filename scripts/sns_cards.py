# SNS 데이터·정보 카드(public/promo/sns/*.jpg, 1080x1350)를 만든다.
# 숫자는 public/data(국토교통부 전월세 실거래) 에서 pages.mjs 와 같은 기준으로 계산한다.
# 원룸형 월세 = 아파트 제외, 전용 23㎡ 이하, 보증금 2천만원 이하, 갱신 계약 제외의 중간값(시군구 단위).
# 사용: python3 scripts/sns_cards.py
import json, glob, os, statistics as st, collections
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.join(os.path.dirname(__file__), '..')
P = os.path.join(ROOT, 'public', 'data') + '/'
OUT = os.path.join(ROOT, 'public', 'promo', 'sns'); os.makedirs(OUT, exist_ok=True)
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-{}.ttc'
_fc = {}
def font(w, size):
    k = (w, size)
    if k in _fc: return _fc[k]
    for i in range(6):
        f = ImageFont.truetype(FONT.format(w), size, index=i)
        if 'KR' in f.getname()[0]: _fc[k] = f; return f
    _fc[k] = ImageFont.truetype(FONT.format(w), size); return _fc[k]
BRAND, BRINK, INK, BG, SUB, SOFT, LINE = (255,107,61), (184,60,12), (31,26,23), (255,248,243), (94,85,80), (255,238,227), (239,221,209)
W, H = 1080, 1350

# ---------- 데이터 ----------
def med(a): return st.median(a) if a else None
def q(a, p):
    if not a: return None
    s = sorted(a); i = (len(s)-1)*p; lo = int(i); hi = min(lo+1, len(s)-1); return s[lo]+(s[hi]-s[lo])*(i-lo)
def Wf(rows): return [r for r in rows if r[8] != 2 and r[0] != 3 and r[2] <= 23 and r[4] > 0 and r[3] <= 2000]
idx = json.load(open(P+'index.json'))
PERIOD = f"{idx['from'][2:4]}.{idx['from'][4:]}~{idx['to'][2:4]}.{idx['to'][4:]}"   # 25.12~26.11
S, SEOUL, NAT, SEOUL_ALL = {}, [], [], []
for f in glob.glob(P+'sgg/*.json'):
    d = json.load(open(f)); c = d['code']; w = Wf(d['rows'])
    NAT += w
    if c.startswith('11'): SEOUL += w; SEOUL_ALL += [r for r in d['rows'] if r[8] != 2]
    s = {'name': d['name'], 'n': len(w), 'm': med([r[4] for r in w]), 'p25': q([r[4] for r in w], .25), 'p75': q([r[4] for r in w], .75), 'dep': med([r[3] for r in w])}
    try:
        pv = Wf(json.load(open(P+f'prev/{c}.json'))['rows'])
        win = ['2608','2609','2610']; lw = ['2508','2509','2510']
        a = [r[4] for r in w if str(r[7]).zfill(6)[:4] in win]; b = [r[4] for r in pv if str(r[7]).zfill(6)[:4] in lw]
        if len(a) >= 10 and len(b) >= 10: s['yoy'] = (med(b), med(a), len(b), len(a))
    except Exception: pass
    dm = collections.defaultdict(list)
    for r in w: dm[d['dongs'][r[1]]].append(r[4])
    s['dongs'] = {k: (len(a), med(a)) for k, a in dm.items() if len(a) >= 10}
    S[c] = s
UNIV_SGG = {u['sgg'] for u in idx['univ']}
def won(v):
    v = round(v, 1); return (f'{int(v):,}' if v == int(v) else f'{v}') + '만원'
def nm(v):
    v = round(v, 1); return f'{int(v)}' if v == int(v) else f'{v}'

# ---------- 그리기 ----------
def base(eyebrow='월세각 데이터'):
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 20], fill=BRAND)
    d.rounded_rectangle([70, 70, 150, 150], radius=18, fill=BRAND)
    k = 80/64; x, y = 70, 70
    d.polygon([(x+10*k,y+32*k),(x+32*k,y+13*k),(x+54*k,y+32*k),(x+54*k,y+51*k),(x+10*k,y+51*k)], fill='white')
    d.line([(x+22*k,y+37*k),(x+29*k,y+44*k),(x+42*k,y+30*k)], fill=BRAND, width=int(6*k), joint='curve')
    d.text((172, 72), '월세각', font=font('Black', 48), fill=INK)
    d.text((174, 130), 'wolsegak.com', font=font('Medium', 26), fill=SUB)
    tw = d.textlength(eyebrow, font=font('Bold', 28))
    d.rounded_rectangle([W-70-tw-44, 86, W-70, 136], radius=25, fill=INK)
    d.text((W-70-tw-22, 92), eyebrow, font=font('Bold', 28), fill=(255,248,243))
    return im, d
def fit(d, text, w, size, weight='Black', minsize=36):
    f = font(weight, size)
    while d.textlength(text, font=f) > w and f.size > minsize: f = font(weight, f.size-2)
    return f
def title(d, lines, y=210, size=78):
    for ln in lines:
        d.text((70, y), ln, font=fit(d, ln, W-140, size), fill=INK); y += int(size*1.28)
    return y
def sub(d, text, y, size=32, color=SUB):
    for ln in text.split('\n'):
        d.text((70, y), ln, font=fit(d, ln, W-140, size, 'Medium', 24), fill=color); y += int(size*1.5)
    return y
def foot(d, text=None):
    text = text or f'국토교통부 전월세 실거래({PERIOD} 계약) · 참고용'
    d.rounded_rectangle([70, 1236, W-70, 1292], radius=14, fill=SOFT)
    d.text((96, 1245), text, font=fit(d, text, W-190, 26, 'Medium', 20), fill=BRINK)
def save(im, name):
    im.save(os.path.join(OUT, name), quality=90, optimize=True); print('saved', name)

def hbars(d, rows, y0, vmax, rowh=132, note=None):
    """rows: (label, sublabel, value, highlight)"""
    bx0, bx1 = 70, W-70
    for i, (lab, sl, v, hl) in enumerate(rows):
        y = y0 + i*rowh
        d.text((bx0, y), lab, font=fit(d, lab, 640, 38, 'Bold', 26), fill=INK)
        d.text((bx0, y+50), sl, font=font('Medium', 25), fill=SUB)
        vt = won(v); f = font('Black', 46); tw = d.textlength(vt, font=f)
        d.text((bx1-tw, y+2), vt, font=f, fill=BRINK if hl else INK)
        by = y+90; d.rounded_rectangle([bx0, by, bx1, by+18], radius=9, fill=LINE)
        d.rounded_rectangle([bx0, by, bx0+max(24, (bx1-bx0)*v/vmax), by+18], radius=9, fill=BRAND if hl else (255,160,128))
    return y0 + len(rows)*rowh

def vbars(d, items, y0, y1, fmt=won, hl=None, labsize=28):
    n = len(items); gap = 18; x0, x1 = 70, W-70; bw = (x1-x0-gap*(n-1))/n
    vmax = max(v for _, v in items)
    for i, (lab, v) in enumerate(items):
        x = x0 + i*(bw+gap); h = (y1-y0-110)*v/vmax; top = y1-60-h
        c = BRAND if (hl is None or i in hl) else (255,180,150)
        d.rounded_rectangle([x, top, x+bw, y1-60], radius=12, fill=c)
        t = fmt(v); f = fit(d, t, bw+10, 34, 'Black', 18); tw = d.textlength(t, font=f)
        d.text((x+(bw-tw)/2, top-46), t, font=f, fill=INK)
        f2 = fit(d, lab, bw+16, labsize, 'Bold', 16); tw = d.textlength(lab, font=f2)
        d.text((x+(bw-tw)/2, y1-46), lab, font=f2, fill=SUB)

# ---------- 1. 지역별 대학가 카드 ----------
REG = {
 'r1-seoul-nw': ('서울 서북·도심 대학가', [('11440','서강대·홍익대','서울 마포구'),('11140','동국대','서울 중구'),('11170','숙명여대','서울 용산구'),('11110','성균관대·상명대','서울 종로구'),('11410','연세대·이화여대·명지대','서울 서대문구')]),
 'r2-seoul-ne': ('서울 동북 대학가', [('11230','경희대·한국외대·서울시립대','서울 동대문구'),('11215','건국대·세종대','서울 광진구'),('11200','한양대','서울 성동구'),('11290','고려대·국민대·성신여대','서울 성북구'),('11350','광운대·서울과기대·서울여대','서울 노원구')]),
 'r3-seoul-sw': ('서울 서남·남부 대학가', [('11650','서울교대','서울 서초구'),('11710','한국체대','서울 송파구'),('11500','강서대','서울 강서구'),('11590','중앙대·숭실대','서울 동작구'),('11530','성공회대','서울 구로구'),('11620','서울대','서울 관악구')]),
 'r4-gyeonggi': ('경기 남부 대학가', [('41465','단국대','경기 용인시 수지구'),('41461','명지대·한국외대(용인)','경기 용인시 처인구'),('41117','아주대·경기대','경기 수원시 영통구'),('41131','가천대','경기 성남시 수정구'),('41593','수원대','경기 화성시 효행구'),('41271','한양대 ERICA','경기 안산시 상록구')]),
 'r5-incheon': ('인천·강원·제주 대학가', [('28185','인천대','인천 연수구'),('28177','인하대','인천 미추홀구'),('51150','강릉원주대','강원 강릉시'),('50110','제주대','제주 제주시'),('51130','연세대 미래캠퍼스','강원 원주시'),('51110','강원대·한림대','강원 춘천시')]),
 'r6-busan': ('부산·울산·경남 대학가', [('26230','동의대','부산 부산진구'),('31140','울산대','울산 남구'),('26290','부경대·경성대','부산 남구'),('26380','동아대','부산 사하구'),('48170','경상국립대','경남 진주시'),('26410','부산대·부산외대','부산 금정구')]),
 'r7-daegu': ('대구·경북 대학가', [('47170','국립경국대','경북 안동시'),('27200','대구교대','대구 남구'),('27290','계명대','대구 달서구'),('47290','영남대·대구대','경북 경산시'),('27230','경북대','대구 북구')]),
 'r8-daejeon': ('대전·충청·세종 대학가', [('44131','단국대·백석대(천안)','충남 천안시 동남구'),('30170','배재대·목원대','대전 서구'),('36110','고려대·홍익대(세종)','세종시'),('30200','충남대·KAIST','대전 유성구'),('30110','우송대·대전대','대전 동구'),('43112','충북대','충북 청주시 서원구')]),
 'r9-gwangju': ('광주·전라 대학가', [('12330','호남대','광주 광산구'),('12150','국립순천대','전남 순천시'),('12210','조선대','광주 동구'),('12300','전남대','광주 북구'),('52113','전북대','전북 전주시 덕진구'),('52111','전주대','전북 전주시 완산구')]),
}
REG_SUM = []
for i, (key, (ttl, lst)) in enumerate(REG.items(), 1):
    im, d = base()
    rows = sorted([(sch, f'{area} · 거래 {S[c]["n"]:,}건', S[c]['m'], False) for c, sch, area in lst], key=lambda r: -r[2])
    rows[0] = rows[0][:3] + (True,)
    y = title(d, [ttl, '원룸 월세 중간값'], 210, 74)
    sub(d, '학교가 있는 시·군·구 기준, 보증금 2천만원 이하 · 23㎡ 이하', y+4, 28)
    hbars(d, rows, y+90, max(r[2] for r in rows)*1.08, rowh=118 if len(rows) == 6 else 146)
    foot(d); save(im, f'{key}.jpg')
    REG_SUM.append((ttl.replace(' 대학가', ''), min(r[2] for r in rows), max(r[2] for r in rows)))

# ---------- 2. 학교 대결 카드 ----------
VS = {
 'v1-korea-yonsei': (('고려대','11290','서울 성북구'), ('연세대','11410','서울 서대문구')),
 'v2-skku-hanyang': (('성균관대','11110','서울 종로구'), ('한양대','11200','서울 성동구')),
 'v3-snu-kaist': (('서울대','11620','서울 관악구'), ('KAIST','30200','대전 유성구')),
 'v4-pnu-knu': (('부산대','26410','부산 금정구'), ('경북대','27230','대구 북구')),
 'v5-cau-hongik': (('중앙대','11590','서울 동작구'), ('홍익대','11440','서울 마포구')),
 'v6-ewha-sookmyung': (('이화여대','11410','서울 서대문구'), ('숙명여대','11170','서울 용산구')),
 'v7-jnu-jbnu': (('전남대','12300','광주 북구'), ('전북대','52113','전북 전주시 덕진구')),
}
for key, (a, b) in VS.items():
    im, d = base('학교 대결')
    y = title(d, [f'{a[0]} 앞 vs {b[0]} 앞', '원룸 월세, 어디가 더 비쌀까?'], 210, 72)
    sub(d, '학교가 있는 시·군·구의 원룸 월세 중간값 (보증금 2천만원 이하 · 23㎡ 이하)', y+4, 26)
    va, vb = S[a[1]]['m'], S[b[1]]['m']; top = max(va, vb)
    for j, (sch, c, area) in enumerate((a, b)):
        x0 = 70 + j*480; x1 = x0 + 460; v = S[c]['m']; hi = v == top and va != vb
        d.rounded_rectangle([x0, 560, x1, 1150], radius=32, fill=(255,255,255), outline=BRAND if hi else LINE, width=6 if hi else 3)
        f = fit(d, sch, 400, 64, 'Black', 36); tw = d.textlength(sch, font=f); d.text((x0+(460-tw)/2, 600), sch, font=f, fill=INK)
        f = fit(d, area, 400, 28, 'Medium', 20); tw = d.textlength(area, font=f); d.text((x0+(460-tw)/2, 690), area, font=f, fill=SUB)
        t = nm(v); f = font('Black', 150); tw = d.textlength(t, font=f) + d.textlength('만원', font=font('Bold', 44))
        d.text((x0+(460-tw)/2, 760), t, font=f, fill=BRINK if hi else INK)
        d.text((x0+(460-tw)/2 + d.textlength(t, font=f) + 6, 880), '만원', font=font('Bold', 44), fill=BRINK if hi else INK)
        r = f'보통 {nm(S[c]["p25"])}~{nm(S[c]["p75"])}만원'; f = font('Bold', 30); tw = d.textlength(r, font=f); d.text((x0+(460-tw)/2, 980), r, font=f, fill=SUB)
        r = f'거래 {S[c]["n"]:,}건'; f = font('Medium', 26); tw = d.textlength(r, font=f); d.text((x0+(460-tw)/2, 1040), r, font=f, fill=SUB)
    d.ellipse([W/2-46, 810, W/2+46, 902], fill=INK); f = font('Black', 38); tw = d.textlength('VS', font=f); d.text((W/2-tw/2, 828), 'VS', font=f, fill=(255,248,243))
    diff = abs(va-vb)
    msg = '두 곳 중간값이 같아요' if diff == 0 else f'중간값 차이 {nm(diff)}만원 · 1년이면 {nm(diff*12)}만원'
    f = font('Bold', 34); tw = d.textlength(msg, font=f); d.text(((W-tw)/2, 1172), msg, font=f, fill=INK)
    foot(d, f'보통 = 가운데 50% 범위 · 국토교통부 전월세 실거래({PERIOD}) · 참고용'); save(im, f'{key}.jpg')

# ---------- 3. 주제별 데이터 카드 ----------
# 3-1 가장 비싼/저렴한 대학가
cand = [(c, s) for c, s in S.items() if c in UNIV_SGG and s['n'] >= 300]
SHORT = {'서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','대전광역시':'대전','울산광역시':'울산','경기도':'경기','강원특별자치도':'강원','충청북도':'충북','충청남도':'충남','경상북도':'경북','경상남도':'경남','전북특별자치도':'전북','제주특별자치도':'제주','세종특별자치시':'세종','전남광주통합특별시':'광주·전남'}
def short(name):
    p = name.split(' ', 1); return SHORT.get(p[0], p[0]) + (' ' + p[1] if len(p) > 1 else '')
hi5 = sorted(cand, key=lambda x: (-x[1]['m'], -x[1]['n']))[:5]; lo5 = sorted(cand, key=lambda x: (x[1]['m'], -x[1]['n']))[:5]
im, d = base()
y = title(d, ['대학 있는 동네 원룸 월세', '가장 비싼 곳 vs 저렴한 곳'], 210, 70)
sub(d, '대학이 있는 시·군·구 중 거래 300건 이상, 원룸 월세 중간값', y+4, 28)
for j, (lab, lst, col) in enumerate((('비싼 5곳', hi5, BRINK), ('저렴한 5곳', lo5, INK))):
    x0 = 70 + j*480
    d.text((x0, 520), lab, font=font('Black', 44), fill=col)
    for i, (c, s) in enumerate(lst):
        yy = 600 + i*120
        d.rounded_rectangle([x0, yy, x0+460, yy+100], radius=20, fill=(255,255,255), outline=LINE, width=2)
        nmx = short(s['name']); d.text((x0+24, yy+28), nmx, font=fit(d, nmx, 270, 32, 'Bold', 20), fill=INK)
        t = won(s['m']); f = font('Black', 40); tw = d.textlength(t, font=f); d.text((x0+436-tw, yy+24), t, font=f, fill=col)
foot(d); save(im, 'd01-top-bottom.jpg')

# 3-2 계약 시즌 (월별 원룸형 신규 월세 계약 건수, 전국)
mc = collections.Counter(str(r[7]).zfill(6)[:4] for r in NAT)
months = [k for k in sorted(mc) if k != idx['to'][2:]][-11:]
items = [(f'{int(k[2:])}월', mc[k]) for k in months]
feb = mc.get('2602', 0); may = mc.get('2605', 1)
im, d = base()
y = title(d, ['원룸 월세 계약,', '1~2월에 몰려요'], 210, 80)
sub(d, f'전국 원룸 월세 신규 계약 건수 (계약월 기준)\n2월 {feb:,}건은 5월 {may:,}건의 {feb/may:.1f}배예요', y+4, 30)
vbars(d, items, 560, 1190, fmt=lambda v: f'{v/10000:.1f}만' if v >= 10000 else f'{v/1000:.1f}천', hl=[i for i, (l, _) in enumerate(items) if l in ('1월', '2월')], labsize=26)
foot(d, f'국토교통부 전월세 실거래({PERIOD}) · 11월은 신고가 덜 들어와 제외 · 참고용'); save(im, 'd02-season.jpg')

# 3-3 집 종류별 (서울)
bt = {t: med([r[4] for r in SEOUL if r[0] == t]) for t in (0, 1, 2)}
im, d = base()
y = title(d, ['같은 원룸 크기라도', '집 종류에 따라 이만큼'], 210, 76)
sub(d, '서울 · 23㎡ 이하 · 보증금 2천만원 이하 월세 중간값', y+4, 30)
vbars(d, [('다가구 원룸', bt[0]), ('빌라(다세대)', bt[1]), ('오피스텔', bt[2])], 520, 1190, hl=[2])
foot(d); save(im, 'd03-type.jpg')

# 3-4 크기별 (서울)
def band(rows, lo, hi, dep): return med([r[4] for r in rows if r[0] != 3 and lo < r[2] <= hi and r[4] > 0 and r[3] <= dep])
b1, b2, b3 = band(SEOUL_ALL, 0, 23, 2000), band(SEOUL_ALL, 23, 33, 5000), band(SEOUL_ALL, 33, 50, 5000)
im, d = base()
y = title(d, ['방 크기 따라', '서울 월세는 얼마나 달라질까'], 210, 72)
sub(d, '서울 월세 중간값 (아파트 제외)\n23㎡ 이하는 보증금 2천만원 이하, 그 위는 5천만원 이하', y+4, 28)
vbars(d, [('23㎡ 이하', b1), ('23~33㎡', b2), ('33~50㎡', b3)], 600, 1190)
foot(d); save(im, 'd04-size.jpg')

# 3-5 1년 새 오른 대학가 / 그대로인 대학가
yo = [(c, s) for c, s in S.items() if c in UNIV_SGG and 'yoy' in s and s['yoy'][2] >= 100 and s['yoy'][3] >= 100]
up = sorted([x for x in yo if x[1]['yoy'][1] > x[1]['yoy'][0]], key=lambda x: -(x[1]['yoy'][1]-x[1]['yoy'][0])/x[1]['yoy'][0])[:5]
flat = sorted([x for x in yo if x[1]['yoy'][1] <= x[1]['yoy'][0]], key=lambda x: -x[1]['yoy'][3])[:5]
for key, ttl, lst in (('d05-yoy-up.jpg', ['1년 새 원룸 월세가', '오른 대학가'], up), ('d06-yoy-flat.jpg', ['1년 새 원룸 월세가', '그대로이거나 내린 대학가'], flat)):
    im, d = base()
    y = title(d, ttl, 210, 76)
    sub(d, '2025년 8~10월 vs 2026년 8~10월 계약, 원룸 월세 중간값\n(대학이 있는 시·군·구, 양쪽 거래 각 100건 이상)', y+4, 28)
    for i, (c, s) in enumerate(lst):
        b, a = s['yoy'][0], s['yoy'][1]; yy = y + 130 + i*128
        d.rounded_rectangle([70, yy, W-70, yy+108], radius=22, fill=(255,255,255), outline=LINE, width=2)
        d.text((100, yy+32), short(s['name']), font=fit(d, short(s['name']), 430, 36, 'Bold', 22), fill=INK)
        t = f'{nm(b)} → {nm(a)}만원'; f = font('Black', 40); tw = d.textlength(t, font=f)
        pct = (a-b)/b*100; pt = f'{pct:+.0f}%'; f2 = font('Black', 34); pw = d.textlength(pt, font=f2)
        d.text((W-100-pw-24-tw, yy+28), t, font=f, fill=INK)
        d.text((W-100-pw, yy+32), pt, font=f2, fill=BRINK if pct > 0 else SUB)
    foot(d, '국토교통부 전월세 실거래 · 갱신 계약 제외 · 참고용'); save(im, key)

# 3-6 같은 구에서도 월세 폭 (25~75%)
RNG = [('11440','홍익대·서강대'),('11230','경희대·외대'),('11620','서울대'),('11290','고려대'),('30200','충남대·KAIST'),('26410','부산대')]
im, d = base()
y = title(d, ['같은 학교 앞이라도', '월세는 이만큼 벌어져요'], 210, 76)
sub(d, '가운데 50%(하위 25%~상위 25%) 원룸 월세 범위', y+4, 30)
vmax = max(S[c]['p75'] for c, _ in RNG) * 1.1; x0, x1 = 400, W-90
for i, (c, sch) in enumerate(RNG):
    s = S[c]; yy = y + 100 + i*112
    d.text((70, yy), sch, font=fit(d, sch, 310, 34, 'Bold', 22), fill=INK)
    d.text((70, yy+48), short(s['name']), font=font('Medium', 24), fill=SUB)
    d.rounded_rectangle([x0, yy+20, x1, yy+44], radius=12, fill=LINE)
    a = x0+(x1-x0)*s['p25']/vmax; b = x0+(x1-x0)*s['p75']/vmax
    d.rounded_rectangle([a, yy+14, b, yy+50], radius=18, fill=BRAND)
    t = f'{nm(s["p25"])}~{nm(s["p75"])}만원'; f = font('Black', 30); tw = d.textlength(t, font=f)
    d.text((min(max(a, x0), x1-tw), yy+62), t, font=f, fill=BRINK)
foot(d); save(im, 'd07-range.jpg')

# 3-7 같은 구, 다른 동
DONG = [('11410', ['대현동', '창천동', '연희동', '남가좌동'], '연세대·이화여대 있는 서대문구'), ('11620', ['남현동', '봉천동', '신림동'], '서울대 있는 관악구')]
im, d = base()
y = title(d, ['같은 구, 다른 동네', '원룸 월세 중간값'], 210, 78)
yy = y + 40
for c, dongs, lab in DONG:
    d.text((70, yy), lab, font=font('Black', 38), fill=INK); yy += 70
    vals = [(dn, S[c]['dongs'][dn]) for dn in dongs if dn in S[c]['dongs']]
    vmax = max(v[1][1] for v in vals) * 1.1
    for dn, (n, v) in vals:
        d.text((70, yy), dn, font=font('Bold', 32), fill=INK); d.text((250, yy+6), f'{n:,}건', font=font('Medium', 24), fill=SUB)
        bx0 = 400; bx1 = W-230
        d.rounded_rectangle([bx0, yy+12, bx1, yy+34], radius=11, fill=LINE)
        d.rounded_rectangle([bx0, yy+12, bx0+(bx1-bx0)*v/vmax, yy+34], radius=11, fill=BRAND)
        t = won(v); f = font('Black', 36); tw = d.textlength(t, font=f); d.text((W-70-tw, yy-2), t, font=f, fill=INK)
        yy += 72
    yy += 40
foot(d); save(im, 'd08-dong.jpg')

# 3-8 지은 연도별 (서울)
def bu(r):
    b = r[6]
    if not b: return None
    a = 2026 - b
    return '5년 이내' if a <= 5 else ('6~15년' if a <= 15 else ('16~30년' if a <= 30 else '30년 넘음'))
g = collections.defaultdict(list)
for r in SEOUL:
    k = bu(r)
    if k: g[k].append(r[4])
items = [(k, med(g[k])) for k in ('5년 이내', '6~15년', '16~30년', '30년 넘음')]
im, d = base()
y = title(d, ['지은 지 오래된 방은', '얼마나 쌀까'], 210, 80)
sub(d, '서울 원룸 월세 중간값, 지은 해 기준 (보증금 2천만원 이하)\n신축일수록 오피스텔이 많아 집 종류가 섞여 있어요', y+4, 28)
vbars(d, items, 600, 1190, hl=[0])
foot(d); save(im, 'd09-built.jpg')

# 3-9 보증금 중간값
DEP = [('11440','홍익대·서강대'),('11290','고려대'),('11410','연세대·이화여대'),('11620','서울대'),('11230','경희대·외대'),('26410','부산대'),('30200','충남대·KAIST'),('27230','경북대')]
im, d = base()
y = title(d, ['대학가 원룸 보증금,', '보통 얼마 낼까'], 210, 80)
sub(d, '원룸 월세 계약(보증금 2천만원 이하)의 보증금 중간값', y+4, 30)
for i, (c, sch) in enumerate(DEP):
    yy = y + 100 + i*88
    d.text((70, yy), sch, font=font('Bold', 34), fill=INK)
    d.text((440, yy+6), short(S[c]['name']), font=font('Medium', 26), fill=SUB)
    t = won(S[c]['dep']); f = font('Black', 40); tw = d.textlength(t, font=f); d.text((W-70-tw, yy-2), t, font=f, fill=BRINK)
    d.line([70, yy+72, W-70, yy+72], fill=LINE, width=2)
foot(d); save(im, 'd10-deposit.jpg')

# 3-10 부모님용: 1년이면
sm, nm_ = med([r[4] for r in SEOUL]), med([r[4] for r in NAT])
im, d = base('부모님께')
y = title(d, ['자녀 자취방 월세,', '1년이면 얼마일까요'], 210, 78)
sub(d, '원룸 월세 중간값 × 12개월 (보증금 2천만원 이하 · 23㎡ 이하)', y+4, 30)
for j, (lab, v) in enumerate((('서울', sm), ('전국', nm_))):
    x0 = 70 + j*480
    d.rounded_rectangle([x0, 540, x0+460, 1090], radius=32, fill=(255,255,255), outline=BRAND if j == 0 else LINE, width=5 if j == 0 else 3)
    f = font('Black', 56); tw = d.textlength(lab, font=f); d.text((x0+(460-tw)/2, 580), lab, font=f, fill=INK)
    t = f'월 {won(v)}'; f = font('Bold', 40); tw = d.textlength(t, font=f); d.text((x0+(460-tw)/2, 680), t, font=f, fill=SUB)
    t = nm(v*12); f = font('Black', 120); f2 = font('Bold', 44); tw = d.textlength(t, font=f) + d.textlength('만원', font=f2)
    d.text((x0+(460-tw)/2, 770), t, font=f, fill=BRINK if j == 0 else INK); d.text((x0+(460-tw)/2+d.textlength(t, font=f)+6, 860), '만원', font=f2, fill=BRINK if j == 0 else INK)
    t = '1년 월세 합계'; f = font('Bold', 32); tw = d.textlength(t, font=f); d.text((x0+(460-tw)/2, 960), t, font=f, fill=SUB)
t = '관리비·공과금은 별도예요. 계약 전 꼭 확인하세요.'; f = font('Bold', 32); tw = d.textlength(t, font=f); d.text(((W-tw)/2, 1130), t, font=f, fill=INK)
foot(d); save(im, 'd11-parents-year.jpg')

# 3-11 서울 작은 집 월세 비중
sm33 = [r for r in SEOUL_ALL if r[0] != 3 and r[2] <= 33]; share = sum(1 for r in sm33 if r[4] > 0)/len(sm33)
im, d = base()
y = title(d, ['서울 작은 집,', f'{round(share*100)}%가 월세예요'], 210, 84)
sub(d, f'서울 전용 33㎡ 이하(아파트 제외) 전월세 계약 {len(sm33):,}건 중 월세 비중', y+4, 28)
cx, cy, r_ = W/2, 840, 260
d.ellipse([cx-r_, cy-r_, cx+r_, cy+r_], fill=LINE)
d.pieslice([cx-r_, cy-r_, cx+r_, cy+r_], -90, -90+360*share, fill=BRAND)
d.ellipse([cx-150, cy-150, cx+150, cy+150], fill=BG)
t = f'{round(share*100)}%'; f = font('Black', 110); tw = d.textlength(t, font=f); d.text((cx-tw/2, cy-80), t, font=f, fill=BRINK)
t = '월세'; f = font('Bold', 36); tw = d.textlength(t, font=f); d.text((cx-tw/2, cy+50), t, font=f, fill=INK)
foot(d, f'국토교통부 전월세 실거래({PERIOD}) · 보증금만 있는 계약 = 전세 · 참고용'); save(im, 'd12-seoul-share.jpg')

# 3-12 서울 vs 전국
im, d = base()
y = title(d, ['원룸 월세 중간값', '서울 vs 전국'], 210, 84)
sub(d, '보증금 2천만원 이하 · 23㎡ 이하 · 아파트 제외', y+4, 30)
vbars(d, [('서울', sm), ('전국', nm_)], 560, 1190, hl=[0], labsize=34)
foot(d); save(im, 'd13-seoul-vs-nat.jpg')

# 3-13 지역별 요약
im, d = base()
y = title(d, ['지역별 대학가', '원룸 월세 한눈에'], 210, 84)
sub(d, '지역 안 주요 대학가(시·군·구)의 원룸 월세 중간값 범위', y+4, 30)
vmax = max(x[2] for x in REG_SUM) * 1.08; x0, x1 = 420, W-70
for i, (lab, lo, hi) in enumerate(REG_SUM):
    yy = y + 100 + i*80
    d.text((70, yy), lab, font=fit(d, lab, 330, 32, 'Bold', 22), fill=INK)
    d.rounded_rectangle([x0, yy+14, x1, yy+34], radius=10, fill=LINE)
    a = x0+(x1-x0)*lo/vmax; b = x0+(x1-x0)*hi/vmax
    d.rounded_rectangle([a, yy+8, max(b, a+20), yy+40], radius=16, fill=BRAND)
    t = f'{nm(lo)}~{nm(hi)}만원'; f = font('Black', 26); tw = d.textlength(t, font=f)
    d.text((min(max(a-tw-14, x0-tw+60), x1-tw), yy+46) if False else (x1-tw, yy-26), t, font=f, fill=BRINK)
foot(d); save(im, 'd14-summary.jpg')

# ---------- 4. 정보 카드 ----------
def info(key, eyebrow, lines, items, note=None, footer='월세각 · 참고 정보이며 법률 자문이 아니에요'):
    im, d = base(eyebrow)
    y = title(d, lines, 210, 78)
    y += 20
    for i, (t, s) in enumerate(items, 1):
        d.rounded_rectangle([70, y, 136, y+66], radius=18, fill=BRAND)
        f = font('Black', 36); tw = d.textlength(str(i), font=f); d.text((103-tw/2, y+8), str(i), font=f, fill=INK)
        d.text((160, y+2), t, font=fit(d, t, W-230, 40, 'Black', 26), fill=INK)
        yy = y + 62
        for ln in s.split('\n'):
            d.text((160, yy), ln, font=fit(d, ln, W-230, 28, 'Medium', 20), fill=SUB); yy += 42
        y = yy + 34
    if note:
        d.rounded_rectangle([70, y, W-70, y+90], radius=20, fill=INK)
        d.text((100, y+22), note, font=fit(d, note, W-200, 32, 'Bold', 20), fill=(255,248,243))
    foot(d, footer); save(im, key)

info('g1-deal-vs-listing.jpg', '알아두기', ['실거래 vs 지금 매물,', '뭐가 다를까요'], [
    ('실거래 = 이미 체결된 계약', '국토교통부에 신고된 실제 계약 가격이에요.\n지금 들어갈 수 있는 방 목록은 아니에요.'),
    ('매물 = 지금 나온 방', '앱에 올라온 가격은 부르는 값(호가)이에요.\n실제 계약은 이보다 낮거나 높을 수 있어요.'),
    ('월세각 = 둘을 맞대 보기', '내가 본 매물 조건을 비슷한 집 실거래와\n비교해 비싼 편인지 알려 드려요.')],
    note='숫자의 뜻을 알고 비교하면 협상할 선이 보여요')
info('g2-youth-rent.jpg', '청년 주거', ['청년 월세 지원,', '대상인지 확인해 보세요'], [
    ('만 19~34세 무주택 청년', '부모와 떨어져 사는 청년, 소득·재산 기준이 있어요.'),
    ('월 최대 20만원, 최대 24개월', '2026년 기준이에요. 올해 기준은 공고로 확인하세요.'),
    ('복지로에서 상시 신청', '2026년부터 상시 신청으로 바뀌었어요.\n서울시 청년월세지원과는 중복으로 받을 수 없어요.'),
    ('월세각에서 함께 보기', '‘청년 주거 지원 한눈에’에서 상황별로 정리했어요.')],
    footer='출처: 복지로 청년월세 특별지원 안내(2026) · 신청 전 공식 공고 확인')
info('g3-walk-cctv.jpg', '기능 소개', ['학교 정문까지', '걸어서 몇 분일까'], [
    ('지도에서 위치 고르기', '보고 있는 방 근처를 지도에서 눌러요.'),
    ('정문·역·버스까지 도보 동선', '실제로 걷는 길과 시간이 보여요.'),
    ('밤길 CCTV·파출소', '동선 위 공공 CCTV 위치를 함께 표시해요.\n(행정안전부 CCTV 정보)'),
    ('주변 실거래도 바로', '누른 곳 주변의 실제 계약 가격을 옆에서 봐요.')],
    note='가격만큼 중요한 통학 길, 계약 전에 미리 걸어 보세요')
info('g4-check-5min.jpg', '매물 확인', ['방 보러 가기 전', '5분 체크리스트'], [
    ('매물 번호·주소 저장', '광고 화면을 캡처해 두고 실제로 볼 수 있는지 물어요.'),
    ('등기부등본 확인', '소유자 이름과 근저당(빚)을 인터넷등기소에서 봐요.'),
    ('중개사무소 등록 확인', '국가공간정보포털 ‘부동산중개업 조회’에서 검색해요.'),
    ('월세 말고 한 달에 나가는 돈', '관리비 포함 항목, 전기·가스·인터넷 별도 여부.'),
    ('월세각으로 시세 비교', '매물 링크나 조건을 넣고 비슷한 집과 비교해요.')],
    note='허위매물 의심 117만 건 (2022~2026.7, 한국부동산원 자료)',
    footer='허위매물 수치: 한국부동산원 자료 인용 보도(2026.10) · 의심 건수이며 위법 확정 아님')
info('g5-lh-alert.jpg', '청년 주거', ['LH 청년 공공임대,', '마감 놓치지 마세요'], [
    ('공고를 지도에서', '청년 첫 독립 도우미에서 LH 공공임대 공고를 지도로 봐요.'),
    ('내 예산과 나란히', '같은 동네 민간 원룸 실제 월세와 비교해요.'),
    ('저장하면 마감 3일 전 알림', '관심 공고를 저장해 두면 알려 드려요.')],
    note='공공임대와 민간 월세, 둘 다 보고 고르세요')
info('g6-deposit-3.jpg', '보증금 지키기', ['보증금 지키는', '세 가지'], [
    ('전입신고', '이사한 날부터 14일 안에, 정부24나 주민센터에서.'),
    ('확정일자', '계약서에 받아 두면 순서가 생겨요. 전입신고 때 같이.'),
    ('전월세 보증보험', 'HUG·HF·SGI 중 가입할 수 있는지 미리 확인해요.\n월세각 보증보험 계산기로 가입 가능 여부를 봐요.')],
    note='계약서 쓰기 전에 보증보험 가입 가능 여부부터')
info('g7-after-move.jpg', '이사 후', ['이사하고 나서', '꼭 할 일'], [
    ('전입신고', '이사한 날부터 14일 안에 해야 해요.'),
    ('확정일자 받기', '전입신고와 함께 받으면 편해요.'),
    ('계약서·이체 내역 보관', '월세 이체는 임대인 명의 계좌로, 내역을 남겨 두세요.'),
    ('월세 세액공제 확인', '대상이면 연말정산·종합소득세 때 돌려받을 수 있어요.\n자세한 요건은 국세청 안내를 확인하세요.')],
    note='개강 전에 끝내 두면 마음이 편해요')
print('done')
