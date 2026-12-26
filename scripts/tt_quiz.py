#!/usr/bin/env python3
"""틱톡 전용 「월세 맞히기」 퀴즈 쇼츠(약 11초). 문제 → 3·2·1 → 정답 → 순위 → 댓글 유도.
수치는 public/data/index.json 의 시·군·구 중간값(m1, yt_batch2.py 와 같은 기준).
출력 public/promo/tt/tt_NN.mp4, scripts/tt_quiz.json"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt_batch2 as Y
from PIL import ImageDraw

OUT = os.path.join(Y.ROOT, 'public', 'promo', 'tt'); os.makedirs(OUT, exist_ok=True)
SEOUL = sorted([s for s in Y.SGG.values() if s['code'].startswith('11') and s['c1'] >= 150], key=lambda s: -s['m1'])
SEOUL_MED = 53  # 서울 전체 중간값(기존 영상·게시물과 같은 값)
FOOT = '23㎡ 이하·보증금 2천만원 이하 신규 월세, 시·군·구 중간값\n국토교통부 실거래 2026.1~12월 초 · 참고용'

Q = [  # (날짜, 시·군·구 전체 이름, 힌트, 오답 두 개)
 ('2026-12-28', '서울특별시 강남구', '강남역·선릉역 근처', (58, 69)),
 ('2026-12-30', '서울특별시 관악구', '서울대·신림 근처', (39, 56)),
 ('2027-01-01', '서울특별시 마포구', '홍대·합정 근처', (52, 74)),
 ('2027-01-04', '서울특별시 노원구', '광운대·노원역 근처', (39, 52)),
 ('2027-01-06', '서울특별시 송파구', '잠실 근처', (55, 71)),
 ('2027-01-08', '서울특별시 동대문구', '회기·경희대·외대 근처', (47, 62)),
 ('2027-01-11', '서울특별시 강서구', '마곡·발산 근처', (49, 55)),
 ('2027-01-13', '서울특별시 서대문구', '신촌·이대 근처', (49, 66)),
 ('2027-01-15', '서울특별시 중구', '을지로·충무로 근처', (54, 72)),
 ('2027-01-18', '서울특별시 동작구', '노량진·흑석 근처', (44, 58)),
 ('2027-01-20', '서울특별시 영등포구', '여의도·영등포 근처', (46, 61)),
 ('2027-01-22', '서울특별시 성북구', '성신여대·안암 근처', (43, 57)),
 ('2027-01-25', '부산광역시 부산진구', '서면 근처', (31, 45)),
 ('2027-01-27', '대전광역시 유성구', '카이스트·충남대 근처', (29, 42)),
 ('2027-01-29', '경기도 수원시 영통구', '아주대·영통 근처', (41, 56)),
]
BYNAME = {s['name']: s for s in Y.SGG.values()}

def opts(ans, wrong, seed):
    o = [ans, *wrong]; k = seed % 3
    o = o[k:] + o[:k]
    return o, o.index(ans)

def question(reg, hint, o, big=None, mark=None):
    im, d = Y.canvas(FOOT)
    Y.ctext(d, 300, '월세 맞히기', Y.F(Y.FB, 70), Y.YEL)
    Y.ctext(d, 430, f'{reg} 원룸 월세', Y.F(Y.FB, 96), Y.WHT)
    Y.ctext(d, 560, f'({hint})', Y.F(Y.FBD, 48), Y.GRY)
    for i, v in enumerate(o):
        y = 720 + i * 210; sel = mark is not None and i == mark
        col = (40, 160, 100) if sel else (34, 46, 76)
        d.rounded_rectangle((150, y, 930, y + 170), 34, fill=col)
        d.text((210 * 1, y + 40), '①②③'[i], font=Y.F(Y.FB, 80), fill=Y.YEL)
        d.text((360, y + 30), f'{v}만원', font=Y.F(Y.FB, 96), fill=Y.WHT)
    if big:
        d.ellipse((420, 1390, 660, 1630), fill=Y.ORG)
        f = Y.F(Y.FB, 150); w = d.textlength(big, font=f); d.text((540 - w / 2, 1408), big, font=f, fill=Y.WHT)
    return im

def scenes(i, q):
    date, name, hint, wrong = q
    s = BYNAME[name]; reg = Y.short_region(s['code']); ans = s['m1']
    o, k = opts(ans, wrong, i)
    sc = [(question(reg, hint, o), 2.0)]
    for n in '321': sc.append((question(reg, hint, o, big=n), 0.7))
    sc.append((question(reg, hint, o, mark=k), 1.6))
    im, d = Y.canvas(FOOT)
    Y.ctext(d, 520, f'정답 {"①②③"[k]}', Y.F(Y.FBD, 80), Y.GRY)
    Y.ctext(d, 650, f'{ans}만원', Y.F(Y.FB, 240), Y.YEL)
    if s['code'].startswith('11'):
        r = [x['code'] for x in SEOUL].index(s['code']) + 1
        line = '서울 25개 구 중 가장 비싸요' if r == 1 else ('서울 25개 구 중 가장 싸요' if r == 25 else f'서울 25개 구 중 {r}번째로 비싸요')
    else:
        line = f'서울 전체 {SEOUL_MED}만원보다 {SEOUL_MED - ans}만원 낮아요'
    Y.ctext(d, 960, line, Y.F(Y.FBD, 62), Y.WHT); sc.append((im, 2.4))
    im, d = Y.canvas(FOOT)
    Y.ctext(d, 560, '맞히셨나요?', Y.F(Y.FB, 110), Y.WHT)
    Y.ctext(d, 740, '다음 문제 동네를', Y.F(Y.FBD, 70), Y.GRY)
    Y.ctext(d, 840, '댓글로 남겨 주세요', Y.F(Y.FBD, 70), Y.GRY)
    Y.ctext(d, 1060, '우리 동네 시세 · 이 방 비싼지', Y.F(Y.FBD, 54), Y.WHT)
    Y.ctext(d, 1150, 'wolsegak.com', Y.F(Y.FB, 84), Y.BLU)
    sc.append((im, 2.2))
    return sc, dict(date=date, region=reg, hint=hint, answer=ans, options=o, correct=k + 1, rank_line=line)

if __name__ == '__main__':
    stills = '--stills' in sys.argv; man = []
    for i, q in enumerate(Q):
        n = i + 1; sc, meta = scenes(i, q)
        if stills:
            for j, (im, _) in enumerate(sc): im.resize((270, 480)).save(f'/tmp/tq_{n}_{j}.png')
        else:
            meta['dur'] = Y.encode(sc, os.path.join(OUT, f'tt_{n:02d}.mp4'))
        meta['num'] = n; man.append(meta); print(n, meta['region'], meta['answer'], meta['options'], flush=True)
    if not stills: json.dump(man, open(os.path.join(Y.ROOT, 'scripts', 'tt_quiz.json'), 'w'), ensure_ascii=False, indent=1)
