# 영웅 흉상 26장을 26px 목록에서 구별되게 색만 보정한다. 다시 그리지 않는다.
#   python tools/thumb-tint.py          ← 보정해서 art/heroes/에 덮어쓴다
#   python tools/thumb-tint.py --undo   ← art/_orig/heroes/의 원본으로 되돌린다
#   python tools/thumb-tint.py --max 0.5  ← 물들임 최대 강도 (기본 0.55)
#
# 얼굴 한가운데는 거의 건드리지 않고 배경과 가장자리에만 그 겨레의 색을 입힌다.
# 26px로 줄이면 배경이 평균색을 좌우하므로 목록에서 구별되고, 112px에서는
# 얼굴이 원래 살빛을 지켜 어색해지지 않는다. 목표값은 tools/thumb-check.py의 TARGET.
import os, sys, colorsys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
os.chdir(ROOT)
ORIG, DEST = 'art/_orig/heroes', 'art/heroes'

ns = {}
exec(open('tools/thumb-check.py', encoding='utf-8').read().split('rows, missing = []')[0]
     .replace('os.chdir(', 'pass  # ('), ns)
TARGET, hue_gap = ns['TARGET'], ns['hue_gap']

if '--undo' in sys.argv:
    for k, *_ in TARGET:
        p = f'{ORIG}/{k}.webp'
        if os.path.exists(p): Image.open(p).save(f'{DEST}/{k}.webp', 'WEBP', quality=82, method=5)
    print('원본으로 되돌렸습니다.'); raise SystemExit

MAXS = 0.55
if '--max' in sys.argv: MAXS = float(sys.argv[sys.argv.index('--max') + 1])

def mask_for(h, w):
    """얼굴(가운데 위쪽)은 0에 가깝고 바깥으로 갈수록 1. 배경만 물들이기 위한 가중치."""
    yy, xx = np.mgrid[0:h, 0:w]
    cx, cy = w / 2, h * 0.40
    rx, ry = w * 0.34, h * 0.42          # 이 타원 안은 얼굴로 본다
    d = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    m = np.clip((d - 0.75) / 0.85, 0, 1) ** 1.1   # 타원 밖부터 서서히 1로
    return m

def tint(arr, mask, hue_deg, strength, bright):
    """명암은 지키고 색만 입힌다(luminosity blend). mask가 큰 곳일수록 세게."""
    r, g, b = colorsys.hls_to_rgb(hue_deg / 360, 0.5, 1.0)
    lum = arr @ np.array([0.299, 0.587, 0.114])
    colored = lum[..., None] * np.array([r, g, b]) * 2.0
    w = (mask * strength)[..., None]
    out = arr * (1 - w) + np.clip(colored, 0, 1) * w
    return np.clip(out * bright, 0, 1)

def stat26(arr):
    im = Image.fromarray((arr * 255).astype('uint8'))
    s = np.asarray(im.resize((26, 26), Image.LANCZOS), dtype=float) / 255
    r, g, b = s.reshape(-1, 3).mean(0)
    h, l, _ = colorsys.rgb_to_hls(r, g, b)
    return h * 360, l * 255

print(f"{'겨레':<14}{'색조':>14}{'밝기':>12}  물들임")
cache, off = {}, 0
for key, name, th, tl in TARGET:
    p = f'{ORIG}/{key}.webp'
    if not os.path.exists(p): print(f'{name}: 원본 없음'); continue
    src = np.asarray(Image.open(p).convert('RGB'), dtype=float) / 255
    hh, ww = src.shape[:2]
    mask = cache.setdefault((hh, ww), mask_for(hh, ww))
    best, best_err = None, 1e9
    for strength in np.arange(0, MAXS + 0.001, MAXS / 8):
        base = tint(src, mask, th, strength, 1.0)
        _, l0 = stat26(base)
        bright = 1.0 if l0 <= 0 else float(np.clip(tl / l0, 0.55, 1.75))
        out = np.clip(base * bright, 0, 1)
        h, l = stat26(out)
        err = hue_gap(h, th) / 25 + abs(l - tl) / 30
        if err < best_err: best_err, best = err, (out, float(strength), h, l)
    out, strength, h, l = best
    Image.fromarray((out * 255).astype('uint8')).save(f'{DEST}/{key}.webp', 'WEBP', quality=82, method=5)
    ok = hue_gap(h, th) <= 25 and abs(l - tl) <= 30
    if not ok: off += 1
    print(f"{name:<14}{int(h):4d}°(목표{th:4d}°){int(l):5d}(목표{tl:4d})  {strength:.0%} {'맞음' if ok else '빗나감'}")
print(f'\n빗나간 것 {off} / {len(TARGET)} · 물들임 최대 {MAXS:.0%}')
print('python tools/thumb-check.py 로 확인하세요.')
