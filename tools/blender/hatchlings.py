"""What hatches out of the 30 rivals (hatch-01 .. hatch-30), modelled on the paintings they started as (scripts/art/jobs/snap-comedy.mjs).

Same kit and same file as the eggs: about 2.4 high, standing on z = 0, looking along -Y. Arms, ears and tails carry sway,
so they swing when the scene makes one dance. Pictures for the card and the album: node tools/blender/hatch-art.mjs
"""
import numpy as np
from egglib import *
from eggs import egg_def, spots, blush, bow, crown, at_paint, C, GOLD, INK

SHELL, SHELL_IN = '#f7e8ca', '#d9c096'
ARM = lambda x0=0.6, k=1.0: (lambda P: (np.abs(P[:, 0]) - x0) * k)
ell = ellipsoid
def cap(e, c, R, tilt=(0, 0, 0), n=9, z0=0.0, h=0.95, gap=0.0, amp=0.11, cracks=True, name='egg'):
    """The piece of shell it still wears: a dome with a jagged rim (gap: broken in two over the middle)."""
    dome = lambda P: ln(P / np.array([1, 1, h])) - R
    f = lambda P: smax(np.abs(dome(P)) - 0.04, z0 + zig(n, amp)(P) - P[:, 2], 0.02)
    if gap: g = f; f = lambda P: smax(g(P), gap + 0.07 * np.sin(P[:, 2] * 17 + P[:, 1] * 9) - np.abs(P[:, 0]), 0.02)
    e.solid(name, at(f, c, tilt), at_paint(over(SHELL, SHELL_IN, lambda P: sstep(0.0, -0.02, dome(P))), c, tilt), 640, 0.034, gloss=0.45)
    if cracks and not gap:
        p = lambda a, el: tuple(R * 1.04 * np.array([np.sin(a) * np.cos(el), -np.cos(a) * np.cos(el), h * np.sin(el)])) + (0.016,)
        e.solid(name + '-crack', at(U(tube([p(0.35, 0.5), p(0.5, 0.72), p(0.3, 0.86), p(0.45, 1.1)]), tube([p(0.5, 0.72), p(0.72, 0.8)]), tube([p(-0.7, 0.45), p(-0.55, 0.66), p(-0.72, 0.84)])), c, tilt), '#a5855a', 150, 0.014, gloss=0.2)
def bits(e, pts):
    """Crumbs of shell: (x, y, z, size, turn)."""
    e.solid('crumbs', U(*[at(slab([(-0.5 * s, -0.3 * s), (0.45 * s, -0.42 * s), (0.5 * s, 0.35 * s), (-0.1 * s, 0.55 * s)], 0.03, 0.01), (x, y, z), (20, t, t)) for x, y, z, s, t in pts]), SHELL, 70 * len(pts), 0.02, gloss=0.4)
def lids(e, z, dx, r, c, body, frac=0.45, turn=0.0, only=(-1, 1)):
    """Heavy lids over the upper `frac` of the eyes."""
    a0 = np.arcsin(np.clip(1 - 2 * frac, -1, 1)); a = np.linspace(a0, np.pi - a0, 15); R = r * 1.14; pts = [(R * np.cos(t), R * np.sin(t)) for t in a]
    for s in only: e.decal('lid%d' % s, rings2(pts, 3), s * dx, z, c, 0.09, 0.03, body, turn=s * turn, gloss=0.4, occlude=False, pid=1 if s < 0 else 2)
def toes(x, y, z=0.05, n=3, L=0.3, r=0.05, spread=26, back=False):
    """A bird's or frog's foot at (x, y)."""
    out = []
    for i in range(n):
        a = np.radians((i - (n - 1) / 2) * spread); out.append(tube([(x, y, z + 0.03, r * 1.15), (x + L * np.sin(a), y - L * np.cos(a), z, r)]))
    if back: out.append(tube([(x, y, z + 0.03, r), (x, y + L * 0.5, z, r * 0.8)]))
    return U(*out)
def pair(f): return mirror(f)
def heart(P2, s):
    x, z = P2[0] / s, P2[1] / s; return ((x * x + z * z - 1) ** 3 - x * x * z ** 3) * 0.3 * s
def stamp(base, c, pts, s, shape=heart):
    """A small 2D shape round the body at (az, z)."""
    def m(P):
        o = np.zeros(len(P)); rho = np.maximum(np.hypot(P[:, 0], P[:, 1]), 0.2)
        for a, z in pts: o = np.maximum(o, shape((((az(P) - a + np.pi) % (2 * np.pi) - np.pi) * rho, P[:, 2] - z), s) < 0)
        return o
    return over(base, c, m)
between = lambda a, b: (lambda P: (P[:, 2] > a) * (P[:, 2] < b) * 1.0)
stripes = lambda a, b, w, ph=0.0: over(a, b, lambda P: (np.floor(P[:, 2] / w + ph) % 2 == 0) * 1.0)
def shoes(e, x, y, c, s=1.0, sole=None, name='shoes', **k):
    e.solid(name, pair(SU(0.05, ell((x, y - 0.1 * s, 0.11 * s), (0.15 * s, 0.25 * s, 0.12 * s)), cone((x, y, 0.08 * s), 0.12 * s, 0.13 * s, 0.24 * s))), over(c, sole or c, lambda P: 1 - sstep(0.035, 0.055, P[:, 2])), 420, 0.028, **{'gloss': 0.6, **k})
def legs(e, x, z, c, r=0.08, y=0.0, foot=True, name='legs', fc=None):
    f = tube([(x, y, z, r), (x + 0.02, y, 0.14, r * 0.95)]); e.solid(name, pair(SU(0.05, f, ell((x + 0.03, y - 0.09, 0.09), (0.13, 0.21, 0.09))) if foot else f), c, 320, 0.03)
def teeth_row(e, z, body, w, n, h=0.07, c='#ffffff', up=True, name='teeth', lift=0.0, pid=0):
    out = []
    for x in np.linspace(-w, w, n):
        y = front(x, z, body)[1] - lift; out.append(at(cone((0, 0, 0), 0.036, 0.006, h), (x, y, z), (0 if up else 180, 0, 0)))
    e.solid(name, U(*out), c, 44 * n, 0.013, gloss=0.8, pid=pid)
def maw(e, z, w, h, body, tongue='#e8675c', dark='#5a1a1c', x=0.0, rim=INK, lift=0.02):
    """A mouth that is always open: `w`, `h` its half sizes."""
    a = np.linspace(0, 2 * np.pi, 22, endpoint=False); p = [(w * np.cos(t), h * np.sin(t) * (1.0 if np.sin(t) < 0 else 0.8)) for t in a]
    e.decal('maw-rim', rings2([(q[0] * 1.13, q[1] * 1.15) for q in p], 2), x, z, rim, lift - 0.012, 0.004, body, occlude=False)
    e.decal('maw', rings2(p, 5), x, z, over(dark, tongue, lambda P: 1 - sstep(-0.02, 0.02, np.hypot((P[:, 0] - x) / w * 0.9, (P[:, 2] - z + h * 0.95) / h) - 0.75)), lift, 0.004, body, gloss=0.6, occlude=False)

# ── world 1 ──────────────────────────────────────────────────────────────────
@egg_def('hatch-01')
def frog(e):
    """A frog in heart pants, hands before its mouth."""
    b = SU(0.2, ell((0, 0.02, 0.72), (0.78, 0.64, 0.68)), ell((0, -0.02, 1.6), (0.72, 0.58, 0.5)), pair(ball((0.4, -0.14, 2.06), 0.26)))
    p = over(grad_z('#4c9434', '#86c94f', 0, 2.2), '#eef0c2', inside(oval(0, 1.02, 0.5, 0.62), 0.03)); p = over(p, '#fdf6ee', between(-1, 0.82)); p = stamp(p, '#e2485a', [(a, z) for i, z in enumerate((0.3, 0.55)) for a in np.arange(-3, 3.2, 0.46) + 0.23 * i], 0.07); p = over(p, '#f0a8b4', between(0.76, 0.83)); p = spots(p, '#3f8030', [(1.9, 1.5, 0.12, 1), (-2.2, 1.7, 0.14, 1), (2.8, 1.3, 0.13, 1), (1.4, 1.95, 0.07, 1), (-1.4, 1.35, 0.08, 1)])
    e.skin('body', b, blush(p, '#e8a070', 0.5, 1.62, 0.1, 0.5), 1700, 0.05, gloss=0.6)
    e.solid('thighs', pair(SU(0.08, ell((0.7, -0.2, 0.36), (0.27, 0.46, 0.33)), tube([(0.74, -0.5, 0.2, 0.12), (0.66, -0.66, 0.08, 0.09)]))), grad_z('#4c9434', '#7fc24a', 0, 0.7), 520, 0.035, gloss=0.6)
    e.solid('feet', pair(toes(0.66, -0.62, 0.05, 3, 0.36, 0.055, 34)), '#5ba53c', 380, 0.026, gloss=0.6)
    e.solid('arms', pair(tube([(0.66, -0.12, 1.3, 0.13), (0.72, -0.5, 1.02, 0.11), (0.34, -0.76, 1.24, 0.095)], 0.04)), '#6cb544', 420, 0.03, gloss=0.6)
    e.solid('fingers', pair(U(*[SU(0.02, tube([(0.34, -0.74, 1.24, 0.06), (x, -0.76, z, 0.042)]), ball((x, -0.77, z), 0.058)) for x, z in ((0.12, 1.36), (0.24, 1.46), (0.4, 1.44))])), '#7cc24e', 460, 0.022, gloss=0.6)
    e.face(z=2.08, dx=0.4, r=0.185, body=b, mz=1.63, ms=1.5); cap(e, (0, 0.1, 2.2), 0.5, (-6, 0, 0), 9, 0.02)
@egg_def('hatch-02')
def chick(e):
    """A chick in striped briefs, very cross about it."""
    b = lumps(SU(0.14, ell((0, 0, 0.98), (0.62, 0.54, 0.56)), ell((0, 0, 1.86), (0.5, 0.46, 0.46))), 0.02, 11)
    p = over(grad_z('#e9b93e', '#fbdf7c', 0.6, 2.2), stripes('#5b95c8', '#f4f8fb', 0.085), between(-1, 0.96)); p = over(p, '#f4f8fb', between(0.9, 0.985))
    e.skin('body', b, p, 1700, 0.045, gloss=0.2); e.solid('legs', pair(tube([(0.27, 0, 0.6, 0.08), (0.3, -0.02, 0.1, 0.06)])), '#e8792c', 160, 0.03, gloss=0.5)
    e.solid('feet', pair(toes(0.3, -0.04, 0.05, 3, 0.34, 0.052, 34, True)), '#e8792c', 420, 0.026, gloss=0.5)
    e.solid('wings', lumps(pair(SU(0.05, tube([(0.52, 0, 1.36, 0.13), (0.92, 0.02, 1.14, 0.14), (0.68, -0.18, 0.94, 0.09)], 0.04))), 0.014, 14), '#f3cd5c', 520, 0.03, gloss=0.2, sway=ARM(0.6))
    e.solid('beak-in', ell((0, -0.44, 1.68), (0.13, 0.13, 0.1)), '#7a2420', 120, 0.025); e.solid('beak', U(at(cone((0, 0, 0), 0.17, 0.02, 0.32, 0.03), (0, -0.36, 1.79), (96, 0, 0)), at(cone((0, 0, 0), 0.14, 0.03, 0.22, 0.03), (0, -0.36, 1.58), (76, 0, 0))), '#ee8a34', 340, 0.024, gloss=0.6)
    e.solid('tuft', U(tube([(0, 0, 2.26, 0.08), (-0.02, -0.02, 2.5, 0.05), (0.1, 0, 2.62, 0.02)]), tube([(0.04, 0.02, 2.26, 0.07), (0.16, 0, 2.46, 0.02)]), tube([(-0.04, 0.02, 2.26, 0.07), (-0.16, 0, 2.44, 0.02)])), '#fbdf7c', 260, 0.024, gloss=0.2, sway=lambda P: (P[:, 2] - 2.25) * 2)
    e.face(z=1.94, dx=0.2, r=0.115, body=b, mouth=False, brows=-22, brow_c='#6a4216')
@egg_def('hatch-03')
def duck(e):
    """A cool duck, straight from the bath."""
    b = SU(0.16, ell((0, 0.12, 0.84), (0.74, 0.8, 0.54)), ell((0, -0.1, 1.86), (0.52, 0.5, 0.48)), ell((0, -0.02, 1.34), (0.36, 0.34, 0.4)), tube([(0, 0.7, 1.0, 0.24), (0, 1.02, 1.28, 0.08)]))
    e.skin('body', b, grad_z('#eda91e', '#ffdd45', 0.2, 2.0), 1800, 0.05, gloss=0.5); e.solid('tuft', U(tube([(0, -0.05, 2.28, 0.08), (0.1, -0.05, 2.5, 0.03)]), tube([(0, 0, 2.28, 0.07), (-0.08, 0.05, 2.44, 0.03)])), '#ffdd45', 160, 0.025, sway=lambda P: (P[:, 2] - 2.25) * 2)
    e.solid('beak', SU(0.06, ell((0, -0.62, 1.74), (0.27, 0.22, 0.07)), ell((0, -0.76, 1.77), (0.24, 0.15, 0.05)), ell((0, -0.6, 1.64), (0.2, 0.18, 0.05))), over('#f08a24', '#b85c12', lambda P: 1 - sstep(0.008, 0.022, np.abs(P[:, 2] - 1.685 - 0.12 * np.abs(P[:, 0])))), 480, 0.024, gloss=0.7)
    e.solid('wings', pair(SU(0.05, ell((0.74, 0.14, 0.92), (0.13, 0.42, 0.28)), ell((0.8, 0.5, 1.02), (0.1, 0.2, 0.12)))), grad_z('#eda91e', '#ffd43a', 0.6, 1.2), 420, 0.032, gloss=0.4, sway=ARM(0.7, 2))
    e.solid('towel', SU(0.05, torus((0, -0.05, 1.34), 0.42, 0.11, 0.9), pair(at(box((0, 0, 0), (0.13, 0.05, 0.34), 0.04), (0.33, -0.66, 0.99), (10, 0, 0)))), over('#f8f6f0', '#7fb2d8', lambda P: ((P[:, 2] > 0.75) & (P[:, 2] < 0.82) | (P[:, 2] > 0.87) & (P[:, 2] < 0.9)) * 1.0), 900, 0.028, gloss=0.05)
    e.solid('legs', pair(tube([(0.28, 0, 0.42, 0.07), (0.3, -0.02, 0.08, 0.06)])), '#f08a24', 140, 0.03); e.solid('feet', pair(SU(0.05, toes(0.3, -0.02, 0.05, 3, 0.36, 0.05, 30), ell((0.3, -0.2, 0.05), (0.13, 0.16, 0.035)))), '#f08a24', 420, 0.026, gloss=0.6)
    e.face(z=1.98, dx=0.21, r=0.135, body=b, mouth=False); lids(e, 1.98, 0.21, 0.135, '#f6c42e', b, 0.5)
@egg_def('hatch-04')
def grump(e):
    """Out of the egg comes another egg. It is furious."""
    b = at(egg, (0, 0, 0.3), (0, 0, 0), 0.86); e.skin('body', b, blush(grad_z('#3c3d44', '#6e6f78', 0.2, 2.1), '#c9605a', 0.5, 1.3, 0.13, 0.8), 1300, 0.055, gloss=0.65)
    e.face(z=1.56, dx=0.28, r=0.15, body=b, brows=-24, brow_c='#17171b', halo='#8a8a92', mz=1.22); bow(e, 0.86, '#d8342e', 1.0, b)
    e.solid('arms', pair(SU(0.05, tube([(0.78, 0, 1.12, 0.1), (1.12, -0.05, 0.98, 0.095), (1.18, -0.12, 1.3, 0.09)], 0.04), ball((1.18, -0.14, 1.44), 0.16))), '#4a4b52', 520, 0.032, gloss=0.6, sway=ARM(0.8, 1.4)); legs(e, 0.3, 0.45, '#4a4b52', 0.09)
    e.solid('steam', pair(U(ball((0.72, 0, 2.36), 0.13), ball((0.88, -0.02, 2.5), 0.17), ball((0.7, 0, 2.58), 0.13), ball((1.03, 0, 2.38), 0.1))), '#f4f1ea', 480, 0.035, gloss=0.1, sway=lambda P: P[:, 2] * 0 + 0.7)
    k = lambda pts, x, z, n: e.decal(n, strip2(pts, [0.014, 0.022, 0.008]), x, z, '#1b1b20', 0.004, 0.004, b, occlude=False); k([(0, 0.2), (0.07, 0.08), (-0.03, 0), (0.06, -0.12)], 0.3, 2.06, 'c1'); k([(0, 0), (0.12, 0.05), (0.18, 0.0)], 0.3, 2.06, 'c2'); k([(0, 0.14), (-0.06, 0.04), (0.03, -0.06)], -0.36, 1.98, 'c3')
