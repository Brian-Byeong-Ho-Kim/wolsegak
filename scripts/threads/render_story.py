#!/usr/bin/env python3
"""스레드 「작은 방 일기」 스토리 이미지 (1080x1350). 장면 아이콘 + 한 줄 장면 문장."""
import json, sys
from PIL import Image, ImageDraw, ImageFont

S = 2  # 2배로 그린 뒤 줄여 선을 부드럽게
W, H = 1080 * S, 1350 * S
SERIF = '/tmp/fnt/gowun-batang-korean-700.ttf'
SERIF_R = '/tmp/fnt/gowun-batang-korean-400.ttf'
PEN = '/tmp/fnt/nanum-pen-script-korean-400.ttf'
INK = (44, 40, 52)

PAL = {  # 배경, 그림 채움, 강조
    'night': ((34, 42, 74), (246, 236, 214), (247, 200, 90)),
    'dawn': ((250, 226, 210), (255, 250, 242), (233, 110, 90)),
    'mint': ((214, 236, 226), (255, 255, 250), (52, 140, 112)),
    'sand': ((243, 232, 210), (255, 252, 244), (200, 120, 60)),
    'sky': ((216, 230, 246), (255, 255, 255), (70, 120, 200)),
    'rose': ((246, 222, 226), (255, 250, 250), (200, 80, 110)),
}

def F(p, s): return ImageFont.truetype(p, s * S)

def lw(n): return int(n * S)

def R(d, box, r, **k): d.rounded_rectangle([v * S for v in box], r * S, **k)

def E(d, box, **k): d.ellipse([v * S for v in box], **k)

def L(d, pts, w, fill): d.line([(x * S, y * S) for x, y in pts], fill=fill, width=lw(w), joint='curve')

def P(d, pts, **k): d.polygon([(x * S, y * S) for x, y in pts], **k)

# ---- 장면 아이콘: 가운데(540, 520) 근처, 지름 약 560 ----
def ic_window(d, f, a, bg):
    R(d, (300, 260, 780, 760), 26, fill=f, outline=INK, width=lw(8))
    R(d, (330, 290, 750, 730), 14, fill=bg)
    E(d, (560, 330, 680, 450), fill=a); E(d, (590, 315, 700, 425), fill=bg)
    for x, y in ((390, 380), (450, 560), (650, 620), (420, 660)): E(d, (x, y, x + 10, y + 10), fill=f)
    L(d, [(540, 290), (540, 730)], 8, INK); L(d, [(330, 510), (750, 510)], 8, INK)
    R(d, (270, 760, 810, 800), 12, fill=f, outline=INK, width=lw(8))

def ic_key(d, f, a, bg):
    E(d, (300, 380, 520, 600), fill=a, outline=INK, width=lw(9)); E(d, (370, 450, 450, 530), fill=bg, outline=INK, width=lw(7))
    R(d, (510, 470, 800, 510), 14, fill=f, outline=INK, width=lw(8))
    R(d, (700, 505, 730, 580), 8, fill=f, outline=INK, width=lw(7)); R(d, (750, 505, 780, 560), 8, fill=f, outline=INK, width=lw(7))
    R(d, (420, 640, 660, 700), 18, fill=f, outline=INK, width=lw(7))

def ic_alley(d, f, a, bg):
    R(d, (240, 300, 420, 780), 10, fill=f, outline=INK, width=lw(8)); R(d, (660, 340, 840, 780), 10, fill=f, outline=INK, width=lw(8))
    for y in (360, 460, 560): R(d, (280, y, 380, y + 60), 6, fill=a); R(d, (700, y + 30, 800, y + 90), 6, fill=bg, outline=INK, width=lw(5))
    L(d, [(540, 300), (540, 470)], 8, INK); E(d, (500, 260, 580, 320), fill=a, outline=INK, width=lw(7))
    P(d, [(420, 780), (660, 780), (600, 520), (480, 520)], fill=(*a, ))
    L(d, [(200, 790), (880, 790)], 8, INK)

