#!/usr/bin/env python3
"""유튜브 쇼츠 2차 묶음(1/16~2/2) 생성기.

- 학교별(19:00): 첫 장면에 학교명과 중간값을 크게 → 보통 범위 → 전국 대비 → CTA
- 보조 트랙(17:20): 더 싼 동네(대학·역), 하위 25%, 1년 변화, 연말정산 특집
수치는 public/data 의 실거래 파일에서 사이트(build.mjs·pages.mjs)와 같은 기준으로 다시 계산한다.
  원룸형(아파트 제외)·전용 23㎡ 이하·갱신 아닌 계약·보증금 2천만원 이하 월세
출력: public/promo/yt/yt_NN.mp4 와 scripts/yt_batch2.json(예약용 제목·설명)
사용: python3 scripts/yt_batch2.py [--only N] [--stills]
"""
import json, math, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'public', 'data')
OUT = os.path.join(ROOT, 'public', 'promo', 'yt')
W, H = 1080, 1920
BG = (15, 23, 43); YEL = (248, 203, 20); ORG = (253, 105, 60); BLU = (95, 163, 249)
RED = (247, 112, 112); WHT = (255, 255, 255); GRY = (150, 160, 180); DIM = (95, 105, 125)
FB = '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'
FBD = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
FM = '/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc'
NAT = 45  # 전국 중간값(기존 영상·게시물과 같은 값)
SRC = '학교가 있는 시·군·구 · 23㎡ 이하·보증금 2천만원 이하 신규 월세 중간값\n국토교통부 실거래 2026.1~12월 초 · 참고용'

_fc = {}
def F(path, size):
    k = (path, size)
    if k not in _fc: _fc[k] = ImageFont.truetype(path, size, index=1)  # 1 = KR
    return _fc[k]

idx = json.load(open(os.path.join(D, 'index.json')))
SGG = {s['code']: s for s in idx['sgg']}
UNIV = {u['name']: u for u in idx['univ'] if u['campus'] == '본교'}
GEO = json.load(open(os.path.join(D, 'univ_geo.json')))
ST = {s['n']: s for s in json.load(open(os.path.join(D, 'stations.json')))['list']}

def q(s, p):
    i = (len(s) - 1) * p; lo, hi = math.floor(i), math.ceil(i)
    return s[lo] + (s[hi] - s[lo]) * (i - lo)

def rents(code, prev=False, months=None):
    d = json.load(open(os.path.join(D, 'prev' if prev else 'sgg', code + '.json')))
    out = []
    for r in d['rows']:
        if r[0] == 3 or r[2] > 23 or r[8] == 2 or r[4] <= 0 or r[3] > 2000: continue
        if months and int(str(r[7]).zfill(6)[2:4]) not in months: continue
        out.append(r[4])
    return sorted(out)

def stat(code):
    w = rents(code)
    return dict(n=len(w), m=SGG[code]['m1'], a=round(q(w, .25)), b=round(q(w, .75)))

def short_region(code):
    n = SGG[code]['name'].split()
    if n[0] == '서울특별시': return n[1]
    if len(n) > 1 and (n[0].endswith('광역시') or n[0].endswith('통합특별시')):
        city = '광주' if '광주' in n[0] else n[0][:2]
        return city + ' ' + n[1]
    if len(n) >= 3: return n[1][:-1] + ' ' + n[2]      # 수원시 영통구 → 수원 영통구
    return n[1] if len(n) > 1 else n[0]               # 경산시, 세종시

def km(a, b):
    la = math.radians((a[0] + b[0]) / 2)
    return math.hypot((a[0] - b[0]) * 111.0, (a[1] - b[1]) * 111.0 * math.cos(la))

# 서울 구 중심 = 그 구에 있는 학교·역 좌표 평균
CENT = {}
for k, v in GEO.items():
    u = UNIV.get(k.split('|')[0]);
    if u and u['sgg'].startswith('11'): CENT.setdefault(u['sgg'], []).append(v)
for s in ST.values():
    if s['sgg'].startswith('11'): CENT.setdefault(s['sgg'], []).append([s['lat'], s['lng']])
CENT = {c: [sum(p[0] for p in v) / len(v), sum(p[1] for p in v) / len(v)] for c, v in CENT.items()}

