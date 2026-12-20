# Make painted board tiles wrap exactly (TILE-01, owner 2026-12-20).
#
#   python scripts/art/seamless-tiles.py public/images/snap/boards/*-light.webp public/images/snap/boards/*-dark.webp
#
# A painter never gets the wrap exact. Each tile is blended with a copy of
# itself rolled by half its size: the rolled copy's edges are neighbours in the
# original (continuous across the wrap), and the original covers the rolled
# copy's seam in the middle. A smooth weight (1 in the middle, 0 at the edges)
# mixes the two, so the result repeats with no visible seam on any edge.
# The original is kept once in art-sheets/tiles-orig/ (git-ignored, never shipped).
import sys, os
import numpy as np
from PIL import Image


def seamless(im: Image.Image) -> Image.Image:
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    h, w = a.shape[:2]
    rolled = np.roll(np.roll(a, h // 2, axis=0), w // 2, axis=1)
    # 1 in the middle, 0 at the edges: a smooth cosine bump per axis
    wy = 0.5 - 0.5 * np.cos(np.linspace(0, 2 * np.pi, h))
    wx = 0.5 - 0.5 * np.cos(np.linspace(0, 2 * np.pi, w))
    wgt = np.sqrt(np.outer(wy, wx))[..., None]
    out = a * wgt + rolled * (1 - wgt)
    return Image.fromarray(out.round().clip(0, 255).astype(np.uint8), 'RGB')


def edge_jump(im: Image.Image) -> float:
    """Mean colour step across the wrap (left/right and top/bottom), 0-255."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    return float((np.abs(a[:, 0] - a[:, -1]).mean() + np.abs(a[0] - a[-1]).mean()) / 2)


if __name__ == '__main__':
    for path in sys.argv[1:]:
        os.makedirs('art-sheets/tiles-orig', exist_ok=True)
        orig = os.path.join('art-sheets/tiles-orig', os.path.basename(path))
        src = Image.open(orig if os.path.exists(orig) else path)
        if not os.path.exists(orig):
            src.save(orig, lossless=True)
        out = seamless(src)
        out.save(path, quality=92)
        print(f'{os.path.basename(path)}: wrap step {edge_jump(src):.1f} -> {edge_jump(out):.1f}')
