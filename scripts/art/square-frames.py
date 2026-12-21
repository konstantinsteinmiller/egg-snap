"""Square the themed board frames (BD-01..06) for the board renderer.

The renderer draws a painted frame from ONE border share on all four sides of
a square picture (corners at one scale, each edge repeated from its middle).
The painted returns are a few pixels off: bands of 91-135 px and openings up
to 21 px from square. This pads every side outward (transparent) to the widest
band, then repeats the picture's middle rows or columns (plain bar sections)
until the opening is square. Nothing painted is cut or stretched. Idempotent;
prints each frame's border and overhang shares for `BOARD_SKINS`.

    python scripts/art/square-frames.py [theme ...]
"""
import sys
import numpy as np
from PIL import Image

THEMES = sys.argv[1:] or ['elven', 'wild', 'dark', 'high', 'steam', 'stone']


def bounds(a):
    h, w = a.shape
    cy, cx = h // 2, w // 2
    row, col = a[cy], a[:, cx]
    l = cx
    while l > 0 and row[l] < 128: l -= 1
    r = cx
    while r < w - 1 and row[r] < 128: r += 1
    t = cy
    while t > 0 and col[t] < 128: t -= 1
    b = cy
    while b < h - 1 and col[b] < 128: b += 1
    ys, xs = np.where(a > 16)
    return (l + 1, t + 1, r, b), (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)


def grow(px, axis, at, n):
    """Insert n copies of the slice around `at` (mirrored, so it wraps cleanly)."""
    if n <= 0: return px
    src = np.take(px, range(at - n // 2 - 1, at + (n + 1) // 2 - 1), axis=axis)
    src = np.flip(src, axis=axis)
    return np.concatenate([np.take(px, range(0, at), axis=axis), src, np.take(px, range(at, px.shape[axis]), axis=axis)], axis=axis)


for theme in THEMES:
    path = f'public/images/snap/boards/{theme}-frame.webp'
    px = np.array(Image.open(path).convert('RGBA'))
    (ol, ot, orr, ob), (xl, yt, xr, yb) = bounds(px[:, :, 3])
    px = px[yt:yb, xl:xr]  # trim to the painting
    ml, mt, mr, mb = ol - xl, ot - yt, xr - orr, yb - ob
    band = max(ml, mt, mr, mb)
    px = np.pad(px, ((band - mt, band - mb), (band - ml, band - mr), (0, 0)))
    ow, oh = px.shape[1] - 2 * band, px.shape[0] - 2 * band
    side = max(ow, oh)
    px = grow(px, 0, px.shape[0] // 2, side - oh)
    px = grow(px, 1, px.shape[1] // 2, side - ow)
    assert px.shape[0] == px.shape[1] == side + 2 * band, px.shape
    Image.fromarray(px).save(path, 'WEBP', quality=90, method=6)
    size = px.shape[0]
    print(f"{theme}: {size}x{size}  border {band / size:.3f}  overhang {(band - min(ml, mt, mr, mb)) / band:.3f}")