def cheaper(code, pt):
    base = SGG[code]['m1']; c = []
    for g, ctr in CENT.items():
        s = SGG.get(g)
        if not s or g == code or s['c1'] < 150 or s['m1'] > base - 5: continue
        d = km(pt, ctr)
        if d <= 10: c.append((s['m1'], d, g))
    c.sort()
    return c[:2]

# ---------- 그리기 ----------
def canvas(foot=SRC):
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im)
    ctext(d, 130, '월세각', F(FBD, 46), YEL)
    if foot:
        for i, ln in enumerate(foot.split('\n')):
            ctext(d, 1745 + i * 34, ln, F(FM, 24), DIM)
    return im, d

def ctext(d, y, s, font, fill, maxw=980):
    f = font
    while d.textlength(s, font=f) > maxw and f.size > 20:
        f = ImageFont.truetype(f.path, f.size - 4, index=1)
    x = (W - d.textlength(s, font=f)) / 2
    d.text((x, y), s, font=f, fill=fill)
    bb = d.textbbox((x, y), s, font=f)
    return bb[3]

def cta(d, top=620):
    ctext(d, top, '이 월세,', F(FB, 150), YEL)
    ctext(d, top + 190, '각 나오나?', F(FB, 150), YEL)
    ctext(d, top + 470, '우리 학교·역 앞 월세 확인', F(FBD, 58), WHT)
    ctext(d, top + 580, 'wolsegak.com', F(FB, 84), BLU)
    bx0, by0, bx1, by1 = 170, top + 760, 910, top + 920
    d.rounded_rectangle((bx0, by0 + 10, bx1, by1 + 10), 40, fill=(170, 60, 30))
    d.rounded_rectangle((bx0, by0, bx1, by1), 40, fill=ORG)
    ctext(d, by0 + 34, '월세각 바로가기 ▶', F(FB, 66), WHT)

def bars(d, items, top=640, h=820, label_fmt='{}만원'):
    """items: [(label, value, sub, color)]"""
    n = len(items); bw = 200 if n == 3 else 260; gap = 90 if n == 3 else 140
    tot = n * bw + (n - 1) * gap; x = (W - tot) / 2; mx = max(v for _, v, _, _ in items)
    base = top + h
    for lab, v, sub, col in items:
        bh = int(h * 0.8 * v / mx)
        d.rounded_rectangle((x, base - bh, x + bw, base), 22, fill=col)
        s = label_fmt.format(v); f = F(FB, 64)
        d.text((x + bw / 2 - d.textlength(s, font=f) / 2, base - bh - 92), s, font=f, fill=WHT)
        f2 = F(FBD, 48); d.text((x + bw / 2 - d.textlength(lab, font=f2) / 2, base + 26), lab, font=f2, fill=WHT)
        if sub:
            f3 = F(FM, 34); d.text((x + bw / 2 - d.textlength(sub, font=f3) / 2, base + 92), sub, font=f3, fill=GRY)
        x += bw + gap

# ---------- 장면 묶음 ----------
def school_scenes(u, short):
    code = u['sgg']; s = stat(code); reg = short_region(code); diff = s['m'] - NAT
    sc = []
    im, d = canvas(); ctext(d, 560, f'{short} 앞 원룸 월세', F(FB, 92), WHT)
    ctext(d, 740, f"{s['m']}만원", F(FB, 260), YEL); ctext(d, 1090, f'{reg} 중간값', F(FBD, 56), GRY); sc.append((im, 2.6))
    im, d = canvas(); ctext(d, 640, '대부분', F(FBD, 70), GRY)
    ctext(d, 760, f"{s['a']}~{s['b']}만원", F(FB, 170), WHT); ctext(d, 1020, '사이에서 계약됐어요', F(FBD, 62), WHT)
    ctext(d, 1130, f"실거래 {s['n']:,}건", F(FM, 46), GRY); sc.append((im, 2.2))
    im, d = canvas(); ctext(d, 620, f'전국 {NAT}만원 대비', F(FBD, 66), GRY)
    if diff > 0: t, col, sub = f'+{diff}만원', RED, '비싼 편'
    elif diff < 0: t, col, sub = f'{diff}만원', BLU, '싼 편'
    else: t, col, sub = '비슷', WHT, '전국 평균 수준'
    ctext(d, 740, t.replace('-', '−'), F(FB, 230), col); ctext(d, 1060, sub, F(FBD, 66), WHT); sc.append((im, 2.0))
    im, d = canvas(); cta(d); sc.append((im, 2.4))
    meta = dict(kind='school', name=u['name'], short=short, region=reg, **s, diff=diff)
    return sc, meta

