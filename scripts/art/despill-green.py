"""Remove the green fringe a green-ground sheet leaves on its cut-outs.

cut-magenta.mjs despills magenta only. Sheets painted on green (#00FF00, used
when the pieces themselves are pink or violet) keep a bright green rim on
their outline. Near the edge (within a few px of transparency), any pixel
much greener than its red and blue is pulled back to a neutral dark ink, and
faint green halo pixels are dropped.

    python scripts/art/despill-green.py public/images/snap/eggs/*.webp
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

EDGE_PX = 4

for path in sys.argv[1:]:
    im = Image.open(path).convert('RGBA')
    a = np.array(im).astype(np.int32)
    rgb, al = a[..., :3], a[..., 3]
    near = ndimage.binary_dilation(al < 200, iterations=EDGE_PX) & (al > 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    spill = g - np.maximum(r, b)
    hit = near & (spill > 28)
    # faint halo: mostly transparent and green -> gone
    a[..., 3] = np.where(hit & (al < 110), 0, al)
    # the rest: take the green excess out (keeps the ink line, loses the tint)
    a[..., 1] = np.where(hit, np.maximum(r, b) + np.minimum(spill, 28) // 4, g)
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(path, 'WEBP', quality=90, method=6)
    print(f'{path}: {int(hit.sum())} px')
