"""Recolour one painted piece into its flavour siblings by hue rotation.

The gumdrop sheet came back with three of four flavours painted side-on; the
top-down lime is recoloured into the others so all four read as one set.

    python scripts/art/hue-variants.py <src.webp> <dst.webp>=<hue degrees>[,<sat x>] ...
"""
import sys
import numpy as np
from PIL import Image

src = Image.open(sys.argv[1]).convert('RGBA')
for spec in sys.argv[2:]:
    dst, args = spec.split('=')
    parts = [float(v) for v in args.split(',')]
    hue, sat = parts[0], (parts[1] if len(parts) > 1 else 1.0)
    rgb = src.convert('RGB').convert('HSV')
    h, s, v = [np.array(c).astype(np.int32) for c in rgb.split()]
    # rotate only coloured pixels; the dark ink outline (low saturation) stays
    coloured = s > 40
    h = np.where(coloured, (h + int(hue / 360 * 255)) % 256, h)
    s = np.where(coloured, np.clip(s * sat, 0, 255), s)
    out = Image.merge('HSV', [Image.fromarray(c.astype(np.uint8)) for c in (h, s, v)]).convert('RGB')
    out.putalpha(src.getchannel('A'))
    out.save(dst, 'WEBP', quality=90, method=6)
    print(dst)