def cheap_scenes(label, code, pt, sub_label):
    base = SGG[code]['m1']; reg = short_region(code); c = cheaper(code, pt)
    assert len(c) == 2, (label, c)
    (m1, d1, g1), (m2, d2, g2) = c
    foot = '시·군·구 단위 · 23㎡ 이하·보증금 2천만원 이하 신규 월세 중간값\n국토교통부 실거래 2026.1~12월 초 · 참고용'
    sc = []
    im, d = canvas(foot); ctext(d, 600, f'{label} 월세 {base}만원,', F(FB, 76), WHT)
    ctext(d, 780, '더 싼 동네는?', F(FB, 150), YEL); sc.append((im, 2.2))
    im, d = canvas(foot); ctext(d, 420, '원룸 월세 중간값', F(FBD, 60), WHT)
    bars(d, [(reg, base, sub_label, RED), (short_region(g1), m1, None, BLU), (short_region(g2), m2, None, BLU)])
    sc.append((im, 3.0))
    diff = base - m1
    im, d = canvas(foot); ctext(d, 560, f'{short_region(g1)}로 가면', F(FBD, 70), GRY)
    ctext(d, 680, f'월 {diff}만원', F(FB, 190), YEL); ctext(d, 960, '1년이면', F(FBD, 60), WHT)
    ctext(d, 1060, f'{diff * 12}만원', F(FB, 150), WHT)
    ctext(d, 1300, f'직선 약 {round(d1)}km · 통학 시간은 직접 확인', F(FM, 44), GRY); sc.append((im, 2.8))
    im, d = canvas(foot); cta(d); sc.append((im, 2.4))
    meta = dict(kind='cheap', label=label, region=reg, m=base, alt=[[short_region(g1), m1, round(d1, 1)], [short_region(g2), m2, round(d2, 1)]], diff=diff)
    return sc, meta

def p25_scenes(u, short):
    code = u['sgg']; s = stat(code); reg = short_region(code)
    sc = []
    im, d = canvas(); ctext(d, 560, f'{short} 앞 싼 방은?', F(FB, 100), WHT)
    ctext(d, 760, '하위 25%는', F(FBD, 80), GRY); ctext(d, 880, f"{s['a']}만원 이하", F(FB, 200), YEL); sc.append((im, 2.8))
    im, d = canvas(); ctext(d, 600, f'{reg} 원룸 월세', F(FBD, 66), GRY)
    ctext(d, 720, f"중간값 {s['m']}만원", F(FB, 130), WHT); ctext(d, 940, f"대부분 {s['a']}~{s['b']}만원", F(FBD, 78), WHT)
    ctext(d, 1080, '싼 방은 빨리 나가요. 기준을 먼저 알고 보세요', F(FM, 46), GRY); sc.append((im, 2.8))
    im, d = canvas(); cta(d); sc.append((im, 2.4))
    return sc, dict(kind='p25', name=u['name'], short=short, region=reg, **s)

