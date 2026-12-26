"""Ship the Egg Snap promotion set (owner pick 2026-12-20): the close-up Flick
covers (cover-flick3-*) with the logo A + eggshell lockup, at every size the
portal submissions use, into src/assets/promotion/ (+ gamemonetize/).

    python scripts/art/ship-covers.py [--out src/assets/promotion] [--scene flick3]
    python scripts/art/ship-covers.py --scene knight --out src/assets/promotion/hero

Sources: the 4x Real-ESRGAN upscales in art-sheets/painted/snap-covers/up/.
Landscape sizes come from the landscape painting, portrait and square ones
from the portrait painting (the landscape close-up is too wide for a square).
The logo sits bottom-right (landscape, square) or bottom-centre (portrait),
never top-left (CrazyGames badges sit there).
"""
import argparse
import importlib.util
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
spec = importlib.util.spec_from_file_location('cc', os.path.join(ROOT, 'scripts', 'art', 'compose-covers.py'))
cc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cc)

UP = os.path.join(ROOT, 'art-sheets', 'painted', 'snap-covers', 'up')
# name -> (w, h, formats). Names and sizes as the submissions already use them.
CLEAN = {
    '1024x1024': (1024, 1024, ['png']),
    '1080x1920': (1080, 1920, ['jpg', 'webp']),
    '1360x850': (1360, 850, ['jpg']),
    '1920x1080': (1920, 1080, ['jpg', 'webp']),
    '512x512': (512, 512, ['jpg', 'webp']),
    '600x600': (600, 600, ['jpg', 'webp']),
    '628x628': (628, 628, ['jpg', 'webp']),
    '728x90': (1365, 768, ['jpg']),  # the old set's file of this name is 1365x768
    '800x1200': (800, 1200, ['jpg', 'webp']),
    '800x800': (800, 800, ['jpg', 'webp']),
}
LOGO = {
    '1080x1920': (1080, 1920, ['jpg']),
    '1920x1080': (1920, 1080, ['webp']),
    '512x340': (512, 340, ['jpg']),
    '512x384': (512, 384, ['jpg']),
    '512x512': (512, 512, ['jpg']),
    '628x628': (628, 628, ['jpg']),
    '800x1200': (800, 1200, ['webp']),
    '800x800': (800, 800, ['webp']),
}
GAMEMONETIZE = {
    '1280x550': (1280, 550), '1280x720': (1280, 720), '200x120': (200, 120),
    '512x340': (512, 340), '512x384': (512, 384), '512x512': (512, 512),
}


# Where the crops look, by painting: squares and thin banners (share of the height).
FOCUS = {'knight': (0.355, 0.41)}


def frame(src, w, h):
    a = w / h
    square_y, banner_y = src.get('focus', (0.42, 0.5))
    # Squares and portraits: the portrait painting,
    # whose heroes span its full width; the landscape close-up would lose them.
    if a >= 1.3:
        # 4:3 cards keep the egg's face whole and lose a little of the puck.
        fx = 0.5 if a >= 1.6 else 0.56
        return cc.cover_crop(src['land'], w, h, focus_x=fx, focus_y=banner_y if a > 3 else 0.5), 'land'
    if a <= 0.8:
        return cc.cover_crop(src['port'], w, h, focus_x=0.5, focus_y=0.45), 'port'
    return cc.cover_crop(src['port'], w, h, focus_x=0.5, focus_y=square_y), 'square'


def with_logo(img, kind, lockup):
    w, h = img.size
    if w / h > 3:  # a banner: the logo fills the height on the right
        return cc.place_logo(img, lockup, 0.9, 'br')
    share = {'land': 0.42, 'square': 0.36, 'port': 0.34}[kind]
    return cc.place_logo(img, lockup, share, 'bc' if kind == 'port' else 'br')


def save(img, path, fmt):
    img = img.convert('RGB')
    if fmt == 'png':
        img.save(path, optimize=True)
    elif fmt == 'webp':
        img.save(path, quality=90, method=6)
    else:
        img.save(path, quality=90, optimize=True, progressive=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'src', 'assets', 'promotion'))
    ap.add_argument('--scene', default='flick3', help='the painting: cover-<scene>-land / -port')
    args = ap.parse_args()
    src = {k: Image.open(os.path.join(UP, f'cover-{args.scene}-{k}.png')).convert('RGB') for k in ('land', 'port')}
    src['focus'] = FOCUS.get(args.scene, (0.42, 0.5))
    lockup = cc.build_lockup()
    gm = os.path.join(args.out, 'gamemonetize')
    os.makedirs(gm, exist_ok=True)
    n = 0
    for name, (w, h, fmts) in CLEAN.items():
        img, _ = frame(src, w, h)
        for f in fmts:
            save(img, os.path.join(args.out, f'cover_{name}.{f}'), f); n += 1
    for name, (w, h, fmts) in LOGO.items():
        img, kind = frame(src, w, h)
        img = with_logo(img, kind, lockup)
        for f in fmts:
            save(img, os.path.join(args.out, f'cover-logo_{name}.{f}'), f); n += 1
    banner, _ = frame(src, 728, 90)
    save(with_logo(banner, 'land', lockup), os.path.join(args.out, '728x90.jpg'), 'jpg'); n += 1
    for name, (w, h) in GAMEMONETIZE.items():
        img, kind = frame(src, w, h)
        save(with_logo(img, kind, lockup), os.path.join(gm, f'cover-logo_{name}.jpg'), 'jpg'); n += 1
    print(f'{n} files -> {args.out}')


if __name__ == '__main__':
    main()