@egg_def('hatch-05')
def disco(e):
    """A disco ball that never stopped dancing."""
    c = np.array([0, 0, 1.5]); b = ball(c, 0.82)
    def tiles(P):
        el = np.arcsin(np.clip((P[:, 2] - 1.5) / 0.82, -1, 1)); r = el / np.pi * 15; row = np.floor(r); n = np.maximum(4, np.round(30 * np.cos((row + 0.5) * np.pi / 15))); u = az(P) / (2 * np.pi) * n; k = np.abs(np.sin(row * 12.9 + np.floor(u) * 78.2) * 43758.5) % 1
        g = np.minimum(np.minimum(r % 1, 1 - r % 1), np.minimum(u % 1, 1 - u % 1)); t = (0.52 + 0.48 * k)[:, None]; col = t * C('#e9f2fb') + (np.abs(np.sin(row * 3.1 + np.floor(u) * 1.7)) > 0.86)[:, None] * (C('#ffd6ea') - C('#d8e2ee')); return np.where((g < 0.07)[:, None], C('#5b6472'), np.clip(col, 0, 1))
    e.skin('body', b, tiles, 1500, 0.05, gloss=0.9, metal=0.45); st = star(5, 0.29, 0.14); y = -0.86
    e.solid('glasses', U(pair(at(D(slab(st, 0.045), slab(star(5, 0.19, 0.095), 0.2)), (0.31, y, 1.66), (0, 0, 17))), tube([(-0.1, y - 0.05, 1.68, 0.035), (0.1, y - 0.05, 1.68, 0.035)]), pair(tube([(0.56, y + 0.12, 1.7, 0.03), (0.84, -0.2, 1.72, 0.03)]))), '#ffc93a', 900, 0.02, **GOLD)
    e.solid('lens', pair(at(slab(star(5, 0.22, 0.11), 0.02), (0.31, y + 0.02, 1.66), (0, 0, 17))), '#2a2030', 260, 0.02, gloss=1); e.mouths(1.24, 1.0, INK, b)
    e.solid('arm-up', SU(0.04, tube([(0.74, 0, 1.72, 0.085), (1.1, 0, 1.86, 0.08), (1.14, 0, 2.3, 0.075)], 0.04), ball((1.15, 0, 2.4), 0.12), tube([(1.16, -0.02, 2.44, 0.05), (1.2, -0.02, 2.66, 0.045)])), '#6a7180', 420, 0.028, gloss=0.6, sway=ARM(0.8, 1.6))
    e.solid('arm-hip', SU(0.04, tube([(-0.76, 0, 1.4, 0.085), (-1.14, 0.02, 1.2, 0.08), (-0.82, -0.12, 0.98, 0.075)], 0.04), ball((-0.76, -0.14, 0.98), 0.11)), '#6a7180', 340, 0.028, gloss=0.6, sway=ARM(0.8, 1.6))
    e.solid('legs', pair(tube([(0.28, 0, 0.8, 0.09), (0.36, -0.04, 0.3, 0.08)])), '#6a7180', 160, 0.03, gloss=0.6); shoes(e, 0.36, -0.04, '#fbfaf6', 1.12, '#d9a93a'); e.solid('top', U(cone((0, 0, 2.28), 0.12, 0.1, 0.1), at(torus((0, 0, 0), 0.07, 0.025), (0, 0, 2.44), (90, 0, 0))), '#ffc93a', 200, 0.02, **GOLD)

# ── world 2 ──────────────────────────────────────────────────────────────────
@egg_def('hatch-06')
def fried(e):
    """Fried already, and on holiday."""
    def white(P):
        a = np.arctan2(P[:, 0], P[:, 2] - 1.35); R = 0.86 + 0.09 * np.sin(3 * a + 0.6) + 0.06 * np.sin(5 * a + 1.9) + 0.14 * np.cos(a) ** 2; rr = np.hypot(P[:, 0], P[:, 2] - 1.35); d = rr - R
        return smax(d * 0.8, np.abs(P[:, 1]) - 0.2 - 0.06 * np.cos(np.clip(rr / 0.9, 0, 1) * 1.5), 0.16)
    yolk = ell((0, -0.2, 1.42), (0.47, 0.34, 0.47)); b = SU(0.03, white, yolk)
    e.skin('body', white, over('#fffaf0', '#e8c78e', lambda P: sstep(0.8, 1.1, np.hypot(P[:, 0], P[:, 2] - 1.35)) * 0.55), 1100, 0.045, gloss=0.75); e.solid('yolk', yolk, grad_z('#f08a10', '#ffc02e', 0.95, 1.85), 620, 0.035, gloss=0.95)
    y = front(0.2, 1.5, b)[1] - 0.05; e.solid('shades', U(pair(at(slab([(-0.17, 0.09), (0.17, 0.1), (0.15, -0.06), (0.05, -0.12), (-0.1, -0.1)], 0.035, 0.03), (0.21, y, 1.52), (0, 0, 14))), tube([(-0.08, y - 0.04, 1.58, 0.025), (0.08, y - 0.04, 1.58, 0.025)])), '#1c1518', 360, 0.02, gloss=1); e.mouths(1.24, 0.75, INK, b)
    e.solid('arms', U(tube([(0.86, 0, 1.3, 0.085), (1.12, -0.04, 1.02, 0.08), (0.84, -0.16, 0.86, 0.08)], 0.04), SU(0.04, tube([(-0.86, 0, 1.4, 0.085), (-1.1, -0.06, 1.24, 0.08), (-1.2, -0.14, 1.52, 0.08)], 0.04), ball((-1.2, -0.15, 1.6), 0.12))), '#fff3e0', 460, 0.03, gloss=0.6, sway=ARM(0.85, 1.4))
    e.solid('legs', U(tube([(0.2, 0, 0.62, 0.09), (0.26, -0.02, 0.12, 0.08)]), tube([(-0.16, 0, 0.6, 0.09), (-0.02, -0.24, 0.36, 0.085), (-0.3, -0.36, 0.14, 0.08)], 0.03), ell((0.28, -0.1, 0.08), (0.13, 0.22, 0.085)), ell((-0.36, -0.44, 0.13), (0.13, 0.2, 0.09))), '#fff3e0', 420, 0.03, gloss=0.6)
    top = np.array([-1.22, -0.16, 2.34]); par = lambda P: smax(np.abs(ln((P - top + [0, 0, 0.42]) / [1, 1, 0.8]) - 0.52) - 0.02, 0.0 - (P[:, 2] - top[2] + 0.2), 0.015)
    e.solid('stick', tube([(-1.2, -0.16, 1.44, 0.028), (-1.22, -0.16, 2.42, 0.024)]), '#c99554', 90, 0.022); a8 = lambda P: np.floor((np.arctan2(P[:, 1] - top[1], P[:, 0] - top[0]) + np.pi) / (np.pi / 4)); e.solid('parasol', par, lambda P: np.where((a8(P) % 2 == 0)[:, None], C('#3fae7a'), C('#f4903c')), 620, 0.024, gloss=0.4)
@egg_def('hatch-07')
def tin(e):
    """An old robot with an older moustache."""
    st = dict(gloss=0.75, metal=0.45); teal, dark = '#5f97a4', '#34606c'
    dome = lambda P: smax(ln((P - [0, 0, 1.12]) / [1, 1, 1.05]) - 0.86, 1.1 - P[:, 2], 0.05); belt = cone((0, 0, 0.62), 0.92, 1.1, 0.52, 0.12); b = SU(0.03, dome, belt)
    e.skin('body', dome, over(over(teal, '#8fc0ca', lambda P: sstep(1.5, 2.0, P[:, 2]) * 0.5), dark, line(lambda P: P[:, 2] - 1.24, 0.014)), 900, 0.05, **st); e.solid('belt', belt, over('#4d8493', dark, line(lambda P: np.abs(((az(P) + 0.39) % 0.785) - 0.39) - 0.3, 0.02)), 900, 0.045, **st)
    e.solid('plate', at(box((0, 0, 0), (0.34, 0.05, 0.13), 0.05), (0, -1.02, 0.86), (-12, 0, 0)), '#7fb0bc', 200, 0.03, **st); e.solid('lamps', U(ball((-0.2, -1.08, 0.88), 0.045), ball((0.2, -1.08, 0.88), 0.045)), '#ffd34d', 90, 0.02, gloss=1, glow=0.6)
    e.solid('wingtips', pair(at(box((0, 0, 0), (0.12, 0.3, 0.17), 0.08), (1.06, -0.05, 0.92), (0, 14, 0))), '#7fb0bc', 300, 0.035, sway=ARM(0.95, 1.5), **st)
    e.solid('legs', pair(U(tube([(0.4, 0, 0.7, 0.13), (0.42, 0, 0.2, 0.12)]), torus((0.41, 0, 0.42), 0.12, 0.05))), dark, 360, 0.03, **st); e.solid('feet', pair(SU(0.05, box((0.44, -0.1, 0.12), (0.21, 0.3, 0.12), 0.09), ball((0.42, 0.02, 0.22), 0.17))), teal, 380, 0.032, **st)
    e.face(z=1.62, dx=0.3, r=0.17, body=b, mouth=False); y = -0.92; e.solid('tache', pair(SU(0.06, ell((0.15, y, 1.34), (0.18, 0.11, 0.11)), tube([(0.24, y + 0.02, 1.32, 0.095), (0.44, y + 0.1, 1.26, 0.07), (0.6, y + 0.2, 1.38, 0.03)], 0.03))), over('#6a4022', '#44260f', lambda P: (np.sin(P[:, 0] * 42 + P[:, 2] * 30) > 0.4) * 0.8), 620, 0.026, gloss=0.2, sway=lambda P: (np.abs(P[:, 0]) - 0.3) * 0.7)
    cap(e, (0, 0, 1.72), 0.62, (0, 0, 0), 10, 0.1, 0.95, 0.24, 0.1)
@egg_def('hatch-08')
def hamster(e):
    """The site foreman, asleep on his feet."""
    b = SU(0.18, ell((0, 0.02, 0.72), (0.8, 0.68, 0.68)), ell((0, -0.04, 1.52), (0.72, 0.6, 0.55)), pair(ell((0.42, -0.26, 1.36), (0.3, 0.28, 0.24))))
    p = over(grad_z('#d9903c', '#f0b45c', 0.1, 1.9), '#fdf2dc', inside(oval(0, 0.66, 0.54, 0.56), 0.05)); p = over(p, '#fdf2dc', inside(oval(0, 1.36, 0.5, 0.3), 0.05)); p = blush(p, '#f08a80', 0.5, 1.36, 0.1, 0.6)
    e.skin('body', lumps(b, 0.01, 15), p, 1500, 0.05, gloss=0.15); e.solid('ears', pair(ell((0.56, 0, 1.98), (0.17, 0.08, 0.19))), over('#d9903c', '#f2a598', lambda P: (P[:, 1] < -0.03) * (np.hypot(np.abs(P[:, 0]) - 0.56, P[:, 2] - 1.98) < 0.12)), 260, 0.028)
    y = front(0, 1.44, b)[1]; e.solid('nose', ell((0, y - 0.03, 1.5), (0.075, 0.055, 0.05)), '#d9605e', 90, 0.02, gloss=0.8); maw(e, 1.26, 0.1, 0.09, b); e.solid('tooth', box((0, front(0, 1.3, b)[1] - 0.03, 1.31), (0.045, 0.02, 0.04), 0.012), '#ffffff', 60, 0.014, gloss=0.8)
    for s in (-1, 1): e.decal('shut%d' % s, strip2([(-0.13, 0.03), (0, -0.035), (0.13, 0.03)], [0.02, 0.034, 0.02]), s * 0.28, 1.62, INK, 0.012, 0.02, b, occlude=False); e.decal('browy%d' % s, strip2([(-0.09, 0), (0, 0.03), (0.09, 0)], 0.022), s * 0.28, 1.8, '#a8642a', 0.012, 0.02, b, occlude=False)
    w = [tube([(s * 0.3, front(0.3, 1.4 + d, b)[1] - 0.01, 1.4 + d, 0.012), (s * 0.86, -0.62, 1.44 + d * 2.4, 0.008)]) for s in (-1, 1) for d in (-0.05, 0.04)]; e.solid('whiskers', U(*w), '#fff8ea', 120, 0.014)
    e.solid('arms', pair(SU(0.04, tube([(0.7, -0.14, 1.06, 0.13), (0.62, -0.58, 0.88, 0.11), (0.36, -0.74, 0.9, 0.09)], 0.04), ball((0.33, -0.76, 0.9), 0.1))), '#e6a34a', 420, 0.03, gloss=0.15, sway=ARM(0.55, 0.6)); e.solid('feet', pair(ell((0.38, -0.5, 0.1), (0.17, 0.27, 0.11))), '#f2a598', 240, 0.03)
    wr = U(tube([(0, 0, -0.34, 0.05), (0, 0, 0.3, 0.05)]), D(lambda P: at(torus((0, 0, 0), 0.1, 0.055), (0, 0, 0.42), (90, 0, 0))(P), box((0, 0, 0.56), (0.055, 0.2, 0.12), 0.01)), at(torus((0, 0, 0), 0.08, 0.045), (0, 0, -0.4), (90, 0, 0))); e.solid('wrench', at(wr, (0.28, -0.88, 0.9), (0, -48, 0)), '#aeb6c2', 460, 0.022, gloss=0.9, metal=0.8, sway=lambda P: P[:, 0] * 0 + 0.15)
    hat = lambda P: smax(ln((P - [0, 0, 1.86]) / [1, 1, 0.95]) - 0.56, 1.86 - P[:, 2], 0.03); e.solid('hat', U(SU(0.03, hat, lambda P: smax(np.abs(P[:, 0]) - 0.09, hat(P) - 0.06, 0.03)), lambda P: smax(np.hypot(P[:, 0], P[:, 1] + 0.1) - 0.7, np.abs(P[:, 2] - 1.87) - 0.035, 0.03)), '#ffc21c', 900, 0.03, gloss=0.8); cap(e, (0, 0.05, 2.02), 0.5, (0, 0, 0), 9, 0.2, 0.95, 0.2, 0.08)
@egg_def('hatch-09')
def toaster(e):
    """Breakfast, and as shocked as you are."""
    b = box((0, 0, 0.98), (0.95, 0.56, 0.72), 0.22); e.skin('body', b, blush(over(grad_z('#e6d2a6', '#fbf0d2', 0.3, 1.7), '#c9b27e', line(lambda P: P[:, 2] - 0.5, 0.012)), '#f0998a', 0.56, 0.98, 0.11, 0.8), 1100, 0.05, gloss=0.8)
    e.solid('foot', U(box((0, 0, 0.26), (0.98, 0.6, 0.09), 0.06), pair(U(cone((0.7, -0.36, 0.0), 0.09, 0.1, 0.2), cone((0.7, 0.36, 0.0), 0.09, 0.1, 0.2)))), '#5a5148', 520, 0.034, gloss=0.6)
    bread = lambda y: at(SU(0.06, box((0, 0, 0), (0.4, 0.09, 0.4), 0.06), pair(ell((0.24, 0, 0.36), (0.24, 0.09, 0.16)))), (0, y, 1.82)); crust = lambda P: sstep(0.26, 0.4, np.maximum(np.abs(P[:, 0]), (P[:, 2] - 1.92) * 0.95)); e.solid('toast', U(bread(-0.18), bread(0.2)), over(over('#e8b468', '#c98a3c', lambda P: (np.sin(P[:, 0] * 31) * np.sin(P[:, 2] * 27) > 0.5) * 0.7), '#a8642a', crust), 760, 0.03, gloss=0.15)
    e.solid('slots', U(box((0, -0.18, 1.7), (0.56, 0.12, 0.02), 0.015), box((0, 0.2, 1.7), (0.56, 0.12, 0.02), 0.015)), '#4a3a30', 160, 0.03); e.solid('lever', U(box((0.97, -0.1, 1.05), (0.02, 0.04, 0.34), 0.015), box((1.04, -0.1, 1.28), (0.09, 0.13, 0.05), 0.03)), '#4a4440', 240, 0.024, gloss=0.7); e.solid('knob', U(at(cone((0, 0, 0), 0.11, 0.09, 0.09), (0.94, -0.12, 0.56), (0, 90, 0)), ball((0.76, -0.56, 0.62), 0.05), ball((0.76, -0.56, 0.78), 0.05)), '#8d98a3', 280, 0.022, gloss=0.9, metal=0.7)
    e.solid('cable', U(tube([(0.9, 0.3, 0.3, 0.04), (1.2, 0.3, 0.06, 0.04), (1.36, -0.05, 0.05, 0.04), (1.16, -0.34, 0.05, 0.04), (1.32, -0.6, 0.06, 0.04)], 0.0), at(cone((0, 0, 0), 0.1, 0.06, 0.16), (1.32, -0.76, 0.1), (-90, 0, 0)), tube([(1.28, -0.74, 0.1, 0.018), (1.28, -0.9, 0.1, 0.018)]), tube([(1.36, -0.74, 0.1, 0.018), (1.36, -0.9, 0.1, 0.018)])), '#4a4440', 420, 0.024, gloss=0.5)
    e.face(z=1.16, dx=0.33, r=0.17, body=b, mz=0.78); cap(e, (0, 0, 1.86), 0.66, (0, 0, 0), 9, 0.12, 0.95, 0.3, 0.1)