def ic_phone(d, f, a, bg):
    R(d, (380, 240, 700, 800), 44, fill=f, outline=INK, width=lw(9)); R(d, (410, 300, 670, 720), 16, fill=bg)
    R(d, (430, 340, 640, 420), 20, fill=f); R(d, (460, 450, 650, 520), 20, fill=a)
    R(d, (430, 550, 600, 610), 20, fill=f); E(d, (515, 745, 565, 775), fill=INK)
    P(d, [(720, 300), (860, 260), (830, 400)], fill=a, outline=INK)
    d.text((780 * S, 300 * S), '!', font=F(SERIF, 70), fill=INK, anchor='mm')

def ic_boxes(d, f, a, bg):
    for x, y, w, h in ((250, 520, 300, 260), (530, 560, 300, 220), (360, 300, 280, 220)):
        R(d, (x, y, x + w, y + h), 10, fill=f, outline=INK, width=lw(8)); L(d, [(x, y + 60), (x + w, y + 60)], 6, INK)
        R(d, (x + w / 2 - 25, y, x + w / 2 + 25, y + 60), 4, fill=a)
    L(d, [(220, 790), (860, 790)], 8, INK)

def ic_train(d, f, a, bg):
    R(d, (280, 300, 800, 700), 60, fill=f, outline=INK, width=lw(9)); R(d, (330, 360, 750, 520), 20, fill=bg, outline=INK, width=lw(6))
    L(d, [(540, 360), (540, 520)], 6, INK); R(d, (280, 560, 800, 600), 4, fill=a)
    E(d, (350, 620, 410, 680), fill=a, outline=INK, width=lw(6)); E(d, (670, 620, 730, 680), fill=a, outline=INK, width=lw(6))
    L(d, [(330, 700), (260, 790)], 8, INK); L(d, [(750, 700), (820, 790)], 8, INK); L(d, [(200, 790), (880, 790)], 8, INK)

def ic_receipt(d, f, a, bg):
    pts = [(360, 250), (720, 250), (720, 790)] + [(720 - i * 45, 790 - (i % 2) * 30) for i in range(1, 8)] + [(360, 790)]
    P(d, pts, fill=f, outline=INK, width=lw(8))
    for i, y in enumerate((330, 400, 470, 540)): R(d, (400, y, 400 + (260 if i % 2 else 190), y + 26), 10, fill=(200, 196, 190))
    R(d, (400, 620, 680, 680), 10, fill=a)

def ic_calendar(d, f, a, bg):
    R(d, (280, 290, 800, 780), 30, fill=f, outline=INK, width=lw(9)); R(d, (280, 290, 800, 400), 30, fill=a, outline=INK, width=lw(9))
    for x in (380, 700): R(d, (x - 14, 250, x + 14, 330), 10, fill=INK)
    for r in range(3):
        for c in range(4):
            x, y = 330 + c * 115, 440 + r * 105
            R(d, (x, y, x + 80, y + 70), 10, fill=(225, 220, 212))
    E(d, (545, 545, 625, 615), outline=a, width=lw(10))

def ic_lamp(d, f, a, bg):
    P(d, [(400, 520), (520, 300), (640, 300), (700, 520)], fill=a)
    P(d, [(440, 300), (640, 300), (700, 400), (380, 400)], fill=f, outline=INK, width=lw(8))
    L(d, [(540, 400), (540, 660)], 10, INK); R(d, (440, 650, 640, 700), 16, fill=f, outline=INK, width=lw(8))
    R(d, (200, 700, 880, 740), 10, fill=f, outline=INK, width=lw(8))
    R(d, (620, 600, 800, 700), 6, fill=bg, outline=INK, width=lw(6))