def yoy_scenes(u, short):
    code = u['sgg']; reg = short_region(code); mo = list(range(1, 12))
    a, b = rents(code, True, mo), rents(code, False, mo)
    pm, cm = a[(len(a) - 1) // 2], b[(len(b) - 1) // 2]; diff = cm - pm
    foot = '학교가 있는 시·군·구 · 23㎡ 이하·보증금 2천만원 이하 신규 월세 중간값\n국토교통부 실거래 2025.1~11월과 2026.1~11월 비교 · 참고용'
    sc = []; sign = f'+{diff}' if diff > 0 else (f'−{-diff}' if diff < 0 else '±0')
    im, d = canvas(foot); ctext(d, 560, f'{short} 앞 원룸 월세', F(FB, 92), WHT)
    ctext(d, 720, '1년 새', F(FBD, 80), GRY); ctext(d, 840, f'{sign}만원', F(FB, 220), RED if diff > 0 else BLU); sc.append((im, 2.6))
    im, d = canvas(foot); ctext(d, 420, f'{reg} 원룸 월세 중간값', F(FBD, 60), WHT)
    bars(d, [('작년', pm, '2025.1~11월', BLU), ('올해', cm, '2026.1~11월', RED if diff > 0 else YEL)]); sc.append((im, 3.0))
    im, d = canvas(foot); cta(d); sc.append((im, 2.4))
    return sc, dict(kind='yoy', name=u['name'], short=short, region=reg, prev=pm, now=cm, diff=diff, n_prev=len(a), n_now=len(b))

def tax_scenes():
    foot = '2026년에 낸 월세 기준(2027년 초 연말정산) · 세무 자문이 아닌 참고 정보\n정확한 요건은 국세청 홈택스·회사 담당자에게 확인하세요'
    sc = []
    im, d = canvas(foot); ctext(d, 600, '월세 내고 있다면', F(FB, 96), WHT)
    ctext(d, 770, '연말정산', F(FB, 190), YEL); ctext(d, 1010, '놓치지 마세요', F(FB, 96), WHT); sc.append((im, 2.4))
    im, d = canvas(foot); ctext(d, 560, '월세 세액공제', F(FBD, 72), GRY)
    ctext(d, 680, '낸 월세의', F(FBD, 70), WHT); ctext(d, 790, '15~17%', F(FB, 210), YEL)
    ctext(d, 1060, '연 1,000만원 한도', F(FBD, 70), WHT); sc.append((im, 2.8))
    im, d = canvas(foot); ctext(d, 470, '이런 분이 대상이에요', F(FBD, 66), GRY)
    for i, t in enumerate(['무주택 세대주(요건 맞는 세대원 포함)', '총급여 8천만원 이하', '전용 85㎡ 이하 또는 기준시가 4억 이하', '그 집에 전입신고']):
        ctext(d, 620 + i * 150, '✓ ' + t, F(FBD, 56), WHT)
    sc.append((im, 3.2))
    im, d = canvas(foot); ctext(d, 520, '준비할 것', F(FBD, 66), GRY)
    for i, t in enumerate(['임대차계약서 사본', '주민등록등본', '월세 이체 내역']):
        ctext(d, 660 + i * 170, t, F(FB, 80), YEL if i == 2 else WHT)
    ctext(d, 1220, '현금으로 줬다면 증빙이 어려울 수 있어요', F(FM, 46), GRY); sc.append((im, 3.0))
    im, d = canvas(foot); cta(d); sc.append((im, 2.2))
    return sc, dict(kind='tax')

# ---------- 인코딩 ----------
BGM = '/tmp/yt_bgm.m4a'
def ensure_bgm():
    if not os.path.exists(BGM):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(OUT, 'yt_55.mp4'), '-vn', '-c:a', 'copy', BGM], check=True)

def encode(scenes, out):
    ensure_bgm(); tmp = tempfile.mkdtemp(); X = 0.25
    args = ['ffmpeg', '-v', 'error', '-y']; fl = []
    for i, (im, dur) in enumerate(scenes):
        p = os.path.join(tmp, f's{i}.png'); im.save(p)
        args += ['-loop', '1', '-framerate', '30', '-t', f'{dur + X:.2f}', '-i', p]
        fl.append(f"[{i}:v]scale=w='trunc(1080*(1+0.035*t/{dur + X:.2f})/2)*2':h=-2:eval=frame,crop=1080:1920,setsar=1,fps=30,format=yuv420p[v{i}]")
    cur = 'v0'; off = 0
    for i in range(1, len(scenes)):
        off += scenes[i - 1][1]
        fl.append(f'[{cur}][v{i}]xfade=transition=fade:duration={X}:offset={off:.2f}[x{i}]'); cur = f'x{i}'
    total = sum(d for _, d in scenes) + X
    n = len(scenes)
    fl.append(f'[{n}:a]atrim=0:{total:.2f},afade=t=out:st={total - 0.8:.2f}:d=0.8[a]')
    args += ['-stream_loop', '-1', '-i', BGM, '-filter_complex', ';'.join(fl), '-map', f'[{cur}]', '-map', '[a]',
             '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
             '-t', f'{total:.2f}', '-movflags', '+faststart', out]
    subprocess.run(args, check=True)
    return round(total, 2)