@egg_def('hatch-10')
def rex(e):
    """A small dinosaur, a large spoon."""
    head = SU(0.12, ell((0, 0, 1.92), (0.52, 0.5, 0.42)), ell((0, -0.42, 1.92), (0.36, 0.4, 0.2)), pair(ball((0.26, -0.24, 2.16), 0.18))); jaw = ell((0, -0.34, 1.56), (0.32, 0.4, 0.12))
    b = SU(0.16, ell((0, 0.05, 0.86), (0.56, 0.54, 0.62)), head, ell((0, 0.05, 1.5), (0.38, 0.36, 0.3)), tube([(0, 0.4, 0.62, 0.32), (0.22, 0.9, 0.4, 0.2), (0.58, 1.16, 0.6, 0.09), (0.7, 1.2, 0.8, 0.03)], 0.08))
    p = over(grad_z('#4f9a3c', '#83c653', 0.1, 2.2), '#ecefb0', inside(oval(0, 0.72, 0.36, 0.5), 0.03)); p = spots(p, '#3c7f2e', [(1.6, 1.0, 0.09, 1), (-1.7, 0.8, 0.1, 1), (2.2, 1.9, 0.1, 1), (-2.1, 1.8, 0.08, 1), (2.6, 1.2, 0.09, 1), (-2.7, 1.1, 0.1, 1)])
    e.skin('body', b, p, 1900, 0.045, gloss=0.5); e.solid('jaw', SU(0.06, jaw, ell((0, 0, 1.6), (0.3, 0.3, 0.16))), '#6db348', 420, 0.032, gloss=0.5); e.solid('gum', ell((0, -0.34, 1.65), (0.25, 0.34, 0.09)), over('#a8322e', '#ee8078', lambda P: sstep(0.17, 0.12, np.abs(P[:, 0])) * (P[:, 2] > 1.66)), 240, 0.028, gloss=0.6); e.solid('roof', ell((0, -0.4, 1.77), (0.28, 0.34, 0.07)), '#7a2024', 160, 0.028)
    t = [(0.27 * np.sin(a), -0.42 - 0.34 * np.cos(a)) for a in np.linspace(-1.2, 1.2, 7)]; e.solid('teeth', U(*[at(cone((0, 0, 0), 0.045, 0.006, 0.11), (x, y, 1.79), (180, 0, 0)) for x, y in t], *[at(cone((0, 0, 0), 0.04, 0.006, 0.09), (x * 0.95, y + 0.06, 1.63), (0, 0, 0)) for x, y in t[::2]]), '#ffffff', 440, 0.014, gloss=0.8)
    e.solid('spikes', U(*[at(cone((0, 0, 0), 0.1, 0.01, 0.2), (0, y, z), (r, 0, 0)) for y, z, r in ((0.5, 1.8, -70), (0.42, 1.44, -80), (0.56, 1.06, -80), (0.7, 0.76, -60))]), '#e8b23c', 260, 0.026)
    e.solid('bib', lambda P: smax(np.maximum(np.hypot(P[:, 0], P[:, 2] - 1.16) - 0.36, P[:, 1]), np.abs(b(P) - 0.05) - 0.03, 0.02), '#fbfaf4', 420, 0.028, gloss=0.05); e.solid('knot', U(at(ell((0, 0, 0), (0.18, 0.05, 0.08)), (0.4, 0.2, 1.52), (0, -34, 0)), at(ell((0, 0, 0), (0.16, 0.05, 0.07)), (0.42, 0.2, 1.38), (0, 30, 0))), '#fbfaf4', 160, 0.024, gloss=0.05)
    e.solid('arms', U(SU(0.04, tube([(-0.46, -0.1, 1.22, 0.1), (-0.8, -0.28, 1.1, 0.085)]), ball((-0.86, -0.32, 1.12), 0.1)), SU(0.04, tube([(0.46, -0.1, 1.2, 0.1), (0.72, -0.34, 1.02, 0.085)]), ball((0.74, -0.38, 1.0), 0.09))), '#6db348', 420, 0.028, gloss=0.5, sway=ARM(0.45, 1.2)); e.solid('legs', pair(SU(0.06, ell((0.46, -0.02, 0.42), (0.24, 0.32, 0.34)), ell((0.48, -0.24, 0.1), (0.2, 0.3, 0.1)))), '#5ba545', 460, 0.034, gloss=0.5)
    e.solid('claws', pair(U(*[ball((0.48 + d, -0.52, 0.07), 0.05) for d in (-0.11, 0, 0.11)])), '#f6efd2', 180, 0.02); e.solid('spoon', U(tube([(-0.88, -0.36, 0.78, 0.04), (-0.9, -0.36, 1.74, 0.036)]), ell((-0.9, -0.36, 1.94), (0.17, 0.06, 0.24))), '#b87a3c', 300, 0.026, gloss=0.4, sway=ARM(0.45, 1.2))
    e.face(z=2.2, dx=0.27, r=0.125, body=b, mouth=False); cap(e, (0, 0.14, 2.18), 0.46, (-14, 0, 0), 9, 0.04)

# ── world 3 ──────────────────────────────────────────────────────────────────
@egg_def('hatch-11')
def owl(e):
    """A snowy owl with taste in music, one eye still shut."""
    b = SU(0.2, ell((0, 0.02, 0.84), (0.72, 0.64, 0.76)), ell((0, -0.02, 1.78), (0.62, 0.55, 0.5)))
    fl = lambda P: (np.sin(az(P) * 11 + (np.floor(P[:, 2] * 8) % 2) * np.pi) > 0.72) * (np.abs((P[:, 2] * 8) % 1 - 0.5) < 0.2) * (P[:, 2] < 1.36) * (P[:, 2] > 0.5) * 0.75
    p = over(over('#fbfaf6', '#8b8f9a', fl), '#e6e4e2', line(lambda P: np.hypot(np.abs(P[:, 0]) - 0.24, P[:, 2] - 1.8) - 0.27, 0.02)); e.skin('body', lumps(b, 0.014, 13), p, 1500, 0.045, gloss=0.1)
    e.solid('wings', lumps(pair(SU(0.05, ell((0.72, 0.04, 1.02), (0.13, 0.34, 0.44)), ell((0.78, 0.12, 0.66), (0.08, 0.2, 0.26)))), 0.012, 15), over('#f1efee', '#8b8f9a', lambda P: (np.sin(P[:, 2] * 24 + 6 * np.abs(P[:, 1])) > 0.7) * 0.7), 560, 0.03, gloss=0.1, sway=ARM(0.68, 2))
    e.solid('beak', SU(0.03, at(cone((0, 0, 0), 0.085, 0.02, 0.2, 0.03), (0, -0.52, 1.7), (140, 0, 0)), ball((0, -0.54, 1.7), 0.07)), '#3c3a44', 160, 0.022, gloss=0.8); e.solid('feet', pair(toes(0.28, -0.24, 0.06, 3, 0.3, 0.062, 32, True)), '#f0a52c', 380, 0.026, gloss=0.5)
    e.face(z=1.82, dx=0.24, r=0.165, body=b, iris='#f0b41e', mouth=False, kind='big'); lids(e, 1.82, 0.24, 0.165, '#dcdad8', b, 0.62, 8, only=(1,)); e.decal('br', strip2([(-0.1, 0.05), (0.02, 0.01), (0.12, -0.05)], 0.03), -0.24, 2.08, '#5a5c68', 0.02, 0.02, b); e.decal('br2', strip2([(-0.12, 0), (0, 0.05), (0.1, 0.02)], 0.03), 0.25, 2.05, '#5a5c68', 0.02, 0.02, b)
    arc = lambda P: np.maximum(np.hypot(np.hypot(P[:, 0] / 1.04, P[:, 2] - 1.72) - 0.69, P[:, 1]) - 0.05, 1.72 - P[:, 2]); e.solid('arch', arc, '#c8342e', 380, 0.026, gloss=0.7); e.solid('muffs', pair(U(at(torus((0, 0, 0), 0.17, 0.11), (0.68, -0.02, 1.68), (0, 90, 0)), ell((0.72, -0.02, 1.68), (0.1, 0.18, 0.18)))), over('#d8433a', '#a32822', lambda P: (np.sin(np.arctan2(P[:, 1], P[:, 2] - 1.68) * 12) > 0.4) * (np.abs(P[:, 0]) < 0.74) * 0.6), 620, 0.03, gloss=0.35)
    cap(e, (0, 0.04, 1.98), 0.44, (0, 0, 0), 9, 0.2, 0.95, 0.16, 0.08)
@egg_def('hatch-12')
def lolly(e):
    """An ice lolly that is cold."""
    b = SU(0.05, box((0, 0, 1.5), (0.52, 0.3, 0.86), 0.24)); drip = lambda P: 0.96 + 0.1 * np.sin(P[:, 0] * 11 + 1) + 0.05 * np.sin(P[:, 0] * 23)
    p = over(grad_z('#f4762c', '#ffb23c', 0.9, 2.2), '#fbe6c0', lambda P: 1 - sstep(-0.02, 0.02, P[:, 2] - drip(P))); p = over(p, '#ffc766', lambda P: (np.abs(np.abs(P[:, 0]) - 0.2) < 0.035) * (P[:, 2] > 1.95) * (P[:, 2] < 2.2) * 0.6)
    e.skin('body', b, blush(p, '#e8543c', 0.38, 1.46, 0.07, 0.6), 1300, 0.045, gloss=0.95); e.solid('drops', U(tube([(-0.4, -0.27, 0.74, 0.06), (-0.4, -0.27, 0.56, 0.04)]), tube([(0.18, -0.27, 0.74, 0.06), (0.18, -0.27, 0.5, 0.05)]), ell((0.18, -0.27, 0.34), (0.04, 0.04, 0.06)), tube([(0.44, -0.1, 0.8, 0.07), (0.45, -0.1, 0.58, 0.05)])), '#fbe6c0', 260, 0.024, gloss=1)
    e.solid('sticks', pair(box((0.22, 0, 0.36), (0.095, 0.05, 0.42), 0.045)), over('#dba868', '#b9803f', lambda P: (np.sin(P[:, 0] * 60 + np.sin(P[:, 2] * 5) * 2) > 0.6) * 0.5), 260, 0.026, gloss=0.2)
    e.solid('arms', pair(U(tube([(0.5, 0, 1.36, 0.075), (0.72, -0.22, 1.12, 0.07), (0.34, -0.42, 1.16, 0.065)], 0.03), *[tube([(0.34, -0.4, 1.16, 0.05), (0.18, -0.4, 1.16 + d, 0.034)]) for d in (-0.06, 0.02, 0.1)])), '#f08a34', 520, 0.024, gloss=0.8, sway=ARM(0.5, 0.7))
    e.face(z=1.84, dx=0.22, r=0.14, body=b, mouth=False, brows=20, brow_c='#a8481a'); e.decal('gr', rings2([(-0.19, 0.06), (0, 0.075), (0.19, 0.06), (0.2, -0.05), (0, -0.075), (-0.2, -0.05)], 2), 0, 1.5, INK, 0.008, 0.004, b, occlude=False); e.decal('grit', rings2([(-0.17, 0.045), (0, 0.057), (0.17, 0.045), (0.175, -0.037), (0, -0.057), (-0.175, -0.037)], 4), 0, 1.5, '#ffffff', 0.02, 0.004, b, gloss=0.7, occlude=False); [e.decal('gap%d' % i, strip2([(0, 0.048), (0, 0), (0, -0.048)], 0.006), x, 1.5, '#8a6a5c', 0.028, 0.002, b, occlude=False) for i, x in enumerate((-0.11, -0.055, 0, 0.055, 0.11))]; e.decal('gapm', strip2([(-0.165, 0), (0, 0), (0.165, 0)], 0.006), 0, 1.5, '#8a6a5c', 0.028, 0.002, b, occlude=False)
    cap(e, (0, 0, 2.06), 0.5, (0, 0, 0), 9, 0.14, 0.95, 0.17, 0.1)
@egg_def('hatch-13')
def yeti(e):
    """The terrible snowman, still in his scarf."""
    b = SU(0.2, ell((0, 0.02, 0.82), (0.72, 0.6, 0.66)), ell((0, -0.02, 1.76), (0.62, 0.54, 0.56))); fur = lambda P: lumps(b, 0.035, 10)(P)
    fc = oval(0, 1.66, 0.42, 0.38); p = over(over(grad_z('#9cc3e2', '#e2f2fc', 0.1, 2.2), '#8ab4d8', lambda P: (np.sin(az(P) * 17 + 2 * np.sin(P[:, 2] * 9)) * np.sin(P[:, 2] * 13) > 0.62) * 0.55), '#7fa9d0', inside(fc, 0.03)); e.skin('body', fur, p, 1900, 0.045, gloss=0.1)
    e.solid('tufts', U(*[tube([(x, y, 2.2, 0.12), (x * 1.5, y - 0.04, 2.46 - abs(x) * 0.5, 0.03)]) for x, y in ((-0.34, 0), (-0.12, -0.12), (0.1, -0.1), (0.32, 0), (0, 0.12))]), '#e2f2fc', 360, 0.03, gloss=0.1, sway=lambda P: (P[:, 2] - 2.1) * 2); e.solid('nose', ell((0, front(0, 1.64, b)[1] - 0.05, 1.64), (0.09, 0.06, 0.06)), '#3f6690', 100, 0.022, gloss=0.8)
    e.face(z=1.8, dx=0.2, r=0.125, body=off(b, 0.02), mouth=False); maw(e, 1.44, 0.14, 0.085, off(b, 0.03)); teeth_row(e, 1.42, off(b, 0.03), 0.08, 2, 0.09, lift=0.02)
    e.solid('scarf', SU(0.04, torus((0, -0.02, 1.24), 0.56, 0.14, 0.85), at(box((0, 0, 0), (0.15, 0.06, 0.36), 0.05), (0.24, -0.72, 0.9), (8, -8, 0)), tube([(0.5, 0.2, 1.24, 0.13), (0.94, 0.26, 1.12, 0.12), (1.2, 0.22, 1.24, 0.1)], 0.04)), over('#c8382e', '#8e221c', lambda P: (np.sin((P[:, 0] + P[:, 2]) * 30) > 0.5) * 0.6), 1000, 0.03, gloss=0.08, sway=lambda P: (P[:, 0] - 0.6) * 1.3)
    e.solid('arms', lumps(U(SU(0.05, tube([(-0.64, -0.06, 1.0, 0.17), (-0.74, -0.46, 1.06, 0.14), (-0.3, -0.68, 1.34, 0.11)], 0.04)), SU(0.05, tube([(0.64, 0, 1.02, 0.16), (0.88, -0.04, 0.66, 0.15), (0.86, -0.12, 0.44, 0.13)], 0.04))), 0.016, 14), '#bfdcf2', 640, 0.032, gloss=0.1, sway=ARM(0.62, 1.2)); e.solid('feet', lumps(pair(ell((0.36, -0.12, 0.17), (0.28, 0.38, 0.18))), 0.014, 12), '#cfe6f6', 420, 0.034, gloss=0.1)
    e.solid('claws', pair(U(*[ball((0.36 + d, -0.48, 0.1), 0.05) for d in (-0.12, 0, 0.12)])), '#4a6f96', 180, 0.02); cap(e, (0, 0.06, 2.0), 0.5, (0, 0, 0), 9, 0.16, 0.95, 0.24, 0.1)
@egg_def('hatch-14')
def fish(e):
    """Interrupted in the shower."""
    st = dict(gloss=0.85, metal=0.75); w = lambda P: smax(np.maximum(np.abs(P[:, 0]) - 0.78, np.abs(P[:, 1]) - 0.52), 0, 0.3)
    tub = box((0, 0, 0.26), (0.92, 0.62, 0.26), 0.2); e.solid('can', D(tub, box((0, 0, 0.5), (0.84, 0.54, 0.3), 0.16), 0.02), '#b9c2cc', 700, 0.036, **st); e.solid('rim', lambda P: np.hypot(tub(P * [1, 1, 0] + [0, 0, 0.26]), P[:, 2] - 0.5) - 0.045, '#dde4ec', 520, 0.03, **st); e.solid('water', box((0, 0, 0.36), (0.86, 0.56, 0.06), 0.05), over('#7fc4e6', '#dff3fc', lambda P: (np.sin(np.hypot(P[:, 0], P[:, 1]) * 26) > 0.7) * 0.8), 520, 0.036, gloss=1)
    e.solid('lid', U(at(torus((0, 0, 0), 0.13, 0.05), (0.72, 0.24, 0.66), (0, 90, 90)), at(torus((0, 0, 0), 0.1, 0.03), (0.98, 0.1, 0.62), (0, 60, 0))), '#cfd7e0', 360, 0.024, **st)
    b = SU(0.08, tube([(0, 0.05, 0.34, 0.3), (0, 0.04, 0.9, 0.4), (0, 0, 1.4, 0.42), (0, -0.06, 1.86, 0.4)], 0.1), ell((0, -0.3, 1.84), (0.3, 0.32, 0.26))); sc = lambda P: (np.abs(np.sin(az(P) * 9 + (np.floor(P[:, 2] * 8) % 2) * 1.57)) * 0.6 + (P[:, 2] * 8 % 1) * 0.5 < 0.32) * (P[:, 2] < 1.5) * 0.5
    p = over(over(lambda P: C('#4a7ea8') + (C('#e8f1f6') - C('#4a7ea8')) * sstep(0.35, -0.2, P[:, 1])[:, None], '#3a6a94', sc), '#7fa8c4', line(lambda P: np.maximum(np.abs(az(P)) - 1.3, -9) * 0 + P[:, 2] - 1.52 + 0.12 * np.cos(az(P)), 0.012)); e.skin('body', b, p, 1500, 0.045, gloss=0.85, metal=0.15)
    e.solid('lips', at(torus((0, 0, 0), 0.13, 0.05, 1.0), (0, -0.62, 1.8), (90, 0, 0)), '#e79a92', 260, 0.024, gloss=0.8); e.solid('mouth', ell((0, -0.58, 1.8), (0.11, 0.05, 0.11)), '#6e2422', 100, 0.024); e.face(z=2.0, dx=0.2, r=0.125, body=b, mouth=False)
    e.solid('fins', U(at(ell((0, 0, 0), (0.3, 0.07, 0.16)), (-0.62, -0.06, 1.18), (0, -38, 0)), tube([(0.36, 0, 1.24, 0.11), (0.66, -0.16, 1.16, 0.08), (0.84, -0.24, 1.36, 0.07)], 0.03)), '#6f9fc0', 420, 0.028, gloss=0.7, sway=ARM(0.4, 1.4)); e.solid('brush', U(tube([(0.84, -0.28, 1.1, 0.045), (0.9, -0.28, 1.62, 0.045)]), ell((0.92, -0.28, 1.84), (0.13, 0.08, 0.24))), '#b87a3c', 280, 0.026, gloss=0.4, sway=ARM(0.4, 1.4)); e.solid('bristle', at(box((0, 0, 0), (0.1, 0.07, 0.19), 0.03), (0.92, -0.38, 1.84)), '#f4e3bd', 160, 0.022, gloss=0.05, sway=ARM(0.4, 1.4))
    e.solid('cap', lumps(lambda P: smax(ln((P - [0, 0.02, 2.14]) / [1, 1, 0.8]) - 0.46, 2.08 - P[:, 2], 0.05), 0.02, 12), over('#ffd95c', '#f3bb34', lambda P: (np.sin(az(P - [0, 0.02, 0]) * 12) > 0.5) * 0.6), 560, 0.03, gloss=0.6); e.solid('frill', lambda P: np.hypot(np.hypot(P[:, 0], P[:, 1] - 0.02) - 0.47, P[:, 2] - 2.1 - 0.035 * np.sin(np.arctan2(P[:, 1], P[:, 0]) * 14)) - 0.07, '#ffe68a', 620, 0.026, gloss=0.6); cap(e, (-0.12, 0.04, 2.24), 0.42, (0, -20, 0), 8, 0.12, cracks=False)
