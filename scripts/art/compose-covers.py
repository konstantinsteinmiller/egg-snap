"""#base-121: compose Snap Duel Masters portal covers from the painted key art
(scripts/art/jobs/snap-covers.mjs) and the painted logo (take A or B).

    python scripts/art/compose-covers.py [--out reports/covers-121/img]

For every scene (flick, boss, duel) and logo take (a, b) it writes the three
CrazyGames sizes, 1920x1080 / 800x1200 / 800x800, with and without the logo:
landscape and square crop from the landscape painting, portrait from the
portrait painting. The logo sits bottom-right on landscape/square and
bottom-centre on portrait, never top-left (CrazyGames badges sit there), with
a soft warm shadow under it so it reads on any wood.

Upscale first (free, local): realesrgan-ncnn-vulkan -n realesrgan-x4plus on
every painting into art-sheets/painted/snap-covers/up/<name>.png.
"""
import argparse
import os
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PAINT = os.path.join(ROOT, 'art-sheets', 'painted', 'snap-covers')
LOGOS = {
    'a': os.path.join(ROOT, 'scripts', 'logo', 'painted', 'logo-a.webp'),
    'b': os.path.join(ROOT, 'art-sheets', 'painted', 'snap-logo', 'cut', 'logo-b.webp'),
}
SCENES = ['flick', 'boss', 'duel']
# size -> (source aspect, logo box height as share of the cover height, anchor)
SIZES = {
    '1920x1080': ('land', 0.50, 'br'),
    '800x800': ('land', 0.42, 'br'),
    '800x1200': ('port', 0.30, 'bc'),
}


def cover_crop(img, w, h, focus_x=0.42, focus_y=0.5):
    """Scale to cover w x h, crop around a focus point (the action sits left of centre)."""
    s = max(w / img.width, h / img.height)
    big = img.resize((max(w, round(img.width * s)), max(h, round(img.height * s))), Image.LANCZOS)
    x = min(max(0, round(big.width * focus_x - w / 2)), big.width - w)
    y = min(max(0, round(big.height * focus_y - h / 2)), big.height - h)
    return big.crop((x, y, x + w, y + h))


def place_logo(base, logo, box_h_share, anchor):
    W, H = base.size
    lh = round(H * box_h_share)
    lw = round(logo.width * lh / logo.height)
    if lw > W * 0.46:
        lw = round(W * 0.46); lh = round(logo.height * lw / logo.width)
    lg = logo.resize((lw, lh), Image.LANCZOS)
    m = round(min(W, H) * 0.035)
    if anchor == 'br':
        x, y = W - lw - m, H - lh - m
    else:
        x, y = (W - lw) // 2, H - lh - m
    # soft drop shadow from the logo's own alpha
    a = lg.getchannel('A')
    sh = Image.new('RGBA', base.size, (0, 0, 0, 0))
    shadow = Image.new('RGBA', lg.size, (30, 16, 8, 0)); shadow.putalpha(a.point(lambda v: int(v * 0.55)))
    sh.paste(shadow, (x + round(lw * 0.012), y + round(lh * 0.025)), shadow)
    sh = sh.filter(ImageFilter.GaussianBlur(radius=max(4, lw * 0.02)))
    out = Image.alpha_composite(base.convert('RGBA'), sh)
    out.alpha_composite(lg, (x, y))
    return out.convert('RGB')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'reports', 'covers-121', 'img'))
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    logos = {k: Image.open(p).convert('RGBA') for k, p in LOGOS.items() if os.path.exists(p)}
    made = 0
    for scene in SCENES:
        src = {}
        for asp in ('land', 'port'):
            # Prefer the 4x Real-ESRGAN (x4plus) upscale in up/: Gemini returns
            # 1376x768, and a 1.4x Lanczos upscale to 1920x1080 probes BLURRY.
            up = os.path.join(PAINT, 'up', f'cover-{scene}-{asp}.png')
            p = up if os.path.exists(up) else os.path.join(PAINT, f'cover-{scene}-{asp}.jpg')
            if os.path.exists(p):
                src[asp] = Image.open(p).convert('RGB')
        for size, (asp, share, anchor) in SIZES.items():
            if asp not in src:
                print('missing', scene, asp); continue
            w, h = map(int, size.split('x'))
            fx = 0.5 if asp == 'port' else (0.42 if w != h else 0.38)
            clean = cover_crop(src[asp], w, h, focus_x=fx)
            clean.save(os.path.join(args.out, f'{scene}_cover_{size}.jpg'), quality=92)
            made += 1
            for k, lg in logos.items():
                place_logo(clean, lg, share, anchor).save(os.path.join(args.out, f'{scene}_{k}_cover-logo_{size}.jpg'), quality=92)
                made += 1
    print(f'{made} files -> {args.out}')


if __name__ == '__main__':
    main()