def ic_doors(d, f, a, bg):
    for x, col in ((250, f), (590, a)):
        R(d, (x, 280, x + 240, 780), 12, fill=col, outline=INK, width=lw(8)); E(d, (x + 190, 520, x + 216, 546), fill=INK)
    d.text((370 * S, 220 * S), 'A', font=F(SERIF, 60), fill=INK, anchor='mm'); d.text((710 * S, 220 * S), 'B', font=F(SERIF, 60), fill=INK, anchor='mm')
    L(d, [(200, 790), (880, 790)], 8, INK)

def ic_wall(d, f, a, bg):
    R(d, (470, 260, 610, 800), 8, fill=f, outline=INK, width=lw(8))
    for y in range(300, 780, 60): L(d, [(470, y), (610, y)], 4, INK)
    for r in (60, 110, 160):
        d.arc([(410 - r) * S, (530 - r) * S, (410 + r) * S, (530 + r) * S], 135, 225, fill=a, width=lw(10))
    E(d, (690, 440, 830, 580), fill=f, outline=INK, width=lw(8)); L(d, [(730, 530), (790, 530)], 6, INK)
    E(d, (725, 480, 745, 500), fill=INK); E(d, (775, 480, 795, 500), fill=INK)

def ic_pin(d, f, a, bg):
    R(d, (220, 300, 860, 780), 20, fill=f, outline=INK, width=lw(8))
    for pts in (((220, 520), (500, 460), (860, 560)), ((420, 300), (480, 560), (440, 780))): L(d, list(pts), 18, (225, 220, 212))
    for x, y, c in ((380, 430, a), (660, 500, INK)):
        E(d, (x - 50, y - 50, x + 50, y + 50), fill=c); P(d, [(x - 40, y + 25), (x + 40, y + 25), (x, y + 110)], fill=c); E(d, (x - 18, y - 18, x + 18, y + 18), fill=f)
    L(d, [(380, 540), (660, 610)], 6, INK)

def ic_coin(d, f, a, bg):
    for i, (x, y) in enumerate(((330, 560), (450, 520), (570, 480))):
        E(d, (x, y, x + 220, y + 220), fill=a if i == 2 else f, outline=INK, width=lw(8))
    d.text((680 * S, 590 * S), '₩', font=F(SERIF, 110), fill=INK, anchor='mm')
    R(d, (300, 300, 780, 420), 24, fill=f, outline=INK, width=lw(8)); R(d, (330, 340, 600, 380), 10, fill=(225, 220, 212))

ICONS = {k[3:]: v for k, v in globals().items() if k.startswith('ic_')}

def wrap(d, text, font, maxw):
    out = []
    for para in text.split('\n'):
        cur = ''
        for w in para.split(' '):
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=font) <= maxw: cur = t
            else: out.append(cur); cur = w
        out.append(cur)
    return out

def render(ep, path):
    bg, f, a = PAL[ep['pal']]
    im = Image.new('RGB', (W, H), bg); d = ImageDraw.Draw(im)
    dark = sum(bg) < 300; txt = (246, 240, 228) if dark else INK; sub = (190, 196, 214) if dark else (120, 112, 104)
    d.text((80 * S, 80 * S), f"작은 방 일기 #{ep['no']}", font=F(PEN, 52), fill=a)
    d.text((1000 * S, 92 * S), ep['who'], font=F(SERIF_R, 28), fill=sub, anchor='ra')
    ICONS[ep['icon']](d, f, a, bg)
    fnt = F(SERIF, 54); lines = wrap(d, ep['line'], fnt, 900 * S)
    y = 900 * S
    for ln in lines:
        d.text((540 * S, y), ln, font=fnt, fill=txt, anchor='ma'); y += int(78 * S)
    d.text((540 * S, 1262 * S), '이야기는 지어낸 장면 · 숫자는 국토교통부 실거래(참고용) · 월세각', font=F(SERIF_R, 24), fill=sub, anchor='ma')
    im.resize((1080, 1350), Image.LANCZOS).save(path, quality=92)

if __name__ == '__main__':
    eps = json.load(open(sys.argv[1]))
    for ep in eps:
        render(ep, f"public/promo/threads/st_{ep['no']:02d}.jpg"); print(ep['no'])