@egg_def('hatch-15')
def polar(e):
    """A polar bear who has heard about water."""
    b = SU(0.18, ell((0, 0.02, 0.84), (0.74, 0.62, 0.68)), ell((0, -0.02, 1.8), (0.58, 0.52, 0.5)), ell((0, -0.44, 1.64), (0.27, 0.22, 0.19))); e.skin('body', lumps(b, 0.01, 14), blush(grad_z('#dfe3ea', '#ffffff', 0, 1.8), '#f3b4b0', 0.46, 1.58, 0.09, 0.6), 1500, 0.045, gloss=0.15)
    e.solid('ears', pair(ell((0.44, 0, 2.22), (0.17, 0.1, 0.17))), over('#ffffff', '#c9b0b4', lambda P: (P[:, 1] < -0.04) * (np.hypot(np.abs(P[:, 0]) - 0.44, P[:, 2] - 2.22) < 0.1)), 260, 0.028, gloss=0.15); e.solid('nose', ell((0, -0.66, 1.74), (0.095, 0.06, 0.07)), '#2a2226', 100, 0.022, gloss=0.95); maw(e, 1.52, 0.055, 0.06, b)
    y = front(0, 1.92, b)[1]; rim = lambda r: at(SU(0.03, *[ell((s * 0.2, 0, 0), (0.24 + r, 0.12 + r, 0.18 + r)) for s in (-1, 1)]), (0, y - 0.01, 1.96)); e.solid('goggles', D(rim(0.05), at(box((0, 0, 0), (0.36, 0.5, 0.13), 0.1), (0, y - 0.05, 1.96)), 0.03), '#6a6f7a', 700, 0.026, gloss=0.6)
    e.solid('strap', lambda P: np.maximum(np.maximum(np.abs(P[:, 2] - 1.96) - 0.07, np.abs(b(P) - 0.02) - 0.035), y + 0.24 - P[:, 1]), '#4a4e58', 320, 0.03, gloss=0.4); lens = at(ell((0, 0, 0), (0.42, 0.11, 0.17)), (0, y + 0.01, 1.96)); e.solid('lens', lens, '#bfe6f0', 320, 0.03, gloss=1); e.face(z=1.95, dx=0.19, r=0.105, body=SU(0.01, b, lens), mouth=False, brows=-14, brow_c='#5a5058')
    ring = torus((0, 0, 0.86), 0.82, 0.21); e.solid('ring', ring, lambda P: np.where(((np.floor((az(P) + 0.39) / (np.pi / 4)) % 2) == 0)[:, None], C('#ffc42e'), C('#fdfaf0')), 1100, 0.036, gloss=0.85); e.solid('arms', pair(SU(0.05, tube([(0.62, 0, 1.3, 0.16), (0.94, -0.12, 1.24, 0.14), (0.96, -0.3, 1.04, 0.13)], 0.04))), '#fbfbfd', 420, 0.032, gloss=0.15, sway=ARM(0.62, 1.2))
    e.solid('feet', pair(ell((0.36, -0.12, 0.17), (0.25, 0.34, 0.18))), '#f1f3f8', 320, 0.034, gloss=0.15); cap(e, (0.06, 0.05, 2.0), 0.42, (0, 12, 0), 8, 0.22, 0.95, 0, 0.08, cracks=False)

# ── world 4 ──────────────────────────────────────────────────────────────────
@egg_def('hatch-16')
def snail(e):
    """A snail that moved into a cinnamon roll."""
    b = SU(0.16, tube([(-0.95, 0.1, 0.12, 0.1), (-0.3, 0, 0.22, 0.24), (0.3, -0.1, 0.34, 0.32), (0.56, -0.2, 0.9, 0.34)], 0.1), ell((0.56, -0.24, 1.36), (0.44, 0.42, 0.44)), lambda P: smax(np.hypot(P[:, 0] / 2.6, P[:, 1]) - 0.4, np.abs(P[:, 2] - 0.07) - 0.06, 0.05))
    e.solid('body', b, blush(grad_z('#e2bd86', '#fbe7c0', 0, 1.5), '#f2a08a', 0.86, 1.24, 0.08, 0.0), 1700, 0.04, gloss=0.55)
    sh = lambda P: ln((P - [-0.36, 0.12, 1.02]) / [1, 0.62, 1]) - 0.72; q = lambda P: (np.hypot(P[:, 0] + 0.36, P[:, 2] - 1.02) - 0.115 * (np.arctan2(P[:, 2] - 1.02, P[:, 0] + 0.36) / (2 * np.pi)) * 2) / 0.23 % 1
    f = lambda P: smax(np.hypot(P[:, 0] + 0.36, P[:, 2] - 1.02) - 0.74, np.abs(P[:, 1] - 0.12) - 0.4 + 0.07 * np.cos(q(P) * 2 * np.pi), 0.18); e.solid('roll', f, lambda P: C('#6e3a18') + (C('#dc9a4c') - C('#6e3a18')) * sstep(0.1, 0.34, np.minimum(q(P), 1 - q(P)))[:, None], 3400, 0.03, gloss=0.5)
    e.skin('ice', lambda P: smax(f(P) - 0.05, 1.42 + 0.13 * np.sin(P[:, 0] * 9 + 1) + 0.06 * np.sin(P[:, 0] * 17) - P[:, 2], 0.05), '#fff6e8', 900, 0.034, gloss=0.95)
    e.solid('stalks', U(tube([(0.42, -0.3, 1.7, 0.07), (0.3, -0.34, 2.06, 0.05), (0.26, -0.36, 2.26, 0.05)]), tube([(0.72, -0.3, 1.68, 0.07), (0.86, -0.34, 2.04, 0.05), (0.92, -0.36, 2.24, 0.05)])), '#fbe7c0', 260, 0.026, gloss=0.55, sway=lambda P: (P[:, 2] - 1.7) * 1.3)
    sw = lambda P: P[:, 2] * 0 + 0.72; e.solid('knobs', U(ball((0.26, -0.37, 2.36), 0.115), ball((0.92, -0.37, 2.34), 0.115)), '#fffaf0', 260, 0.026, gloss=0.95, sway=sw); e.solid('pupils', U(ell((0.27, -0.47, 2.36), (0.055, 0.03, 0.06)), ell((0.91, -0.47, 2.34), (0.055, 0.03, 0.06))), INK, 140, 0.016, gloss=1, sway=sw)
    face_at(e, b, 0.58, 1.42, 0.16, 0.115, 1.17, 0.85); cap(e, (0.56, -0.2, 1.52), 0.36, (-6, 6, 0), 8, 0.14, cracks=False, amp=0.08)
def face_at(e, body, x, z, dx, r, mz, ms=1.0, **k):
    """A face that does not sit in the middle: eyes and the five mouths round x."""
    for s in (-1, 1):
        L = 'L' if s < 0 else 'R'; X_ = x + s * dx; piv = front(X_, z, body); e.pivot(PID['eye' + L], piv); e.pivot(PID['iris' + L], piv); q = r * 0.66
        e.decal('rim' + L, disc2(r * 1.1, r * 1.1, 22, 2), X_, z, INK, 0.006, 0.012, body, gloss=0.25, pid=PID['eye' + L], occlude=False); e.decal('eye' + L, disc2(r, r, 22, 3), X_, z, '#fff6e2', 0.016, 0.045, body, gloss=0.85, pid=PID['eye' + L], occlude=False)
        e.decal('iris' + L, disc2(q, q, 20, 3), X_ - s * r * 0.12, z, INK, 0.062, 0.03, body, gloss=0.95, pid=PID['iris' + L], occlude=False); e.decal('spark' + L, disc2(q * 0.3, q * 0.34, 10, 1), X_ - s * r * 0.12 - q * 0.3, z + q * 0.42, '#ffffff', 0.1, 0.006, body, glow=1, pid=PID['iris' + L], occlude=False)
    n = len(e.parts); moved = lambda P: body(P + np.array([x, 0, 0])); e.mouths(mz, ms, INK, moved)
    for p in e.parts[n:]: p['V'] = p['V'] + np.array([x, 0, 0])
@egg_def('hatch-17')
def donut(e):
    """Somebody already had a bite."""
    c = np.array([0, 0, 1.36]); ring = lambda r: at(torus((0, 0, 0), 0.6, r, 0.86), c, (90, 0, 0)); bite = U(ball((0.92, -0.1, 1.72), 0.26), ball((1.02, -0.1, 1.44), 0.22)); dough = D(ring(0.4), bite, 0.03)
    e.skin('body', dough, over('#dda055', '#f6d9a0', lambda P: 1 - sstep(0.0, 0.06, bite(P))), 1700, 0.045, gloss=0.3); w = lambda P: 0.05 * np.sin(np.arctan2(P[:, 0], P[:, 2] - 1.36) * 9) + 0.03 * np.sin(np.arctan2(P[:, 0], P[:, 2] - 1.36) * 5 + 1)
    ice = lambda P: smax(D(ring(0.45), off(bite, 0.03), 0.03)(P), P[:, 1] + 0.05 + w(P), 0.05); e.solid('icing', ice, grad_z('#4a2412', '#6b3820', 0.4, 2.3), 1900, 0.036, gloss=0.95)
    rng = np.random.default_rng(4); s = []; col = ['#f6a0b8', '#ffd45a', '#8fd0e8', '#fdf6e6', '#a4d870']
    for i in range(30):
        a = rng.uniform(0, 2 * np.pi); R = 0.6 + rng.uniform(-0.25, 0.27); x, z = R * np.sin(a), 1.36 + R * np.cos(a)
        if (z > 1.4 and abs(x) < 0.52) or x > 0.62 or (z < 1.0 and abs(x) < 0.2): continue
        p = front(x, z, ice); t = rng.uniform(0, np.pi); d = 0.045 * np.array([np.cos(t), 0, np.sin(t)]); s.append((tube([tuple(p - d) + (0.018,), tuple(p + d) + (0.018,)]), col[i % 5]))
    for j, k in enumerate(col):
        f = [a for a, b_ in s if b_ == k]
        if f: e.solid('spr%d' % j, U(*f), k, 40 * len(f), 0.014, gloss=0.5)
    e.face(z=1.92, dx=0.25, r=0.16, body=ice, mouth=False); maw(e, 1.68 - 0.02, 0.09, 0.055, ice, lift=0.03); e.solid('arms', pair(SU(0.04, tube([(0.94, 0, 1.22, 0.08), (1.18, -0.04, 1.02, 0.075), (1.16, -0.12, 0.82, 0.07)], 0.03), ball((1.16, -0.14, 0.76), 0.11))), '#b9783a', 340, 0.028, gloss=0.4, sway=ARM(0.9, 1.6)); legs(e, 0.3, 0.52, '#b9783a', 0.09)
    cap(e, (0.2, 0, 2.02), 0.36, (0, 16, 0), 8, 0.12, amp=0.08, cracks=False)
@egg_def('hatch-18')
def pudding(e):
    """It never learned to stand still."""
    b = lambda P: cone((0, 0, 0.36), 0.84, 0.58, 1.36, 0.2)(P); drip = lambda P: 1.42 + 0.13 * np.sin(az(P) * 6 + 0.8) + 0.06 * np.sin(az(P) * 11)
    e.skin('body', b, blush(grad_z('#f0b440', '#ffe48e', 0.3, 1.6), '#f08a5a', 0.5, 1.02, 0.1, 0.5), 1300, 0.05, gloss=0.9, sway=lambda P: (P[:, 2] - 0.4) * 0.35); sw = lambda P: (P[:, 2] - 0.4) * 0.35
    e.solid('caramel', lambda P: smax(b(P) - 0.055, drip(P) - P[:, 2], 0.05), grad_z('#8a3c10', '#b5561a', 1.2, 1.8), 1300, 0.034, gloss=1, sway=sw); e.solid('cherry', ball((0.06, -0.04, 1.96), 0.22), '#d2202c', 260, 0.03, gloss=1, sway=sw); e.solid('stem', tube([(0.08, -0.04, 2.14, 0.028), (0.16, -0.02, 2.4, 0.022), (0.36, 0, 2.52, 0.026)]), '#5a7a2c', 120, 0.018, sway=lambda P: (P[:, 2] - 1.6) * 1.2)
    e.face(z=1.2, dx=0.29, r=0.18, body=b, mz=0.84, ms=0.95); e.solid('arms', U(SU(0.04, tube([(0.72, 0, 1.0, 0.09), (1.02, -0.06, 0.86, 0.085), (1.18, -0.12, 0.98, 0.08)], 0.03), ball((1.22, -0.13, 1.0), 0.11)), SU(0.04, tube([(-0.72, 0, 1.0, 0.09), (-1.0, -0.06, 1.12, 0.085), (-1.2, -0.12, 1.22, 0.08)], 0.03), ball((-1.24, -0.13, 1.24), 0.11))), '#f6c65a', 480, 0.03, gloss=0.7, sway=ARM(0.7, 1.5))
    legs(e, 0.32, 0.5, '#f6c65a', 0.1); bits(e, [(-0.32, -0.3, 1.8, 0.2, 30), (0.42, -0.2, 1.78, 0.17, -20), (-0.1, 0.3, 1.82, 0.2, 60)])
@egg_def('hatch-19')
def sheep(e):
    """Candy floss with a sheep in it, and it is eating itself."""
    rng = np.random.default_rng(3); pts = []
    for i in range(46):
        z = 1 - 2 * (i + 0.5) / 46; a = i * 2.39996; r = np.sqrt(1 - z * z); pts.append(np.array([r * np.cos(a) * 0.66, r * np.sin(a) * 0.56, z * 0.56 + 0.86]))
    wool = lambda P: np.minimum(ell((0, 0, 0.86), (0.68, 0.58, 0.58))(P), np.minimum.reduce([ln(P - p) - 0.17 for p in pts])); hair = U(*[ball((0.46 * np.sin(a) * np.cos(b_), 0.02 - 0.4 * np.cos(a) * np.cos(b_) * (1 if np.cos(a) < 0 else 0.72), 1.88 + 0.46 * np.sin(b_)), 0.17) for a in np.arange(0, 6.28, 0.7) for b_ in (0.35, 0.8)], ell((0, 0.1, 1.86), (0.5, 0.42, 0.46)))
    e.skin('body', wool, grad_z('#9fcdec', '#d4ecfb', 0.2, 1.5), 1900, 0.045, gloss=0.1); hd = ell((0, -0.1, 1.72), (0.46, 0.44, 0.46)); e.solid('head', hd, blush('#fbe3d3', '#f2a0a0', 0.32, 1.58, 0.08, 0.8), 620, 0.035, gloss=0.3); e.solid('hair', hair, grad_z('#a8d3ef', '#dff1fc', 1.6, 2.4), 1100, 0.034, gloss=0.1)
    e.solid('ears', pair(at(ell((0, 0, 0), (0.25, 0.07, 0.12)), (0.7, -0.06, 1.72), (0, 14, 0))), over('#fbe3d3', '#f2a8a4', lambda P: (P[:, 1] < -0.09) * 0.8), 260, 0.026, sway=ARM(0.5, 1.4)); e.face(z=1.76, dx=0.19, r=0.125, body=hd, mz=1.48, ms=0.6)
    e.solid('floss', U(*[ball(p, r) for p, r in (((0, -0.7, 1.3), 0.17), ((0.16, -0.7, 1.22), 0.15), ((-0.17, -0.68, 1.22), 0.15), ((0.04, -0.72, 1.12), 0.16), ((0.52, -0.6, 1.42), 0.075))]), '#c9e6f9', 480, 0.03, gloss=0.1); e.solid('arms', pair(tube([(0.6, -0.12, 1.12, 0.12), (0.56, -0.56, 1.0, 0.09), (0.28, -0.74, 1.12, 0.08)], 0.03)), '#fbe3d3', 320, 0.028, sway=ARM(0.5, 0.7)); e.solid('hooves', U(pair(ball((0.24, -0.78, 1.13), 0.085)), pair(cone((0.28, -0.1, 0), 0.13, 0.11, 0.16))), '#3c3238', 320, 0.026, gloss=0.6)
    e.solid('legs', pair(tube([(0.28, -0.08, 0.5, 0.11), (0.28, -0.1, 0.14, 0.1)])), '#fbe3d3', 160, 0.03); cap(e, (0, 0.04, 2.12), 0.5, (0, 0, 0), 9, 0.06)