# ---------- 계획 ----------
SCHOOLS = [('2027-01-16', '이화여자대학교', '이화여대', 'ewha'), ('2027-01-17', '인하대학교', '인하대', 'inha'),
           ('2027-01-18', '전남대학교', '전남대', 'jnu'), ('2027-01-19', '서강대학교', '서강대', 'sogang'),
           ('2027-01-20', '아주대학교', '아주대', 'ajou'), ('2027-01-21', '한국외국어대학교', '한국외대', 'hufs'),
           ('2027-01-22', '국립부경대학교', '부경대', 'pknu'), ('2027-01-23', '동국대학교', '동국대', 'dongguk'),
           ('2027-01-24', '전북대학교', '전북대', 'jbnu'), ('2027-01-25', '숙명여자대학교', '숙명여대', 'sookmyung'),
           ('2027-01-26', '국민대학교', '국민대', 'kookmin'), ('2027-01-27', '영남대학교', '영남대', 'yu'),
           ('2027-01-28', '충북대학교', '충북대', 'cbnu'), ('2027-01-29', '세종대학교', '세종대', 'sejong'),
           ('2027-01-30', '계명대학교', '계명대', 'kmu'), ('2027-01-31', '숭실대학교', '숭실대', 'ssu'),
           ('2027-02-01', '서울시립대학교', '서울시립대', 'uos'), ('2027-02-02', '단국대학교', '단국대', 'dankook')]
TRACKS = [('2027-01-18', 'cheap_u', '서강대학교', '서강대', 'sogang'), ('2027-01-19', 'p25', '연세대학교', '연세대', 'yonsei'),
          ('2027-01-20', 'cheap_s', '잠실역', '잠실역', 'st-jamsil'), ('2027-01-21', 'tax', None, None, None),
          ('2027-01-22', 'cheap_u', '동국대학교', '동국대', 'dongguk'), ('2027-01-23', 'yoy', '건국대학교', '건국대', 'konkuk'),
          ('2027-01-24', 'cheap_s', '왕십리역', '왕십리역', 'st-wangsimni'), ('2027-01-25', 'cheap_u', '국민대학교', '국민대', 'kookmin'),
          ('2027-01-26', 'p25', '고려대학교', '고려대', 'korea'), ('2027-01-27', 'cheap_s', '교대역', '교대역', 'st-gyodae'),
          ('2027-01-28', 'cheap_u', '세종대학교', '세종대', 'sejong'), ('2027-01-29', 'yoy', '성균관대학교', '성균관대', 'skku'),
          ('2027-01-30', 'cheap_s', '서울역', '서울역', 'st-seoul'), ('2027-01-31', 'cheap_s', '성수역', '성수역', 'st-seongsu')]

def build_jobs():
    jobs = []
    for date, name, short, slug in SCHOOLS: jobs.append((date, '19:00', 'school', name, short, slug))
    for date, kind, name, short, slug in TRACKS: jobs.append((date, '17:20', kind, name, short, slug))
    jobs.sort(key=lambda j: (j[0], j[1]))
    return jobs

def make(job):
    date, time, kind, name, short, slug = job
    if kind == 'school': return school_scenes(UNIV[name], short)
    if kind == 'p25': return p25_scenes(UNIV[name], short)
    if kind == 'yoy': return yoy_scenes(UNIV[name], short)
    if kind == 'tax': return tax_scenes()
    if kind == 'cheap_u':
        u = UNIV[name]; return cheap_scenes(f'{short} 앞', u['sgg'], GEO[f'{name}|본교'], '(학교)')
    if kind == 'cheap_s':
        s = ST[name]; return cheap_scenes(f'{name} 근처', s['sgg'], [s['lat'], s['lng']], f'({name})')

if __name__ == '__main__':
    only = int(sys.argv[sys.argv.index('--only') + 1]) if '--only' in sys.argv else None
    stills = '--stills' in sys.argv
    jobs = build_jobs(); manifest = []
    for i, job in enumerate(jobs):
        num = 68 + i
        if only is not None and num != only: continue
        sc, meta = make(job)
        meta.update(num=num, date=job[0], time=job[1], kind=meta['kind'] if job[2] not in ('cheap_u', 'cheap_s') else job[2], slug=job[5], name=job[3], short=job[4])
        if stills:
            for k, (im, _) in enumerate(sc): im.resize((360, 640)).save(f'/tmp/st_{num}_{k}.png')
        else:
            meta['dur'] = encode(sc, os.path.join(OUT, f'yt_{num}.mp4'))
        manifest.append(meta); print(num, job[0], job[1], job[2], job[4], {k: v for k, v in meta.items() if k in ('m', 'a', 'b', 'diff', 'alt', 'prev', 'now', 'dur')}, flush=True)
    if only is None and not stills:
        json.dump(manifest, open(os.path.join(ROOT, 'scripts', 'yt_batch2.json'), 'w'), ensure_ascii=False, indent=1)
