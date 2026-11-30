# 영웅 흉상이 26px에서도 서로 구별되는지 재고, 눈으로 볼 시트를 만든다.
#   python tools/thumb-check.py   →  art/qa/26px-점검.png + 합격/불합격 표
#
# 사람 눈으로 "좋아 보인다"는 믿을 수 없다. 얼굴이 화면을 많이 차지하면
# 평균 색이 늘 주황으로 쏠려, 배경을 바꿔도 26px에서는 다 비슷해 보인다.
# 그래서 색조(hue)와 밝기를 숫자로 재어 목표에 닿았는지 본다.
import os, colorsys
from PIL import Image, ImageDraw, ImageFont, ImageStat

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

def slug(n):
    out = []
    for c in n:
        if c.isascii() and c.isalnum(): out.append(c.lower())
        elif c.isspace(): out.append('-')
        else: out.append('u%x' % ord(c))
    s = ''.join(out)
    while '--' in s: s = s.replace('--', '-')
    return s

# (파일이름, 보일 이름, 목표 색조°, 목표 밝기 0~255)
TARGET = [
    ('horde',  '전쟁(오크)',      80,  45), ('delver', '산(드워프)',      15,  70),
    ('gnome',  '재주(노움)',      25,  95), ('kin',    '들판(인간)',      35, 130),
    ('hearth', '작은이(하플링)',  50, 150), ('sylvan', '숲(엘프)',       100, 110),
    ('tide',   '물가(인어)',     190, 110), ('sky',    '하늘',           205, 140),
    ('giant',  '거인',           215, 120), ('grave',  '무덤',           320,  50),
    ('shade',  '그늘(다크엘프)', 280,  60),
    (slug('고블린'),      '고블린',      110,  85), (slug('홉고블린'),    '홉고블린',      5,  65),
    (slug('코볼트'),      '코볼트',       30, 100), (slug('도마뱀 인간'), '도마뱀 인간', 150,  75),
    (slug('뱀 인간'),     '뱀 인간',      45, 125), (slug('켄타우로스'),  '켄타우로스',   60, 115),
    (slug('미노타우로스'), '미노타우로스', 350,  55), (slug('외눈 거인'),  '외눈 거인',    20, 105),
    (slug('서리 거인'),   '서리 거인',   200, 180), (slug('하피'),        '하피',        230,  95),
    (slug('사티로스'),    '사티로스',     90,  70), (slug('숲 요정'),     '숲 요정',     130, 140),
    (slug('늑대 인간'),   '늑대 인간',   250,  60), (slug('거미 족'),     '거미 족',     300,  40),
    (slug('인어'),        '인어',        175, 155),
]

def hue_gap(a, b):
    d = abs(a - b) % 360
    return min(d, 360 - d)

def measure(key):
    im = Image.open(f'art/heroes/{key}.webp').convert('RGB').resize((26, 26), Image.LANCZOS)
    r, g, b = [v / 255 for v in ImageStat.Stat(im).mean[:3]]
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    return int(h * 360), int(l * 255), int(s * 100)

rows, missing = [], []
for key, name, th, tl in TARGET:
    if not os.path.exists(f'art/heroes/{key}.webp'): missing.append(name); continue
    h, l, s = measure(key)
    rows.append(dict(key=key, name=name, h=h, l=l, s=s, th=th, tl=tl))

# 1) 목표에 닿았나 — 색조 ±25°, 밝기 ±30 안이면 합격
print(f"{'겨레':<14}{'색조':>10}{'밝기':>12}   판정")
off = 0
for r in rows:
    dh, dl = hue_gap(r['h'], r['th']), r['l'] - r['tl']
    ok = dh <= 25 and abs(dl) <= 30
    if not ok: off += 1
    print(f"{r['name']:<14}{r['h']:4d}° (목표{r['th']:4d}°){r['l']:5d} (목표{r['tl']:4d})   {'맞음' if ok else '빗나감'}")

# 2) 서로 너무 가까운 짝 — 색조 25° 안 + 밝기 35 안이면 26px에서 섞인다
clash = []
for i in range(len(rows)):
    for j in range(i + 1, len(rows)):
        a, b = rows[i], rows[j]
        if hue_gap(a['h'], b['h']) <= 25 and abs(a['l'] - b['l']) <= 35:
            clash.append((a['name'], b['name']))

print()
print(f'목표에서 빗나간 것: {off} / {len(rows)}')
print(f'서로 섞이는 짝: {len(clash)}')
for a, b in clash[:40]: print(f'  · {a} ↔ {b}')
if missing: print('없는 그림:', ', '.join(missing))
print()
print('합격 기준: 빗나간 것 0, 섞이는 짝 0')

# 3) 눈으로 볼 시트
def fnt(sz):
    for p in ['C:/Windows/Fonts/malgunbd.ttf', 'C:/Windows/Fonts/malgun.ttf']:
        if os.path.exists(p): return ImageFont.truetype(p, sz)
    return ImageFont.load_default()

f, ft = fnt(13), fnt(17)
C, CW, RH = 7, 150, 34
nrows = (len(rows) + C - 1) // C
im = Image.new('RGB', (C * CW + 20, nrows * RH + 56), (14, 18, 28))
d = ImageDraw.Draw(im)
d.text((10, 8), '백과 목록에서 보이는 크기 (26px) — 서로 구별되는가?', font=ft, fill=(226, 200, 140))
for i, r in enumerate(rows):
    rr, c = divmod(i, C)
    x, y = 10 + c * CW, 38 + rr * RH
    im.paste(Image.open(f"art/heroes/{r['key']}.webp").convert('RGB').resize((26, 26), Image.LANCZOS), (x, y))
    bad = hue_gap(r['h'], r['th']) > 25 or abs(r['l'] - r['tl']) > 30
    d.text((x + 32, y + 6), r['name'], font=f, fill=(230, 150, 150) if bad else (210, 210, 210))
os.makedirs('art/qa', exist_ok=True)
im.save('art/qa/26px-점검.png')
print('시트: art/qa/26px-점검.png  (붉은 이름이 빗나간 것)')