@egg_def('hatch-20')
def cupcake(e):
    """King of the bakery. It is all too much."""
    cup = lambda P: smax(cone((0, 0, 0.42), 0.56, 0.84, 0.98, 0.06)(P) + 0.03 * np.cos(az(P) * 22), P[:, 2] - 1.4, 0.03); e.skin('body', cup, over('#7fd6b6', '#4fae8e', lambda P: sstep(0.2, 0.9, np.cos(az(P) * 22)) * 0.7), 1500, 0.04, gloss=0.35); fb = cone((0, 0, 0.42), 0.6, 0.87, 0.98, 0.06)
    t = np.linspace(0, 1, 40); swirl = tube([((0.62 * (1 - a) ** 0.8) * np.cos(a * 17), (0.62 * (1 - a) ** 0.8) * np.sin(a * 17), 1.5 + a * 0.82, 0.25 * (1 - a) + 0.06) for a in t], 0.03)
    e.solid('cream', SU(0.05, swirl, cone((0, 0, 1.36), 0.6, 0.12, 0.8, 0.1)), over('#fff6e0', '#e8d2a8', lambda P: 0.0 * P[:, 0]), 1900, 0.036, gloss=0.5, sway=lambda P: (P[:, 2] - 1.5) * 0.5); crown(e, 0, 0.2, 0.26, 5, pos=(0.02, 0, 2.3), tilt=(0, 8, 0), gem='#d3283a')
    for s in (-1, 1): e.decal('shut%d' % s, strip2([(-0.13, 0.05), (0, -0.03), (0.13, 0.05)], [0.02, 0.036, 0.02]), s * 0.31, 1.1, INK, 0.012, 0.02, fb, occlude=False); e.decal('browy%d' % s, strip2([(-0.1, 0), (0, 0.03), (0.1, 0)], 0.026), s * 0.31, 1.27, '#2f7a62', 0.012, 0.02, fb, turn=-s * 18, occlude=False)
    maw(e, 0.8, 0.17, 0.13, fb); y = front(0.36, 0.98, fb)[1]; e.solid('tears', pair(U(ell((0.38, y - 0.03, 0.96), (0.055, 0.04, 0.09)), ell((0.42, y - 0.02, 0.76), (0.05, 0.035, 0.08)), ell((0.56, y - 0.08, 1.16), (0.045, 0.045, 0.06)))), '#8fd3f4', 360, 0.02, gloss=1, glow=0.0)
    e.solid('cape', lambda P: smax(np.maximum(np.abs(np.hypot(P[:, 0], P[:, 1]) - 0.86 - 0.24 * np.clip(1.0 - P[:, 2], 0, 1) - 0.03 * np.sin(az(P) * 15)) - 0.03, np.maximum(P[:, 2] - 0.76, 0.12 - P[:, 2])), 1.25 - np.abs(az(P)), 0.03), over('#d83a34', '#9c231f', lambda P: (P[:, 1] < 0.2) * 0.0), 1100, 0.034, gloss=0.25, sway=lambda P: (0.8 - P[:, 2]) * 0.9)
    e.solid('knot', U(ball((0, -0.76, 0.5), 0.09), pair(ell((0.13, -0.74, 0.46), (0.12, 0.05, 0.08))), pair(tube([(0.1, -0.74, 0.54, 0.05), (0.5, -0.56, 0.66, 0.06), (0.78, -0.3, 0.74, 0.05)], 0.02))), '#d83a34', 360, 0.024, gloss=0.3); legs(e, 0.24, 0.5, '#6cc4a4', 0.085)
    bits(e, [(0.36, -0.36, 1.78, 0.17, 20), (-0.4, -0.3, 1.62, 0.15, -30)])

# ── world 5 ──────────────────────────────────────────────────────────────────
@egg_def('hatch-21')
def bowl(e):
    """A goldfish that walks its own bowl."""
    c = (0, 0, 1.24); b = lambda P: smax(ell(c, (0.92, 0.86, 0.82))(P), P[:, 2] - 1.8, 0.05); e.skin('body', b, over(over(grad_z('#7cc6ea', '#c6ebfa', 0.5, 1.6), '#eefaff', line(lambda P: P[:, 2] - 1.6 - 0.02 * np.sin(az(P) * 5), 0.02)), '#dff4fd', lambda P: (P[:, 2] > 1.62) * 0.75), 1300, 0.05, gloss=1)
    e.solid('rim', torus((0, 0, 1.82), 0.6, 0.075, 0.8), '#e4f6fd', 460, 0.03, gloss=1); e.decal('shine', strip2([(-0.12, 0.26), (-0.2, 0.05), (-0.16, -0.16)], [0.03, 0.05, 0.02]), -0.5, 1.44, '#ffffff', 0.012, 0.01, b, glow=0.7, occlude=False)
    y = -0.78; f = SU(0.05, ell((-0.04, y, 1.2), (0.42, 0.2, 0.28)), at(slab([(0, 0), (0.3, 0.26), (0.26, 0), (0.32, -0.24)], 0.05, 0.03), (0.32, y + 0.02, 1.2)), at(slab([(-0.2, 0), (0.0, 0.22), (0.2, 0.0)], 0.05, 0.03), (-0.02, y, 1.42)))
    e.solid('fish', f, over(grad_z('#f0761c', '#ff9c34', 0.95, 1.45), '#ffd9a0', lambda P: (P[:, 0] > 0.36) * 0.35), 900, 0.028, gloss=0.85, sway=lambda P: P[:, 0] * 1.2); e.solid('fin', at(ell((0, 0, 0), (0.13, 0.04, 0.08)), (0.08, y - 0.2, 1.12), (0, 24, 0)), '#ffb64e', 100, 0.022, gloss=0.8, sway=lambda P: P[:, 0] * 0 + 0.3)
    for i, (x, z, r) in enumerate([(-0.24, 1.28, 0.1), (-0.03, 1.3, 0.09)]): e.decal('w%d' % i, disc2(r, r, 18, 3), x, z, '#fff8e8', 0.02, 0.03, f, gloss=0.9, pid=1 + i, occlude=False); e.decal('k%d' % i, disc2(r * 0.55, r * 0.6, 14, 2), x - 0.02, z, INK, 0.055, 0.02, f, gloss=1, pid=6 + i, occlude=False); q = front(x, z, f); e.pivot(1 + i, q); e.pivot(6 + i, q)
    maw(e, 1.1, 0.06, 0.06, f, x=-0.2); e.solid('bubbles', U(ball((-0.52, -0.74, 1.52), 0.05), ball((-0.42, -0.72, 1.64), 0.035), ball((0.5, -0.72, 1.5), 0.04)), '#f2fcff', 180, 0.018, gloss=1); e.solid('legs', pair(tube([(0.32, 0, 0.6, 0.1), (0.38, -0.04, 0.3, 0.09)])), '#f0862c', 160, 0.03); shoes(e, 0.4, -0.05, '#ffcf2e', 1.35, '#e0a51a', name='boots')
    cap(e, (0.34, 0.02, 1.86), 0.5, (0, 20, 0), 8, 0.02, cracks=False)
@egg_def('hatch-22')
def bulb(e):
    """An idea. It has had others."""
    b = SU(0.2, ell((0, 0, 1.66), (0.68, 0.62, 0.66)), cone((0, 0, 0.8), 0.36, 0.46, 0.5, 0.1)); e.skin('body', b, over(grad_z('#f2b21c', '#ffe884', 0.8, 2.1), '#fff6c8', inside(oval(0, 1.6, 0.4, 0.42), 0.2)), 1300, 0.045, gloss=0.95, glow=0.22); y = front(0, 1.22, b)[1]
    e.solid('wire', U(tube([(-0.1, y - 0.0, 1.0, 0.018), (-0.14, y - 0.03, 1.16, 0.018), (-0.06, y - 0.03, 1.24, 0.018), (0, y - 0.03, 1.14, 0.018), (0.06, y - 0.03, 1.24, 0.018), (0.14, y - 0.03, 1.16, 0.018), (0.1, y - 0.0, 1.0, 0.018)])), '#d8701c', 240, 0.016, gloss=0.6, glow=0.4)
    e.solid('socket', SU(0.02, cone((0, 0, 0.44), 0.3, 0.34, 0.4, 0.05), *[torus((0, 0, z), 0.33, 0.05) for z in (0.52, 0.64, 0.76)]), '#9aa3b0', 520, 0.028, gloss=0.85, metal=0.8); hair = lambda P: np.sin(P[:, 2] * 16 + np.abs(P[:, 0]) * 14)
    e.solid('hair', lumps(pair(U(*[tube([(0.6, 0.02, 1.62, 0.17), (0.86 + d * 0.1, 0.0, 1.66 + d * 0.22, 0.13), (1.12 - abs(d) * 0.08, -0.02, 1.72 + d * 0.42, 0.03)], 0.02) for d in (-1, -0.35, 0.35, 1)])), 0.014, 16), '#f6f4f0', 960, 0.028, gloss=0.15, sway=ARM(0.6, 1.4))
    y = front(0.25, 1.68, b)[1] - 0.09; e.solid('glasses', U(pair(at(torus((0, 0, 0), 0.2, 0.026), (0.25, y, 1.68), (90, 0, 12))), tube([(-0.07, y - 0.04, 1.7, 0.024), (0.07, y - 0.04, 1.7, 0.024)]), pair(tube([(0.45, y + 0.06, 1.7, 0.022), (0.68, -0.1, 1.72, 0.022)]))), '#4a3020', 560, 0.02, gloss=0.8); e.face(z=1.68, dx=0.25, r=0.135, body=b, mz=1.38, ms=0.75, brows=6, brow_c='#f6f4f0')
    e.solid('arms', U(SU(0.03, tube([(0.42, 0, 1.0, 0.075), (0.8, -0.06, 0.92, 0.07), (0.86, -0.12, 1.16, 0.065)], 0.03), ball((0.87, -0.13, 1.24), 0.1), tube([(0.88, -0.14, 1.28, 0.04), (0.9, -0.14, 1.46, 0.036)])), SU(0.03, tube([(-0.42, 0, 1.0, 0.075), (-0.72, -0.04, 0.8, 0.07), (-0.7, -0.1, 0.6, 0.065)], 0.03), ball((-0.7, -0.11, 0.54), 0.1))), '#ffcf4e', 480, 0.026, gloss=0.6, sway=ARM(0.4, 1.3)); legs(e, 0.17, 0.5, '#ffcf4e', 0.075); cap(e, (0, 0, 2.0), 0.52, (0, 0, 0), 9, 0.08)
@egg_def('hatch-23')
def octopus(e):
    """Eight arms, six forks, no dinner."""
    b = SU(0.16, ell((0, 0, 1.66), (0.62, 0.56, 0.62)), ell((0, 0, 1.06), (0.5, 0.44, 0.34))); e.skin('body', b, blush(spots(grad_z('#d84a2c', '#ff8656', 0.7, 2.1), '#c23c22', [(1.5, 1.9, 0.07, 1), (-1.6, 1.8, 0.09, 1), (2.2, 1.6, 0.08, 1), (-2.4, 1.5, 0.07, 1), (3.0, 1.9, 0.08, 1)]), '#ffb090', 0.42, 1.42, 0.09, 0.7), 1300, 0.045, gloss=0.85)
    low = [tube([(0.3 * np.sin(a), -0.3 * np.cos(a), 0.94, 0.19), (0.66 * np.sin(a), -0.62 * np.cos(a), 0.34, 0.15), (0.98 * np.sin(a + 0.08), -0.92 * np.cos(a + 0.08), 0.1, 0.1), (1.14 * np.sin(a + 0.3), -1.06 * np.cos(a + 0.3), 0.2, 0.055)], 0.03) for a in (-0.42, 0.42, -1.25, 1.25, 2.4, -2.4)]; e.solid('legs', SU(0.05, *low), grad_z('#f0704a', '#e2552f', 0, 1.0), 1500, 0.036, gloss=0.8, sway=lambda P: (np.hypot(P[:, 0], P[:, 1]) - 0.7) * 0.7)
    up = [[(0.42, 0.04, 1.08, 0.15), (0.92, 0.0, 1.0, 0.12), (1.12, -0.06, 1.42, 0.09), (1.0, -0.1, 1.72, 0.07)], [(0.4, -0.08, 0.92, 0.14), (0.9, -0.16, 0.72, 0.11), (1.22, -0.2, 0.96, 0.075)]]; e.solid('arms', pair(SU(0.04, *[tube(p, 0.03) for p in up])), '#ee6a42', 900, 0.034, gloss=0.8, sway=ARM(0.45, 1.3))
    fork = U(tube([(0, 0, -0.18, 0.03), (0, 0, 0.16, 0.026)]), box((0, 0, 0.2), (0.09, 0.024, 0.03), 0.015), *[tube([(x, 0, 0.2, 0.02), (x, 0, 0.4, 0.014)]) for x in (-0.07, 0, 0.07)]); e.solid('forks', pair(U(at(fork, (1.0, -0.16, 1.86), (0, -10, 0)), at(fork, (1.24, -0.28, 1.12), (0, 24, 0)))), '#c4ccd8', 760, 0.018, gloss=0.95, metal=0.85, sway=ARM(0.45, 1.3))
    e.face(z=1.66, dx=0.25, r=0.165, body=b, mz=1.3, ms=0.7); cap(e, (0, 0.02, 1.96), 0.54, (0, 0, 0), 9, 0.04)
@egg_def('hatch-24')
def cactus(e):
    """Hugs for everyone."""
    rib = lambda f: (lambda P: f(P) + 0.028 * np.cos(az(P) * 14)); core = SU(0.1, ell((0, 0, 1.24), (0.7, 0.66, 0.98)), ell((0, 0, 0.7), (0.62, 0.58, 0.5))); b = rib(core)
    e.skin('body', b, over(grad_z('#2f7f34', '#66b944', 0.2, 2.1), '#23682c', lambda P: sstep(0.3, 1.0, np.cos(az(P) * 14)) * 0.55), 1900, 0.042, gloss=0.35); e.solid('arms', pair(SU(0.06, tube([(0.6, 0, 1.06, 0.17), (0.98, -0.02, 1.08, 0.165), (1.12, -0.04, 1.4, 0.16)], 0.06), *[tube([(1.12, -0.05, 1.46, 0.07), (1.12 + d, -0.06, 1.68 - abs(d) * 0.4, 0.05)]) for d in (-0.13, 0.02, 0.17)])), grad_z('#3d9038', '#66b944', 0.9, 1.6), 820, 0.034, gloss=0.35, sway=ARM(0.65, 1.3))
    th = []
    for i in range(34):
        a = i * 2.4; z = 0.45 + 1.6 * ((i * 0.618) % 1); d = np.array([np.sin(a), -np.cos(a), 0.0]); 
        if d[1] < -0.55 and z > 0.85: continue
        r = 2.0
        for _ in range(40): r -= np.clip(core(np.array([[d[0] * r, d[1] * r, z]]))[0], -0.2, 0.2) * 0.9
        th.append(tube([tuple(d * r + [0, 0, z]) + (0.02,), tuple(d * (r + 0.12) + [0, 0, z + 0.02]) + (0.006,)]))
    e.solid('thorns', U(*th), '#f6efc8', 34 * len(th), 0.013, gloss=0.3); e.face(z=1.5, dx=0.25, r=0.15, body=off(core, 0.02), mz=1.16)
    petal = lambda n, R, z, t: ring_of(at(ell((0, 0, 0), (0.17, 0.065, 0.04)), (R, 0, z), (0, -t, 0)), (0.2, 0, 2.2), n); e.solid('flower', U(petal(9, 0.15, 0.08, 24), petal(7, 0.09, 0.15, 52)), grad_z('#f0a81c', '#ffe25a', 2.2, 2.45), 760, 0.022, gloss=0.4, sway=lambda P: P[:, 2] * 0 + 0.25); e.solid('heart', ball((0.2, 0, 2.32), 0.07), '#fff3a8', 70, 0.02)
    e.solid('feet', pair(SU(0.05, ell((0.3, -0.12, 0.12), (0.18, 0.26, 0.13)), tube([(0.28, 0, 0.5, 0.16), (0.3, 0, 0.14, 0.15)]))), '#3d9038', 340, 0.034, gloss=0.35); cap(e, (-0.14, 0.02, 1.86), 0.52, (0, -16, 0), 9, 0.18, 0.95, 0, 0.1, cracks=False)
