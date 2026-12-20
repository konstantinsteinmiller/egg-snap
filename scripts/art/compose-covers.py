"""#base-121: compose Egg Snap portal covers from the painted key art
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
# Owner pick 2026-12-20: logo A, a half-cracked eggshell (about half of take
# B's shell, i.e. ~half the logo's width) behind the title's bottom-right corner.
LOGO_A = os.path.join(ROOT, 'public', 'images', 'logo', 'painted', 'egg-snap-a.webp')
SHELL = os.path.join(ROOT, 'public', 'images', 'logo', 'painted', 'eggshell-half.webp')


def build_lockup(shell_share=0.5, cx=0.95, cy=0.86):
    """Logo A over the eggshell; the shell's centre at (cx, cy) of the logo box."""
    logo = Image.open(LOGO_A).convert('RGBA')
    shell = Image.open(SHELL).convert('RGBA')
    sw = round(logo.width * shell_share)
    shell = shell.resize((sw, round(shell.height * sw / shell.width)), Image.LANCZOS)
    sx = round(logo.width * cx - shell.width / 2)
    sy = round(logo.height * cy - shell.height / 2)
    x0, y0 = min(0, sx), min(0, sy)
    x1, y1 = max(logo.width, sx + shell.width), max(logo.height, sy + shell.height)
    out = Image.new('RGBA', (x1 - x0, y1 - y0), (0, 0, 0, 0))
    out.alpha_composite(shell, (sx - x0, sy - y0))
    out.alpha_composite(logo, (-x0, -y0))
    return out
# size -> (source aspect, logo box height as share of the cover height, anchor)
SIZES = {
    '1920x1080': ('land', 0.50, 'br'),
    '800x800': ('land', 0.42, 'br'),
    '800x1200': ('port', 0.30, 'bc'),
}
# The close-up (owner 2026-12-20: heroes fill the frame) spans the whole
# landscape width, so its square comes from the portrait painting, and its
# logo is a bit smaller so it covers less of the egg.
SCENE_SIZES = {
    'flick3': {'1920x1080': ('land', 0.42, 'br'), '800x800': ('port', 0.36, 'br'), '800x1200': ('port', 0.34, 'bc')},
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
    cap = 0.62 if anchor == 'bc' else 0.46  # a bottom-centre logo may be wider
    if lw > W * cap:
        lw = round(W * cap); lh = round(logo.height * lw / logo.width)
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
    ap.add_argument('--scenes', default=','.join(SCENES), help='e.g. flick3')
    ap.add_argument('--lockup', action='store_true', help='only the logo A + eggshell lockup')
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    if args.lockup:
        lk = build_lockup()
        lk.save(os.path.join(args.out, 'logo-a-shell.png'))
        logos = {'a-shell': lk}
    else:
        logos = {k: Image.open(p).convert('RGBA') for k, p in LOGOS.items() if os.path.exists(p)}
    made = 0
    for scene in args.scenes.split(','):
        src = {}
        for asp in ('land', 'port'):
            # Prefer the 4x Real-ESRGAN (x4plus) upscale in up/: Gemini returns
            # 1376x768, and a 1.4x Lanczos upscale to 1920x1080 probes BLURRY.
            up = os.path.join(PAINT, 'up', f'cover-{scene}-{asp}.png')
            p = up if os.path.exists(up) else os.path.join(PAINT, f'cover-{scene}-{asp}.jpg')
            if os.path.exists(p):
                src[asp] = Image.open(p).convert('RGB')
        for size, (asp, share, anchor) in {**SIZES, **SCENE_SIZES.get(scene, {})}.items():
            if asp not in src:
                print('missing', scene, asp); continue
            w, h = map(int, size.split('x'))
            fx = 0.5 if asp == 'port' else (0.42 if w != h else 0.38)
            fy = 0.42 if asp == 'port' and w == h else 0.5
            clean = cover_crop(src[asp], w, h, focus_x=fx, focus_y=fy)
            clean.save(os.path.join(args.out, f'{scene}_cover_{size}.jpg'), quality=92)
            made += 1
            for k, lg in logos.items():
                place_logo(clean, lg, share, anchor).save(os.path.join(args.out, f'{scene}_{k}_cover-logo_{size}.jpg'), quality=92)
                made += 1
    print(f'{made} files -> {args.out}')


if __name__ == '__main__':
    main()
