"""Cut the five-puck shop sheets (snap-kit.mjs: snap-pucks2-player / snap-pucks2-npc,
ui-todo PK-01/02: neon, gold, ruby, emerald, galaxy) into round top-down pucks,
`public/images/snap/pucks/<skin>-<side>.webp`. The six-puck sheets of the first
batch use scripts/art/cut-pucks.py; this is its copy for five discs a sheet.

Gemini paints the discs a little tilted: an elliptical top face over a sliver
of side wall. Pucks spin on the board, so only the face is kept: an ellipse is
fitted to each blob's upper outline, the face is stretched back into a circle,
masked round, and given an even ink rim (the painting's own outline colour).

    python scripts/art/cut-pucks2.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SKINS = ['classic', 'neon', 'gold', 'ruby', 'emerald', 'galaxy']
SRC = 'art-sheets/painted/snap-kit/snap-pucks-{side}.jpg'
OUT = 'public/images/snap/pucks/{skin}-{side}.webp'
SIZE = 256
INK = (43, 26, 16)


def blobs(im):
    ground = im[4:24, 4:24].reshape(-1, 3).mean(0)
    fg = np.sqrt(((im - ground) ** 2).sum(-1)) > 90
    fg = ndimage.binary_opening(fg, iterations=2)
    fg = ndimage.binary_fill_holes(fg)
    lab, n = ndimage.label(fg)
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    keep = np.argsort(sizes)[::-1][:N] + 1
    objs = ndimage.find_objects(lab)
    out = [(objs[i - 1], lab == i) for i in keep]
    rows = sorted(out, key=lambda o: o[0][0].start)
    top, bottom = sorted(rows[:3], key=lambda o: o[0][1].start), sorted(rows[3:], key=lambda o: o[0][1].start)
    return top + bottom


def face(im, sl, mask):
    y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
    a = (x1 - x0) / 2
    cx = (x0 + x1) / 2
    xs, ys = [], []
    for x in range(int(cx - a * 0.8), int(cx + a * 0.8)):
        col = np.where(mask[y0:y1, x])[0]
        if len(col):
            xs.append(x)
            ys.append(y0 + col[0])
    u = (np.array(xs) - cx) / a
    s = np.sqrt(np.clip(1 - u * u, 0, 1))
    # y_top = cy - b * s: least squares in (cy, b)
    A = np.stack([np.ones_like(s), -s], 1)
    cy, b = np.linalg.lstsq(A, np.array(ys, float), rcond=None)[0]
    return cx, cy, a, b


def main():
    os.makedirs('public/images/snap/pucks', exist_ok=True)
    for side in ['player', 'npc']:
        src = Image.open(SRC.format(side=side)).convert('RGB')
        im = np.array(src).astype(float)
        for skin, (sl, mask) in zip(SKINS, blobs(im)):
            cx, cy, a, b = face(im, sl, mask)
            k = 4  # work at 4x the output, then downsample: a clean round edge
            big = SIZE * k
            disc = src.crop((round(cx - a), round(cy - b), round(cx + a), round(cy + b))).resize((big, big), Image.LANCZOS)
            alpha = Image.new('L', (big, big), 0)
            ImageDraw.Draw(alpha).ellipse((k, k, big - k, big - k), fill=255)
            disc.putalpha(alpha)
            ring = Image.new('RGBA', (big, big), (0, 0, 0, 0))
            w = round(big * 0.022)
            ImageDraw.Draw(ring).ellipse((k, k, big - k, big - k), outline=INK + (255,), width=w)
            disc = Image.alpha_composite(disc, ring).resize((SIZE, SIZE), Image.LANCZOS)
            out = OUT.format(skin=skin, side=side)
            disc.save(out, quality=90, method=6)
            print(f'{out}  face {2 * a:.0f}x{2 * b:.0f} px (squash {b / a:.3f})  {os.path.getsize(out) // 1024} kB')



import shutil, time
N = 5
SKINS = ['neon', 'gold', 'ruby', 'emerald', 'galaxy']
SRC = 'art-sheets/painted/snap-kit/snap-pucks2-{side}.jpg'
_save = Image.Image.save
def _backup_save(self, fp, *a, **k):
    if isinstance(fp, str) and os.path.exists(fp):
        os.makedirs('art-sheets/painted/replaced', exist_ok=True)
        stem = os.path.basename(fp).rsplit('.', 1)[0]
        shutil.copy2(fp, f'art-sheets/painted/replaced/{stem}.{int(time.time()*1000)}.webp')
    return _save(self, fp, *a, **k)
Image.Image.save = _backup_save
main()