@egg_def('hatch-25')
def sleepy(e):
    """One eye, and it wants to be shut."""
    b = SU(0.2, ell((0, 0, 0.98), (0.66, 0.56, 0.72)), ell((0, -0.02, 1.7), (0.52, 0.48, 0.5))); e.skin('body', b, spots(grad_z('#5f9a34', '#a4d45c', 0.2, 2.1), '#558c30', [(1.2, 0.7, 0.07, 1), (-1.1, 0.9, 0.09, 1), (1.9, 1.3, 0.09, 1), (-2.2, 1.1, 0.1, 1), (2.8, 0.8, 0.1, 1), (0.8, 0.5, 0.05, 1), (-0.7, 0.5, 0.06, 1)]), 1300, 0.05, gloss=0.55)
    x, z, r = 0, 1.72, 0.27; piv = front(x, z, b); [e.pivot(k, piv) for k in (1, 2, 6, 7)]; kw = dict(body=b, occlude=False)
    e.decal('rim', disc2(r * 1.1, r * 1.1, 26, 2), x, z, INK, 0.006, 0.012, gloss=0.25, pid=1, **kw); e.decal('eye', disc2(r, r, 26, 3), x, z, '#fff6e2', 0.016, 0.06, gloss=0.85, pid=1, **kw); e.decal('iris', disc2(0.15, 0.15, 22, 3), x, z - 0.05, over('#6a4a24', INK, lambda P: 1 - sstep(0.07, 0.09, np.hypot(P[:, 0], P[:, 2] - z + 0.05))), 0.08, 0.03, gloss=0.95, pid=6, **kw); e.decal('spark', disc2(0.045, 0.05, 10, 1), x - 0.05, z + 0.01, '#ffffff', 0.12, 0.006, glow=1, pid=6, **kw)
    lids(e, z, 0, r, '#8cc04a', b, 0.5, only=(1,)); maw(e, 1.18, 0.2, 0.2, b); teeth_row(e, 1.36, b, 0.1, 2, 0.08, up=False, lift=0.02); teeth_row(e, 1.0, b, 0.09, 2, 0.07, lift=0.02)
    e.solid('arms', U(SU(0.04, tube([(0.6, 0, 1.12, 0.11), (0.92, -0.14, 1.14, 0.1), (0.72, -0.4, 1.42, 0.09), (0.5, -0.56, 1.46, 0.09)], 0.04), ball((0.46, -0.58, 1.44), 0.11)), SU(0.04, tube([(-0.62, 0, 1.08, 0.11), (-0.8, -0.06, 0.76, 0.1), (-0.76, -0.12, 0.54, 0.09)], 0.04), ball((-0.76, -0.13, 0.48), 0.11))), '#8cc04a', 640, 0.03, gloss=0.55, sway=ARM(0.55, 1.2)); e.solid('legs', pair(tube([(0.28, 0, 0.44, 0.13), (0.32, -0.02, 0.2, 0.12)])), '#7ab040', 160, 0.03)
    sl = pair(SU(0.03, ell((0.36, -0.18, 0.15), (0.23, 0.34, 0.16)), ball((0.24, -0.34, 0.3), 0.075), ball((0.48, -0.34, 0.3), 0.075))); e.solid('slippers', lumps(sl, 0.01, 18), '#a8703c', 720, 0.028, gloss=0.1); e.solid('snouts', pair(ell((0.36, -0.5, 0.15), (0.09, 0.05, 0.07))), '#f0d8b0', 160, 0.022); e.solid('beads', U(pair(ball((0.36, -0.55, 0.18), 0.03)), pair(ball((0.28, -0.46, 0.24), 0.026)), pair(ball((0.44, -0.46, 0.24), 0.026))), INK, 240, 0.014, gloss=1)
    e.solid('nightcap', tube([(0, 0, 2.0, 0.5), (-0.06, 0, 2.26, 0.36), (-0.34, -0.02, 2.4, 0.24), (-0.74, -0.06, 2.16, 0.15), (-0.92, -0.08, 1.74, 0.08)], 0.05), over('#f7ead2', '#b48a94', lambda P: (np.sin(P[:, 0] * 17 - P[:, 2] * 9) > 0.1) * 1.0), 1100, 0.03, gloss=0.1, sway=lambda P: (-P[:, 0] - 0.2) * 1.3); e.solid('pompom', lumps(ball((-0.94, -0.08, 1.6), 0.15), 0.02, 16), '#fdf8ec', 200, 0.028, gloss=0.05, sway=lambda P: P[:, 0] * 0 + 0.95); e.solid('cuff', torus((0, 0, 2.0), 0.46, 0.1, 1.0), '#f7ead2', 420, 0.03, gloss=0.1)
    cap(e, (0.22, 0.02, 2.08), 0.42, (0, 22, 0), 8, 0.14, cracks=False)

# ── world 6 ──────────────────────────────────────────────────────────────────
@egg_def('hatch-26')
def sock(e):
    """Grandpa, before he was darned."""
    b = SU(0.16, tube([(0, 0.02, 0.2, 0.5), (0, 0.02, 0.9, 0.5), (0, 0, 1.5, 0.5)]), ell((0, -0.08, 1.74), (0.54, 0.54, 0.46))); st = lambda P: np.where(((np.floor((P[:, 2] + 0.03 * np.sin(az(P) * 3)) / 0.21) % 2) == 0)[:, None], C('#cf3f34'), C('#f6e8cc')) * (0.93 + 0.07 * np.sin(az(P) * 46))[:, None]
    e.skin('body', lambda P: smax(b(P), 0.03 - P[:, 2], 0.05), st, 1500, 0.045, gloss=0.08); e.solid('cuff', lambda P: torus((0, 0.02, 0.13), 0.5, 0.11, 1.1)(P) + 0.014 * np.sin(az(P) * 30), '#c23a30', 560, 0.03, gloss=0.05)
    for i, (x, c, r) in enumerate([(-0.21, '#4f78b8', 0.15), (0.21, '#8a5a34', 0.13)]):
        y = front(x, 1.78, b)[1] - 0.03; bt = D(at(cone((0, 0, 0), r, r * 0.94, 0.06, 0.02), (x, y + 0.02, 1.78), (90, 0, 0)), U(*[at(cone((dx, dz, -0.1), 0.022, 0.022, 0.4, 0.005), (x, y, 1.78), (90, 0, 0)) for dx in (-0.045, 0.045) for dz in (-0.045, 0.045)]), 0.006); e.solid('button%d' % i, bt, c, 420, 0.014, gloss=0.8); e.solid('thread%d' % i, U(tube([(x - 0.045, y - 0.05, 1.735, 0.012), (x + 0.045, y - 0.05, 1.825, 0.012)]), tube([(x - 0.045, y - 0.05, 1.825, 0.012), (x + 0.045, y - 0.05, 1.735, 0.012)])), '#2b1a10', 80, 0.01)
    e.solid('brows', pair(at(ell((0, 0, 0), (0.17, 0.06, 0.055)), (0.22, front(0.22, 1.99, b)[1] - 0.02, 1.99), (0, 16, 0))), '#fbfaf6', 160, 0.022, gloss=0.1); y = front(0, 1.52, b)[1]
    e.solid('beard', lumps(SU(0.06, ell((0, y - 0.02, 1.32), (0.34, 0.15, 0.32)), tube([(0, y - 0.06, 1.1, 0.16), (0.03, y - 0.1, 0.84, 0.04)]), pair(tube([(0.06, y - 0.12, 1.56, 0.09), (0.3, y - 0.06, 1.52, 0.07), (0.46, y + 0.06, 1.62, 0.025)], 0.02))), 0.012, 17), over('#fdfcf8', '#d8d2c8', lambda P: (np.sin(P[:, 0] * 34 + P[:, 2] * 7) > 0.5) * 0.6), 900, 0.028, gloss=0.1, sway=lambda P: (1.3 - P[:, 2]) * 0.8)
    band = lambda P: np.where(((np.floor((np.abs(P[:, 0]) * 0.8 + P[:, 2]) / 0.15) % 2) == 0)[:, None], C('#cf3f34'), C('#f6e8cc')); e.solid('arms', U(tube([(-0.44, 0, 1.1, 0.14), (-0.78, -0.14, 0.9, 0.12), (-0.86, -0.34, 0.86, 0.12)], 0.04), tube([(0.44, 0, 1.12, 0.14), (0.84, 0, 0.98, 0.12), (0.56, -0.24, 0.72, 0.12)], 0.04)), band, 720, 0.028, gloss=0.08, sway=ARM(0.45, 1.1)); e.solid('cane', tube([(-0.9, -0.42, 0.03, 0.045), (-0.88, -0.42, 0.86, 0.045), (-0.9, -0.42, 1.04, 0.05), (-1.02, -0.42, 1.12, 0.05), (-1.14, -0.42, 1.02, 0.045)]), '#7a4a26', 320, 0.024, gloss=0.5); cap(e, (0, -0.02, 2.0), 0.5, (0, 0, 0), 9, 0.08)
@egg_def('hatch-27')
def ghost(e):
    """A bedsheet with cold feet."""
    fold = lambda P: 0.05 * np.sin(az(P) * 9) * sstep(1.5, 0.4, P[:, 2]); b = SU(0.16, lambda P: ell((0, 0, 1.78), (0.48, 0.46, 0.5))(P), lambda P: cone((0, 0, 0.46), 0.78, 0.44, 1.4, 0.06)(P) + fold(P)); hem = lambda P: 0.52 + 0.07 * np.sin(az(P) * 9 + 1.2)
    e.skin('body', lambda P: smax(b(P), hem(P) - P[:, 2], 0.04), over(grad_z('#d4d8e6', '#ffffff', 0.5, 1.5), '#b9c0d6', lambda P: sstep(0.3, 1, np.sin(az(P) * 9 + np.pi)) * sstep(1.4, 0.6, P[:, 2]) * 0.6), 1700, 0.045, gloss=0.12, sway=lambda P: (1.1 - P[:, 2]) * 0.6)
    e.solid('sleeves', pair(lambda P: smax(tube([(0.36, 0, 1.46, 0.2), (0.78, -0.03, 1.56, 0.2), (1.06, -0.05, 1.42, 0.22)], 0.06)(P) + 0.03 * np.sin(P[:, 0] * 16), 0, 0.01)), grad_z('#d9deec', '#ffffff', 1.1, 1.6), 620, 0.034, gloss=0.12, sway=ARM(0.4, 1.4)); e.solid('drape', pair(slab([(0.5, 1.5), (1.24, 1.42), (1.22, 1.16), (1.06, 1.02), (0.94, 1.14), (0.8, 0.96), (0.66, 1.1), (0.52, 1.02)], 0.06, 0.05)), '#e6eaf4', 460, 0.032, gloss=0.12, sway=ARM(0.4, 1.4))
    for s in (-1, 1): e.decal('hole%d' % s, disc2(0.13, 0.17, 20, 3), s * 0.19, 1.8, '#1f1a28', 0.012, 0.012, b, pid=1 if s < 0 else 2, occlude=False); e.pivot(1 if s < 0 else 2, front(s * 0.19, 1.8, b)); e.decal('spark%d' % s, disc2(0.04, 0.05, 10, 1), s * 0.19 - 0.04, 1.87, '#ffffff', 0.04, 0.006, b, glow=1, pid=6 if s < 0 else 7, occlude=False); e.pivot(6 if s < 0 else 7, front(s * 0.19, 1.8, b))
    e.decal('oh', disc2(0.095, 0.15, 20, 3), 0, 1.4, '#1f1a28', 0.012, 0.01, b, occlude=False); e.solid('shins', pair(tube([(0.24, 0, 0.66, 0.09), (0.27, -0.02, 0.4, 0.085)])), '#f4c9a8', 140, 0.028); sk = pair(SU(0.05, tube([(0.27, -0.02, 0.44, 0.11), (0.28, -0.02, 0.14, 0.11)]), ell((0.29, -0.16, 0.1), (0.125, 0.25, 0.1)))); e.solid('socks', sk, over('#fdfaf2', '#d23a34', lambda P: ((np.floor(P[:, 2] / 0.075) % 2 == 0) & (P[:, 2] > 0.16)) * 1.0), 560, 0.026, gloss=0.05)
    cap(e, (0, 0.02, 1.98), 0.46, (0, 0, 0), 9, 0.16, 0.95, 0.18, 0.1)
@egg_def('hatch-28')
def horse(e):
    """A chess knight on wheels, startled by the board."""
    grain = lambda P: (np.sin(P[:, 2] * 22 + 3 * np.sin(P[:, 0] * 5 + P[:, 1] * 4)) > 0.6) * 0.5; wood = over(grad_z('#9a5c2a', '#cf8e4c', 0.3, 2.2), '#7a441c', grain); k = dict(gloss=0.5)
    e.skin('body', SU(0.05, cone((0, 0, 0.34), 0.72, 0.62, 0.2, 0.06), cone((0, 0, 0.52), 0.6, 0.38, 0.3, 0.06), torus((0, 0, 0.8), 0.4, 0.09)), wood, 900, 0.045, **k)
    neck = SU(0.12, tube([(0, 0.06, 0.8, 0.36), (0, 0.16, 1.2, 0.36), (0, 0.08, 1.66, 0.34), (0, -0.06, 1.96, 0.32)], 0.08, (0, 1.15)), tube([(0, -0.06, 1.98, 0.34), (0, -0.42, 1.78, 0.27), (0, -0.74, 1.58, 0.22)], 0.08)); e.solid('head', neck, wood, 1500, 0.036, **k); e.solid('jaw', tube([(0, -0.3, 1.6, 0.2), (0, -0.62, 1.32, 0.13)]), wood, 260, 0.032, **k); e.solid('inner', ell((0, -0.62, 1.46), (0.15, 0.16, 0.1)), '#6e2422', 120, 0.028); e.solid('teeth', U(box((0, -0.82, 1.45), (0.1, 0.03, 0.05), 0.015), box((0, -0.72, 1.4), (0.08, 0.03, 0.04), 0.015)), '#fff8e6', 140, 0.018, gloss=0.8)
    e.solid('ears', pair(at(cone((0, 0, 0), 0.11, 0.015, 0.32), (0.18, 0.04, 2.2), (-6, 10, 0))), '#b87638', 200, 0.026, **k); e.solid('mane', U(*[at(box((0, 0, 0), (0.085, 0.16, 0.11), 0.06), (0, y, z), (r, 0, 0)) for y, z, r in ((-0.1, 2.32, 20), (0.16, 2.22, -20), (0.36, 1.98, -50), (0.46, 1.7, -75), (0.5, 1.42, -90), (0.5, 1.14, -95))]), '#6e3c18', 620, 0.03, gloss=0.4, sway=lambda P: P[:, 1] * 0.5)
    e.solid('nostrils', pair(ell((0.11, -0.9, 1.64), (0.035, 0.03, 0.045))), '#4a260e', 100, 0.016); e.face(z=1.98, dx=0.2, r=0.145, body=SU(0.03, neck, pair(ball((0.2, -0.24, 1.98), 0.16))), mouth=False); hw = dict(gloss=0.75); W = [at(torus((0, 0, 0), 0.17, 0.075), (x, y, 0.24), (0, 90, 0)) for x in (-0.68, 0.68) for y in (-0.4, 0.4)]
    e.solid('wheels', U(*W, *[at(cone((0, 0, -0.05), 0.16, 0.16, 0.1, 0.02), (x, y, 0.24), (0, 90, 0)) for x in (-0.68, 0.68) for y in (-0.4, 0.4)]), '#d23a34', 1000, 0.03, **hw); e.solid('hubs', U(*[ball((x, y, 0.24), 0.065) for x in (-0.75, 0.75) for y in (-0.4, 0.4)]), '#ffc93a', 240, 0.022, **GOLD); e.solid('axles', U(*[tube([(-0.66, y, 0.24, 0.05), (0.66, y, 0.24, 0.05)]) for y in (-0.4, 0.4)]), '#5a5148', 160, 0.026)
    cap(e, (0.02, 0.14, 2.06), 0.4, (-14, 12, 0), 8, 0.16, cracks=False)
@egg_def('hatch-29')
def trophy(e):
    """First place, and off it goes."""
    b = lambda P: smax(SU(0.1, ell((0, 0, 1.6), (0.68, 0.64, 0.84)), cone((0, 0, 0.72), 0.12, 0.2, 0.3, 0.04))(P), P[:, 2] - 1.94, 0.04); gd = dict(gloss=0.92, metal=0.55); e.skin('body', b, blush(grad_z('#e09a14', '#ffd548', 0.8, 1.9), '#f08a4a', 0.46, 1.42, 0.09, 0.5), 1300, 0.045, **gd); e.solid('lip', torus((0, 0, 1.94), 0.62, 0.075), '#ffdc5e', 460, 0.03, **gd)
    e.solid('foot', SU(0.04, cone((0, 0, 0.5), 0.36, 0.3, 0.12, 0.04), cone((0, 0, 0.6), 0.22, 0.1, 0.16, 0.03), torus((0, 0, 0.78), 0.12, 0.05)), '#f2b524', 460, 0.03, **gd); e.solid('handles', pair(tube([(0.62, 0, 1.78, 0.07), (0.94, 0, 1.9, 0.075), (1.08, 0, 1.6, 0.075), (0.86, 0, 1.28, 0.07), (0.6, 0, 1.2, 0.06)], 0.02)), '#ffcf3e', 520, 0.028, **gd)
    for s in (-1, 1): e.decal('glad%d' % s, strip2([(-0.13, -0.045), (0, 0.05), (0.13, -0.045)], [0.022, 0.036, 0.022]), s * 0.27, 1.66, INK, 0.012, 0.02, b, occlude=False)
    a = np.linspace(np.pi, 2 * np.pi, 15); D_ = [(0.24 * np.cos(t), 0.25 * np.sin(t)) for t in a] + [(0.14, 0.03), (0, 0.04), (-0.14, 0.03)]; e.decal('grin-rim', rings2([(x * 1.12, y * 1.12) for x, y in D_], 2), 0, 1.44, INK, 0.008, 0.004, b, occlude=False); e.decal('grin', rings2(D_, 6), 0, 1.44, over(over('#7a1e1c', '#ec6a5e', lambda P: 1 - sstep(0.12, 0.15, np.hypot(P[:, 0], P[:, 2] - 1.2))), '#ffffff', lambda P: sstep(1.395, 1.41, P[:, 2])), 0.02, 0.004, b, occlude=False)
    y = '#ffcf3e'; e.solid('arms', U(SU(0.03, tube([(0.52, -0.1, 1.06, 0.075), (0.84, -0.2, 0.92, 0.07), (1.04, -0.3, 1.1, 0.07)], 0.03), ball((1.07, -0.32, 1.16), 0.11)), SU(0.03, tube([(-0.52, -0.1, 1.06, 0.075), (-0.86, -0.1, 0.94, 0.07), (-1.0, 0.04, 0.72, 0.07)], 0.03), ball((-1.02, 0.06, 0.66), 0.11))), y, 480, 0.028, sway=ARM(0.5, 1.4), **gd)
    e.solid('legs', U(SU(0.04, tube([(0.14, 0, 0.56, 0.08), (0.36, -0.22, 0.42, 0.075), (0.4, -0.2, 0.12, 0.07)], 0.03), ell((0.42, -0.32, 0.09), (0.13, 0.22, 0.09))), SU(0.04, tube([(-0.14, 0, 0.56, 0.08), (-0.34, 0.08, 0.36, 0.075), (-0.62, 0.22, 0.36, 0.07)], 0.03), ell((-0.72, 0.22, 0.3), (0.1, 0.14, 0.18)))), y, 520, 0.028, **gd); cap(e, (0, 0, 2.02), 0.56, (0, 0, 0), 9, 0.0)
@egg_def('hatch-30')
def boss_baby(e):
    """The first egg of them all. It is not impressed."""
    b = at(egg, (0, 0, 0.26), (0, 0, 0), 0.84); e.skin('body', b, blush(grad_z('#34353c', '#62636c', 0.2, 2.0), '#a85a58', 0.5, 1.2, 0.1, 0.5), 1300, 0.055, gloss=0.65); e.face(z=1.42, dx=0.28, r=0.165, body=b, mouth=False, halo='#7c7c84', brows=-20, brow_c='#121216'); lids(e, 1.42, 0.28, 0.165, '#4c4d56', b, 0.42, 10)
    k = 1.72; cp = lambda P: smax(np.abs(b(P) - 0.05) - 0.06, k - P[:, 2], 0.03); st = lambda P: np.where(((np.floor((az(P) + np.pi / 6) / (np.pi / 3)) % 2) == 0)[:, None], C('#d8392e'), C('#fbf0d8')); e.skin('cap', cp, st, 700, 0.04, gloss=0.4); e.solid('band', lambda P: np.hypot(P[:, 2] - k, b(P) - 0.07) - 0.045, '#a82a22', 300, 0.03)
    e.solid('peak', lambda P: smax(np.maximum(np.abs(P[:, 2] - k + 0.01 + 0.06 * (-P[:, 1] - 0.7)) - 0.03, np.abs(az(P)) - 0.8), np.maximum(b(P) - 0.32, -b(P) - 0.02), 0.03), '#d8392e', 260, 0.03, gloss=0.4); e.solid('stem', U(cone((0, 0, 2.24), 0.05, 0.04, 0.2), ball((0, 0, 2.5), 0.065)), '#ffc93a', 140, 0.024, **GOLD); e.solid('blades', U(at(ell((0.34, 0, 0), (0.34, 0.11, 0.03)), (0, 0, 2.47), (18, 0, 20)), at(ell((-0.34, 0, 0), (0.34, 0.11, 0.03)), (0, 0, 2.47), (-18, 0, 20))), '#bfe3dc', 260, 0.022, gloss=0.8, pid=20)
    y = front(0, 1.0, b)[1]; e.solid('dummy', SU(0.02, at(ell((0, 0, 0), (0.25, 0.06, 0.17)), (0, y - 0.05, 1.0)), ball((0, y - 0.12, 1.0), 0.09)), '#ffcf3e', 320, 0.026, gloss=0.8); e.solid('ring', at(torus((0, 0, 0), 0.13, 0.034), (0, y - 0.2, 0.9), (78, 0, 0)), '#f2a81c', 260, 0.02, gloss=0.8); e.solid('arms', pair(SU(0.04, tube([(0.74, 0, 1.1, 0.11), (1.0, -0.06, 0.84, 0.1), (0.96, -0.14, 0.62, 0.09)], 0.04), ball((0.95, -0.16, 0.56), 0.13))), '#45464e', 460, 0.03, gloss=0.6, sway=ARM(0.75, 1.5)); legs(e, 0.3, 0.42, '#45464e', 0.1)


# ── what the enemy's eggs put on for another round (src/game/snap/looks.ts): they fit the plain egg and ride on its pose ──
@egg_def('extra-bow')
def x_bow(e): Y = front(0, 0.76)[1] - 0.13; bow(e, 0.76, '#2f86d8', 1.15, y=Y); y = Y - 0.075; e.skin('dots', pair(U(ball((0.17, y, 0.78), 0.035), ball((0.31, y - 0.005, 0.74), 0.035))), '#fff4dc', 120, 0.016, gloss=0.5)
@egg_def('extra-tache')
def x_tache(e):
    y = front(0, 1.19)[1] - 0.05; e.skin('tache', pair(SU(0.05, ell((0.11, y, 1.18), (0.14, 0.08, 0.062)), tube([(0.18, y, 1.175, 0.06), (0.36, y + 0.05, 1.1, 0.05), (0.53, y + 0.12, 1.2, 0.022)], 0.03))), '#6a3a1a', 520, 0.024, gloss=0.35)
@egg_def('extra-shades')
def x_shades(e):
    y = front(0.33, 1.54)[1] - 0.1; e.skin('rims', U(pair(at(torus((0, 0, 0), 0.27, 0.035), (0.34, y, 1.53), (90, 0, 18))), tube([(-0.09, y - 0.07, 1.57, 0.03), (0.09, y - 0.07, 1.57, 0.03)]), pair(tube([(0.59, y + 0.1, 1.55, 0.028), (0.93, -0.1, 1.58, 0.028)]))), '#ff8a2c', 720, 0.022, gloss=0.8)
@egg_def('extra-medal')
def x_medal(e):
    y = front(0, 0.66)[1]; e.skin('ribbon', cord(lambda P: P[:, 2] - 1.02 + 0.42 * np.clip(-P[:, 1], 0, 1) ** 1.5, 0.055, 0.08, egg, 1.5), '#2f86d8', 620, 0.03, gloss=0.3); e.solid('disc', at(cone((0, 0, -0.04), 0.19, 0.19, 0.08, 0.025), (0, y - 0.13, 0.56), (84, 0, 0)), '#ffc93a', 260, 0.024, **GOLD); e.solid('star', at(slab(star(5, 0.12, 0.055), 0.03), (0, y - 0.19, 0.56)), '#fff0b8', 140, 0.016, **GOLD)
@egg_def('extra-lei')
def x_lei(e):
    z = lambda a: 0.92 - 0.2 * np.cos(a); pts = [(a, z(a)) for a in np.arange(12) * 2 * np.pi / 12]; col = ['#ff6f9c', '#ffd34d', '#fff4dc']; out = [[], [], []]
    for i, (a, zz) in enumerate(pts):
        d = np.array([np.sin(a), -np.cos(a), 0]); r = 2.0
        for _ in range(40): r -= np.clip(egg(np.array([[d[0] * r, d[1] * r, zz]]))[0], -0.2, 0.2) * 0.9
        c = d * (r + 0.11) + [0, 0, zz]; out[i % 3].append(at(U(*[ell((0.1 * np.cos(t), 0, 0.1 * np.sin(t)), (0.085, 0.05, 0.085)) for t in np.arange(5) * 1.2566], ball((0, -0.03, 0), 0.055)), c, (0, 0, np.degrees(a))))
    e.solid('string', cord(lambda P: P[:, 2] - 0.92 + 0.2 * np.clip(-P[:, 1] / np.maximum(np.hypot(P[:, 0], P[:, 1]), 0.2), -1, 1), 0.045, 0.06, egg, 1.4), '#4f9a4a', 420, 0.03)
    for i in range(3): (e.skin if i == 0 else e.solid)('fl%d' % i, U(*out[i]), col[i], 640, 0.026, gloss=0.3)
@egg_def('extra-scarf')
def x_scarf(e):
    st = lambda P: np.where((np.floor((az(P) + P[:, 2] * 0.5) / 0.32) % 2 == 0)[:, None], C('#3f9a6a'), C('#fff0cc')); e.skin('scarf', cord(lambda P: P[:, 2] - 0.86 + 0.1 * np.clip(-P[:, 1], 0, 1), 0.15, 0.06), st, 900, 0.036, gloss=0.1)
    e.solid('tail', wrap(lambda P: np.maximum(poly2([(0.24, 0.8), (0.46, 0.8), (0.56, 0.24), (0.26, 0.2)])(P[:, [0, 2]]), P[:, 1]), 0.03, 0.17, 0.05), over('#3f9a6a', '#fff0cc', lambda P: ((P[:, 2] > 0.36) & (P[:, 2] < 0.46)) * 1.0), 300, 0.028, gloss=0.1, sway=lambda P: (0.7 - P[:, 2]) * 0.8)
@egg_def('extra-tie')
def x_tie(e):
    # (it lies on the round belly, thinner than a coat, so that one closes over its tip)
    on = lambda pts, a, b: wrap(lambda P: np.maximum(poly2(pts)(P[:, [0, 2]]), P[:, 1]), a, b, 0.03); f = U(on([(-0.1, 0.9), (0.1, 0.9), (0.06, 0.72), (-0.06, 0.72)], -0.02, 0.12), on([(-0.055, 0.76), (0.055, 0.76), (0.15, 0.36), (0, 0.2), (-0.15, 0.36)], -0.02, 0.055))
    e.skin('tie', f, over('#d8392e', '#ffd34d', lambda P: (np.sin((P[:, 2] + P[:, 0] * 0.8) * 34) > 0.72) * 1.0), 520, 0.022, gloss=0.4); e.solid('collar', cord(lambda P: P[:, 2] - 0.9 + 0.05 * np.clip(-P[:, 1], 0, 1), 0.045, 0.01), '#fff8ea', 420, 0.028, gloss=0.2)
@egg_def('extra-plaster')
def x_plaster(e):
    for i, t in enumerate((38, -52)): e.decal('strip%d' % i, rings2([(0.18 * np.sign(np.cos(a)) * min(1, abs(np.cos(a)) * 1.25), 0.058 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 22, endpoint=False)], 3), 0.64, 1.15, over('#f2bd8c', '#fbe3c4', lambda P: np.hypot(P[:, 0] - 0.64, P[:, 2] - 1.15) < 0.07), 0.03 + 0.02 * i, 0.012, egg, turn=t, gloss=0.2, occlude=False)
    e.skin('pin', wrap(lambda P: np.hypot(P[:, 0] + 0.62, P[:, 2] - 1.14) + 9 * (P[:, 1] > 0) - 0.001, 0, 0.01), '#fff4dc', 40, 0.03) if False else e.solid('freckles', U(*[ball((x, front(x, z)[1], z), 0.028) for x, z in ((-0.6, 1.2), (-0.7, 1.12), (-0.56, 1.08))]), '#c9604a', 90, 0.014, gloss=0.2)

# ── the special units: the piece keeps its body and costume up to the neck, and wears one of these for a head ──────────
# (view3d/eggs.ts cuts the egg at NECK; pivot 0 is where the head's effect sits, e.g. the burning end of the fuse)
NECK, HC, HR = 1.0, np.array([0, 0, 1.78]), 0.86
def neck(e, c, metal=0.0, gloss=0.5, r=0.115): e.solid('collar', SU(0.03, torus((0, 0, NECK), 0.98, r, 0.85), ell((0, 0, 0.94), (0.96, 0.96, 0.2))), c, 620, 0.036, gloss=gloss, metal=metal)
@egg_def('head-bomb')
def h_bomb(e):
    b = ball(HC, HR); e.skin('head', b, grad_z('#1c1b22', '#45434f', 1.0, 2.6), 1300, 0.045, gloss=0.95); neck(e, '#e8b13a', 0.9, 0.8); e.face(z=1.82, dx=0.33, r=0.2, body=b, brows=-20, brow_c='#0d0c10', mouth=False, halo='#7a7884'); e.mouths(1.4, 1.0, '#fff0d2', b)
    e.solid('cap', SU(0.02, cone((0, 0, 2.52), 0.3, 0.27, 0.22, 0.05), torus((0, 0, 2.72), 0.25, 0.05)), '#e8b13a', 380, 0.028, **GOLD); p = [(0, 0, 2.7, 0.065), (0.02, 0, 2.98, 0.06), (0.2, -0.02, 3.16, 0.058), (0.42, -0.04, 3.1, 0.055)]
    e.solid('fuse', tube(p), over('#d9b27a', '#8c6334', lambda P: (np.sin(P[:, 2] * 46 + P[:, 0] * 46) > 0.2) * 0.9), 420, 0.02, gloss=0.1); e.solid('ember', ball((0.45, -0.045, 3.09), 0.07), '#ff9a2a', 90, 0.022, glow=1); e.pivot(0, (0.48, -0.05, 3.09))
@egg_def('head-glue')
def h_glue(e):
    drip = lambda P: 0.98 + 0.16 * np.sin(az(P) * 5 + 0.7) + 0.09 * np.sin(az(P) * 9 + 2); b = SU(0.14, ball(HC + [0, 0, -0.04], HR * 0.98), ell((0, 0, 2.6), (0.22, 0.22, 0.24))); over_ = lambda P: smax(np.minimum(b(P), np.abs(egg(P) - 0.1) - 0.09), drip(P) - 0.42 - P[:, 2], 0.08)
    e.skin('head', lumps(b, 0.012, 5), grad_z('#3f9a3a', '#9be05a', 1.0, 2.6), 1300, 0.045, gloss=1); e.solid('slime', lambda P: smax(over_(P), P[:, 2] - 1.24, 0.1), '#6cc94e', 1700, 0.036, gloss=1); e.face(z=1.86, dx=0.32, r=0.2, body=b, mz=1.42)
    e.solid('drops', U(ell((0.92, -0.5, 0.42), (0.07, 0.07, 0.11)), ell((-0.86, -0.62, 0.5), (0.06, 0.06, 0.1))), '#6cc94e', 160, 0.024, gloss=1); e.solid('bubbles', U(ball((0.5, -0.42, 2.3), 0.1), ball((-0.44, -0.3, 2.42), 0.075), ball((0.62, 0.1, 2.18), 0.07)), '#b6ee7c', 260, 0.022, gloss=1); e.pivot(0, (0, 0, 2.8))
@egg_def('head-orbit')
def h_orbit(e):
    b = ball(HC, 0.76); p = over(over(grad_z('#3a4fa8', '#6f8fe8', 1.1, 2.5), '#a9c4ff', lambda P: (np.sin(P[:, 2] * 9 + 0.5 * np.sin(az(P) * 3)) > 0.55) * 0.7), '#27357c', lambda P: (np.sin(P[:, 2] * 9 + 2.4 + 0.5 * np.sin(az(P) * 3)) > 0.8) * 0.6)
    e.skin('head', b, p, 1200, 0.045, gloss=0.7); neck(e, '#d9e2f2', 0.7, 0.8); e.face(z=1.8, dx=0.3, r=0.185, body=b, mz=1.42)
    tilt = (14, -12, 0); ring = lambda P: smax(np.abs(np.hypot(P[:, 0], P[:, 1]) - 1.12) - 0.13, np.abs(P[:, 2]) - 0.025, 0.02); e.solid('ring', at(ring, HC + [0, 0, -0.02], tilt), lambda P: np.where((np.abs(np.hypot(P[:, 0], P[:, 1]) - 1.1) < 0.035)[:, None], C('#8a6fc8'), C('#ffd98a')), 1000, 0.026, gloss=0.6)
    m = U(*[D(ball((1.34 * np.cos(a), 1.34 * np.sin(a), 2.06), r), ball((1.34 * np.cos(a) - 0.06, 1.34 * np.sin(a) - r * 1.02, 2.12), r * 0.4)) for a, r in ((0.0, 0.17),)]); e.solid('moon', m, over('#fff6da', '#d9c79a', lambda P: (np.sin(P[:, 0] * 21) * np.sin(P[:, 2] * 25) > 0.55) * 0.7), 300, 0.026, gloss=0.4, pid=20); e.pivot(0, (0, 0, 2.7))
def gem(c, R, n, h, seed=1):
    """A cut stone: planes all round."""
    rng = np.random.default_rng(seed); N = []
    for ring, tz in ((n, 0.0), (n, 0.62), (n, -0.62), (max(3, n // 2), 1.6)):
        for i in range(ring): a = 2 * np.pi * (i + 0.5 * (tz != 0)) / ring + 0.2; v = np.array([np.cos(a), np.sin(a), tz]); N.append((v / ln(v), rng.uniform(0.94, 1.03)))
    c = np.array(c, float); return lambda P: np.max([(((P - c) / [1, 1, h]) @ v) - R * k for v, k in N], axis=0) * min(1, h)
@egg_def('head-freezer')
def h_freezer(e):
    b = gem(HC, 0.8, 8, 1.06); ice = lambda P: over(grad_z('#7cc6ea', '#e6f8ff', 1.0, 2.6), '#ffffff', lambda Q: (np.sin(Q[:, 0] * 7 + Q[:, 2] * 5) > 0.75) * 0.35)(P); e.skin('head', b, ice, 1500, 0.034, gloss=1)
    e.solid('spikes', U(*[at(gem((0, 0, 0), r, 6, 2.6, 2 + i), (x, y, z), (rx, ry, 0)) for i, (x, y, z, r, rx, ry) in enumerate(((0, 0, 2.62, 0.17, 0, 0), (0.34, -0.06, 2.5, 0.13, 4, 24), (-0.36, 0, 2.48, 0.135, 0, -26), (0.1, 0.34, 2.5, 0.12, -26, 8), (-0.14, -0.3, 2.52, 0.1, 22, -8)))]), '#bfeaff', 700, 0.02, gloss=1); neck(e, '#f4fcff', 0, 0.3, 0.13)
    e.solid('icicles', U(*[at(cone((0, 0, 0), 0.075, 0.008, h), (1.03 * np.sin(a), -1.03 * np.cos(a), 0.98), (180, 0, 0)) for a, h in zip(np.arange(14) * 2 * np.pi / 14, (0.3, 0.2, 0.36, 0.22) * 4)]), '#d8f3ff', 560, 0.022, gloss=1); f = off(ell(HC, (0.79, 0.77, 0.86)), 0.0); e.face(z=1.82, dx=0.31, r=0.19, body=SU(0.01, b, f), mz=1.42); e.pivot(0, (0, 0, 2.9))
@egg_def('head-light')
def h_light(e):
    """Light as a feather: a ball of down with wings of its own."""
    b = ball(HC, 0.74); e.skin('head', lumps(b, 0.035, 9), grad_z('#d9e4f2', '#ffffff', 1.0, 2.2), 1500, 0.045, gloss=0.1); e.solid('ruff', lumps(torus((0, 0, 1.0), 0.92, 0.17, 0.8), 0.03, 11), '#ffffff', 900, 0.036, gloss=0.05); e.face(z=1.8, dx=0.29, r=0.18, body=off(b, 0.02), mz=1.42)
    fe = lambda L, w: ell((L / 2, 0, 0), (L / 2, 0.045, w)); wing = U(*[at(fe(L, w), (0, 0.02 * i, 0), (0, -a, 0)) for i, (L, w, a) in enumerate(((0.86, 0.13, 58), (0.94, 0.14, 34), (0.86, 0.13, 10), (0.66, 0.11, -14)))]); e.solid('wings', pair(at(wing, (0.62, 0.3, 1.62), (0, 0, 16))), over('#ffffff', '#a9c4e8', lambda P: sstep(1.05, 1.5, np.abs(P[:, 0])) * 0.8), 1100, 0.028, gloss=0.25, sway=lambda P: (np.abs(P[:, 0]) - 0.6) * 1.2)
    e.solid('neck', ell((0, 0, 0.94), (0.97, 0.97, 0.2)), '#eef3fb', 420, 0.036, gloss=0.1)
    e.solid('plumes', U(*[tube([(0.02 * s, 0, 2.44, 0.07), (0.12 * s, 0.02, 2.74, 0.09), (0.34 * s, 0.03, 2.94 - 0.08 * abs(s), 0.02)], 0.02) for s in (-1, 0.15, 1.1)]), '#ffffff', 420, 0.024, gloss=0.2, sway=lambda P: (P[:, 2] - 2.4) * 1.4); e.pivot(0, (0, 0, 2.9))
@egg_def('head-magnet')
def h_magnet(e):
    pts = [(-0.56, 0, 2.62, 0.3), (-0.58, 0, 2.0, 0.31), (-0.36, 0, 1.52, 0.36), (0, 0, 1.38, 0.42), (0.36, 0, 1.52, 0.36), (0.58, 0, 2.0, 0.31), (0.56, 0, 2.62, 0.3)]; u = tube(pts, 0.05); b = lambda P: smax(u(P), P[:, 2] - 2.66, 0.05)
    tip = lambda P: P[:, 2] > 2.24; e.solid('magnet', lambda P: smax(b(P), P[:, 2] - 2.24, 0.02), grad_z('#a8261f', '#ea4a38', 1.0, 2.2), 1900, 0.034, gloss=0.85); e.solid('tips', lambda P: smax(b(P) - 0.012, 2.25 - P[:, 2], 0.02), '#dfe6ee', 620, 0.03, gloss=0.95, metal=0.85); e.solid('bands', lambda P: smax(b(P) - 0.03, np.abs(P[:, 2] - 2.24) - 0.035, 0.02), '#8d98a3', 420, 0.026, gloss=0.8, metal=0.8)
    e.face(z=1.56, dx=0.27, r=0.17, body=b, mz=1.24, ms=0.8); e.skin('collar', SU(0.03, torus((0, 0, NECK), 0.98, 0.115, 0.85), ell((0, 0, 0.94), (0.96, 0.96, 0.2))), flat('#4a4e5a'), 620, 0.036, gloss=0.7, metal=0.5); e.pivot(0, (0, 0, 2.7))
def swirl(P):
    a = np.arctan2(P[:, 0], P[:, 2] - HC[2]); r = np.hypot(P[:, 0], P[:, 2] - HC[2]); k = np.floor(((a / (2 * np.pi) + 0.42 * r * np.sign(-P[:, 1] + 1e-9)) * 9) % 3); return np.where((k == 0)[:, None], C('#2f8f8a'), np.where((k == 1)[:, None], C('#fff3dc'), C('#f0a030')))
@egg_def('head-splitter')
def h_split(e):
    """A peppermint that comes apart: the golden zip says where."""
    b = ball(HC, HR); g = lambda P: P[:, 0] - 0.0; e.skin('head', D(b, lambda P: np.hypot(P[:, 0] - zz(P), b(P)) - 0.045, 0.02), swirl, 1500, 0.045, gloss=0.95); neck(e, '#e8b13a', 0.9, 0.8); e.face(z=1.84, dx=0.34, r=0.19, body=b, mz=1.42)
    t = [(zz(np.array([[0, 0, HC[2] + HR * np.sin(a)]]))[0], -HR * np.cos(a) * 1.0, HC[2] + HR * np.sin(a)) for a in np.linspace(0.62, 2.5, 15)]; e.solid('zip', U(*[at(box((0, 0, 0), (0.075, 0.045, 0.035), 0.02), (x + (0.03 if i % 2 else -0.03), y, z), (np.degrees(np.arctan2(z - HC[2], -y)) * -1, 0, 0)) for i, (x, y, z) in enumerate(t)]), '#ffcf4a', 700, 0.018, **GOLD); e.pivot(0, (0, 0, 2.66))
def zz(P): return 0.05 * (2 * np.abs((P[:, 2] * 2.6) % 1 - 0.5) * 2 - 1)
@egg_def('head-shard')
def h_shard(e):
    b = ball(HC, HR); jag = lambda P: P[:, 2] + 0.55 * P[:, 0] - (2.16 + 0.17 * (2 * np.abs((P[:, 0] * 2.1 - P[:, 1] * 1.3) % 1 - 0.5) * 2 - 1)); e.skin('head', lambda P: smax(b(P), jag(P), 0.02), lambda P: np.where((jag(P) > -0.03)[:, None], C('#fff3dc'), swirl(P)), 1500, 0.038, gloss=0.9); neck(e, '#e8b13a', 0.9, 0.8); e.face(z=1.68, dx=0.32, r=0.18, body=b, mz=1.32); e.pivot(0, (0, 0, 2.4))

# What every special of the RIVAL wears over its head, whatever the head is: horns, and a crimson collar with bone spikes over the metal one.
# (one mark for all kinds, in shape and colour, so nobody takes the rival's bomb for their own; the player's never have a spike on them)
def spiked(e, R=1.04, r=0.19, z=NECK):
    e.solid('band', SU(0.03, torus((0, 0, z), R, r, 0.95), torus((0, 0, z - 0.1), R - 0.02, r - 0.02, 0.9)), over('#c21f33', '#7c1022', lambda P: sstep(0.96, 0.84, P[:, 2])), 900, 0.034, gloss=0.7)
    e.solid('spikes', U(*[at(cone((0, 0, 0), 0.125, 0.012, 0.36, 0.012), ((R + r - 0.1) * np.sin(a), -(R + r - 0.1) * np.cos(a), z + 0.03), (66, 0, np.degrees(a))) for a in (np.arange(11) + 0.5) * 2 * np.pi / 11]), '#fff1d0', 900, 0.024, gloss=0.6)
def horn(s, cut=9.0): return lambda P: np.maximum(tube([(s * 0.44, -0.04, 2.2, 0.2), (s * 0.72, -0.06, 2.46, 0.175), (s * 0.92, -0.08, 2.76, 0.12), (s * 0.9, -0.1, 3.04, 0.035)], 0.03)(P), P[:, 2] - cut)
HORN = over('#c21f33', '#fff1d0', lambda P: sstep(2.7, 2.8, P[:, 2]))
@egg_def('head-rival')
def h_rival(e): spiked(e); e.solid('horns', U(horn(-1), horn(1)), HORN, 700, 0.024, gloss=0.75)
@egg_def('head-rival-glue')
def h_rival_glue(e): spiked(e, 1.07, 0.25, 1.06); e.solid('horns', U(horn(-1), horn(1)), HORN, 700, 0.024, gloss=0.75) # (over the rim of slime)
@egg_def('head-rival-shard')
def h_rival_shard(e): spiked(e); e.solid('horns', horn(-1), HORN, 360, 0.024, gloss=0.75) # (the other broke off with its half)

# ── the Air Strike: a balloon airship with a wicker basket below it for the pilot (view3d/airship.ts) ─────────────────
# (nose to +x; the pilot stands at the origin with its foot BASKET_FLOOR up, scaled to 0.8)
AX = 4.15
@egg_def('air-ship')
def a_ship(e):
    import egglib as K; was = K.LO_B, K.HI_B; K.LO_B, K.HI_B = np.array([-3.4, -2.2, -0.3]), np.array([3.4, 2.2, 6.2]) # larger than an egg
    L, R = 2.75, 1.22; ang = lambda P: np.arctan2(P[:, 1], P[:, 2] - AX); hull0 = ell((0, 0, AX), (L, R, R)); gore = lambda P: np.abs(np.sin(ang(P) * 5))
    hull = lambda P: hull0(P) - 0.07 * np.sqrt(gore(P) + 0.01) * sstep(L, L * 0.55, np.abs(P[:, 0])) # ten puffed panels, sewn together
    side = lambda P: np.sin(ang(P) * 5) * np.maximum(np.hypot(P[:, 1], P[:, 2] - AX), 0.05) / 5 # (cut along the seams, so the stripes stay crisp)
    band = lambda P: np.abs(np.abs(P[:, 0]) - 1.28) - 0.075; bare = lambda P: smax(hull(P), -band(P), 0.01)
    e.solid('red', lambda P: smax(bare(P), side(P) + 0.004, 0.012), '#e0472f', 2300, 0.06, gloss=0.62); e.solid('cream', lambda P: smax(bare(P), -side(P) + 0.004, 0.012), '#fff0d2', 2300, 0.06, gloss=0.62)
    e.solid('bands', lambda P: smax(hull0(P) - 0.02, band(P), 0.02), '#e8b13a', 900, 0.05, **GOLD); e.solid('caps', I(off(hull0, 0.055), lambda P: 2.36 - np.abs(P[:, 0]), 0.03), '#e8b13a', 420, 0.045, **GOLD); e.solid('nose', ball((2.86, 0, AX), 0.13), '#e8b13a', 120, 0.035, **GOLD)
    fin = lambda P: smax(np.abs(P[:, 1]) - 0.085, smax(smax(-(P[:, 0] + 2.95), P[:, 0] + 1.55, 0.25), smax(P[:, 2] - 1.72 + 0.35 * (P[:, 0] + 2.25), 0.55 - P[:, 2], 0.1), 0.22), 0.07)
    e.solid('fins', U(*[(lambda P, a=a: fin(np.column_stack([P[:, 0], np.cos(a) * P[:, 1] - np.sin(a) * (P[:, 2] - AX), np.sin(a) * P[:, 1] + np.cos(a) * (P[:, 2] - AX)]))) for a in (0.0, np.pi / 2, np.pi, -np.pi / 2)]), '#2f8f8a', 1100, 0.045, gloss=0.55)
    e.solid('hub', at(cone((0, 0, 0), 0.26, 0.17, 0.42), (-2.66, 0, AX), (0, -90, 0)), '#5a4034', 180, 0.04, gloss=0.6, metal=0.4)
    # the wicker basket: rods woven over and under, a rolled rim, a leather belt, sandbags
    sq = lambda P: (np.abs(P[:, 0] / 1.24) ** 3.2 + np.abs(P[:, 1] / 1.0) ** 3.2) ** (1 / 3.2); taper = lambda P: 0.86 + 0.14 * sstep(0.0, 0.95, P[:, 2]); u = lambda P: np.arctan2(P[:, 1], P[:, 0]) * 17; row = lambda P: P[:, 2] / 0.115
    weave = lambda P: np.sin(u(P) + np.pi * np.floor(row(P))) * np.sin(np.pi * (row(P) % 1)); wall = lambda P: smax(np.abs((sq(P) / taper(P) - 0.97)) - 0.055 - 0.028 * weave(P), np.maximum(P[:, 2] - 0.94, 0.02 - P[:, 2]), 0.03); floor = lambda P: smax(sq(P) - 0.84, np.abs(P[:, 2] - 0.06) - 0.06, 0.03)
    e.skin('basket', U(wall, floor), over(over('#c98d4a', '#efc684', lambda P: np.clip(weave(P), 0, 1) * 0.9), '#6e431f', lambda P: np.clip(-weave(P), 0, 1) * 0.75), 3000, 0.04, gloss=0.3)
    rim = lambda P: np.hypot((sq(P) - 0.985) * 1.05, P[:, 2] - 0.96) - 0.1 - 0.012 * np.sin(np.arctan2(P[:, 1], P[:, 0]) * 30 + P[:, 2] * 22); e.solid('rim', rim, over('#8a5426', '#c98d4a', lambda P: (np.sin(np.arctan2(P[:, 1], P[:, 0]) * 30 + P[:, 2] * 22) > 0) * 0.8), 1100, 0.04, gloss=0.4)
    e.solid('belt', lambda P: smax(np.abs(sq(P) / taper(P) - 1.0) - 0.07, np.abs(P[:, 2] - 0.44) - 0.085, 0.02), '#a8321f', 620, 0.036, gloss=0.5)
    C4 = [(sx, sy) for sx in (-1, 1) for sy in (-1, 1)]; e.solid('ropes', U(*[tube([(sx * 0.98, sy * 0.76, 0.96, 0.05), (sx * 1.08, sy * 0.74, 2.1, 0.045), (sx * 1.2, sy * 0.62, AX - 0.92, 0.045)]) for sx, sy in C4]), over('#e9cf9a', '#a87b42', lambda P: (np.sin(P[:, 2] * 38 + P[:, 0] * 9) > 0.1) * 0.8), 900, 0.036, gloss=0.15)
    e.solid('knots', U(*[ball((sx * 0.98, sy * 0.76, 1.03), 0.1) for sx, sy in C4], *[ball((sx * 1.2, sy * 0.62, AX - 0.95), 0.09) for sx, sy in C4]), '#d9b27a', 420, 0.035, gloss=0.2)
    e.solid('bags', U(*[lumps(ell((x, y, 0.42), (0.17, 0.15, 0.25)), 0.012, 9) for x, y in ((-0.78, -1.04), (0.78, -1.04), (-0.78, 1.04), (0.78, 1.04))]), over('#b9a27a', '#7d6440', lambda P: (np.abs(P[:, 2] - 0.56) < 0.03) * 1.0), 700, 0.036, gloss=0.1); K.LO_B, K.HI_B = was
@egg_def('air-prop')
def a_prop(e):
    import egglib as K; was = K.LO_B, K.HI_B; K.LO_B = np.array([-2.6, -2.2, -1.7])
    blade = lambda P: smax(np.abs(P[:, 0] - 0.16 * P[:, 1] * np.sign(P[:, 2])) - 0.04, ell((0, 0, 0.62), (1, 0.24, 0.62))(np.column_stack([P[:, 0] * 0, P[:, 1], np.abs(P[:, 2])])), 0.03)
    turn = lambda f, a: (lambda P: f(np.column_stack([P[:, 0], np.cos(a) * P[:, 1] - np.sin(a) * P[:, 2], np.sin(a) * P[:, 1] + np.cos(a) * P[:, 2]]))); e.solid('blades', U(blade, turn(blade, np.pi / 2)), over('#fff0d2', '#e0472f', lambda P: (np.hypot(P[:, 1], P[:, 2]) > 0.98) * 1.0), 700, 0.036, gloss=0.6); e.solid('spinner', ell((-0.04, 0, 0), (0.24, 0.17, 0.17)), '#e8b13a', 200, 0.035, **GOLD); K.LO_B, K.HI_B = was
@egg_def('air-bomb')
def a_bomb(e):
    """Hangs by its loop, fuse up; radius 1 round the origin."""
    import egglib as K; was = K.LO_B, K.HI_B; K.LO_B = np.array([-2.6, -2.2, -1.7])
    b = ball((0, 0, 0), 1.0); e.solid('body', b, grad_z('#17161c', '#4a4854', -1, 1), 1100, 0.06, gloss=0.95); e.solid('cap', SU(0.02, cone((0, 0, 0.9), 0.36, 0.32, 0.24, 0.05), torus((0, 0, 1.12), 0.3, 0.06)), '#e8b13a', 320, 0.036, **GOLD)
    e.solid('band', torus((0, 0, 0), 1.0, 0.055, 1.4), '#e0472f', 420, 0.04, gloss=0.7); e.solid('fuse', tube([(0, 0, 1.1, 0.075), (0.03, 0, 1.4, 0.07), (0.24, 0, 1.58, 0.066), (0.46, 0, 1.52, 0.06)]), over('#d9b27a', '#8c6334', lambda P: (np.sin(P[:, 2] * 40 + P[:, 0] * 40) > 0.2) * 0.9), 300, 0.024, gloss=0.1); e.pivot(0, (0.5, 0, 1.5)); K.LO_B, K.HI_B = was
