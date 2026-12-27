"""The eggs: 36 player skins and the 12 campaign eggs, modelled on their paintings (public/images/snap/pucks)."""
import numpy as np
from egglib import *

CREAM, INK, BLUSH = '#f8ecd6', '#2b1a10', '#f0998a'
GOLD = dict(gloss=0.8, metal=0.9)
EGGS = {}
def egg_def(id):
    def reg(fn): EGGS[id] = fn; return fn
    return reg
def spots(base, c, pts, soft=0.03):
    """Round spots (x, z, r) seen from the front, or (az, z, r, 1) anywhere round the egg."""
    def m(P):
        o = np.zeros(len(P))
        for p in pts:
            d = np.hypot(P[:, 0] - p[0], P[:, 2] - p[1]) if len(p) == 3 else np.hypot(((az(P) - p[0] + np.pi) % (2 * np.pi) - np.pi) * np.maximum(np.hypot(P[:, 0], P[:, 1]), 0.2), P[:, 2] - p[1])
            o = np.maximum(o, (1 - sstep(p[2] - soft, p[2] + soft, d)) * ((P[:, 1] < 0) if len(p) == 3 else 1))
        return o
    return over(base, c, m)
def blush(base, c=BLUSH, x=0.6, z=1.2, r=0.13, a=0.75):
    def m(P): return a * (P[:, 1] < 0) * (1 - sstep(r * 0.35, r * 1.35, np.hypot(np.abs(P[:, 0]) - x, (P[:, 2] - z) * 1.35)))
    return over(base, c, m)
def shell(col=CREAM, shade=0.1, cheeks=True, **k):
    c0 = C(col); b = grad_z(c0 * (1 - shade) * np.array([1, 0.98, 0.94]), c0, 0, 1.6); return blush(b, **k) if cheeks else b
def body(e, paint, gloss=0.6, f=egg, tris=1300, **k): e.skin('body', f, paint, tris, 0.06, gloss=gloss, **k)
def arms(e, c=CREAM, hand=None, spread=0.0):
    f = mirror(tube([(0.93, 0, 1.02, 0.15), (1.13 + spread, -0.08, 0.86, 0.13), (1.2 + spread, -0.16, 0.66, 0.115)], 0.05))
    e.solid('arms', f, c, 260)
    e.solid('hands', mirror(ball((1.21 + spread, -0.18, 0.58), 0.145)), hand or c, 160)
def bow(e, z, c, s=1.0, body_=egg, y=None):
    y = front(0, z, body_)[1] - 0.05 if y is None else y
    wing = mirror(lambda P: ellipsoid((0.2 * s, y, z), (0.2 * s, 0.09 * s, 0.075 * s + 0))(P) - 0.045 * s * np.clip(np.abs(P[:, 0]) / (0.36 * s), 0, 1))
    e.solid('bow', wing, over(c, C(c) * 0.72, line(lambda P: P[:, 2] - z, 0.012)), 260, 0.025, gloss=0.55)
    e.solid('knot', ellipsoid((0, y - 0.03, z), (0.075 * s, 0.09 * s, 0.085 * s)), C(c) * 1.08, 90, 0.022, gloss=0.6)
def crown(e, z, R, h, n, c='#ffc93a', gem='#d3283a', pos=None, tilt=(0, 0, 0), pearls=True, flare=1.12, band=0.13):
    """A flared band with n points, each with a ball."""
    def pts(P):
        a = (np.arctan2(P[:, 1], P[:, 0]) + np.pi / 2) / (2 * np.pi) * n; k = np.abs((a + 0.5) % 1 - 0.5) * 2; top = band + (h - band) * (1 - k) ** 1.15
        rho = np.hypot(P[:, 0], P[:, 1]) - R * (1 + (flare - 1) * np.clip(P[:, 2] / h, 0, 1.2))
        return smax(smax(np.abs(rho) - 0.035, P[:, 2] - top, 0.03), -P[:, 2], 0.03)
    base = lambda P: smin(pts(P), torus((0, 0, 0.03), R, 0.045)(P), 0.02)
    p = pos or (0, 0, z); e.solid('crown', at(base, p, tilt), c, 900, 0.03, **GOLD)
    if pearls: e.solid('pearls', at(ring_of(ball((R * flare, 0, h + 0.03), 0.055), (0, 0, 0), n, -np.pi / 2), p, tilt), c, 60 * n, 0.025, **GOLD)
    if gem: e.solid('gem', at(ellipsoid((0, -R * 1.06, band * 1.35), (0.075, 0.045, 0.1)), p, tilt), gem, 90, 0.02, gloss=1)
def hood(e, c, face=(0, 1.42, 0.66, 0.5), t=0.11, paint=None, rim=None, f=egg, tris=1700, lip=0.05, **k):
    """A costume round the egg with an oval opening for the face."""
    o = oval(*face); g = lambda P: smax(egg(P) - t, -np.maximum(o(P), -(egg(P) + 0.05)), 0.06) if f is egg else smax(f(P), -np.maximum(o(P), -(egg(P) + 0.05)), 0.06)
    e.skin('hood', g, paint or c, tris, 0.05, **k)
    e.solid('lip', cord(o, lip, t * 0.75), rim or C(c) * 0.86, 520, 0.03)
def brim_hat(e, z, c): pass

# ── the campaign's eggs ──────────────────────────────────────────────────────
@egg_def('egg-w1')
def w1(e):
    body(e, blush(shell('#5a5a60', 0.28, False), '#c96a58', 0.6, 1.17)); e.face(brows=0, brow_c='#1d1d22', halo='#8a8a90', bh=1.2)
    cap = wrap(above(1.99), -0.02, 0.09); stripes = lambda P: (np.floor((az(P) + np.pi / 6) / (np.pi / 3)) % 2 == 0).astype(float)
    e.skin('cap', cap, over('#d8392e', '#fbf0d8', stripes), 700); e.solid('band', cord(lambda P: P[:, 2] - 1.99, 0.045, 0.05), '#a82a22', 300, 0.03)
    e.solid('peak', wrap(lambda P: np.maximum(np.abs(P[:, 2] - 1.98 + 0.05 * -P[:, 1]) - 0.03, np.abs(az(P)) - 0.75), 0, 0.3, 0.03), '#d8392e', 220, 0.03)
    e.solid('stem', U(cone((0, 0, 2.42), 0.05, 0.04, 0.22), ball((0, 0, 2.7), 0.07)), '#f1b53a', 140, 0.025, **GOLD)
    e.solid('blades', U(at(ellipsoid((0.36, 0, 0), (0.36, 0.12, 0.03)), (0, 0, 2.66), (18, 0, 20)), at(ellipsoid((-0.36, 0, 0), (0.36, 0.12, 0.03)), (0, 0, 2.66), (-18, 0, 20))), '#bfe3dc', 260, 0.022, gloss=0.8, pid=20)
    e.pivot(20, (0, 0, 2.66)); bow(e, 0.72, '#dc3b30', 1.15)
@egg_def('egg-w2')
def w2(e):
    body(e, shell('#a3978c', 0.2, False)); e.face(brows=16, brow_c='#3a2a20', bh=1.2); hard_hat(e, 1.99)
    overall = lambda P: np.minimum(P[:, 2] - 0.66, np.maximum(np.maximum(np.abs(P[:, 0]) - 0.42, P[:, 2] - 0.86), P[:, 1]))
    strap = lambda P: np.abs(np.abs(az(P)) - 0.62 - 0.35 * np.clip(P[:, 2] - 0.8, 0, 1)) - 0.09
    denim = over('#3f6aa6', '#2c4f82', line(lambda P: np.maximum(np.abs(P[:, 0]) - 0.24, np.abs(P[:, 2] - 0.62) - 0.12), 0.012))
    e.skin('overall', wrap(overall, -0.02, 0.06), denim, 1000, gloss=0.25); e.solid('straps', wrap(lambda P: np.maximum(strap(P), np.maximum(P[:, 2] - 1.5, 0.5 - P[:, 2])), -0.02, 0.07), '#4a78b8', 500, 0.03, gloss=0.25)
    for s in (-1, 1): e.decal('btn%d' % s, disc2(0.07, 0.07, 12, 2), s * 0.52, 0.78, '#e8b740', 0.08, 0.03, **GOLD)
def hard_hat(e, z, c='#ffc21c', r=(0, 0, 0)):
    dome = wrap(above(z), -0.02, 0.13); ridge = lambda P: smax(np.abs(P[:, 0]) - 0.13, smax(egg(P) - 0.2, z - P[:, 2], 0.04), 0.05)
    sides = mirror(lambda P: smax(np.abs(P[:, 0] - 0.42) - 0.045, smax(egg(P) - 0.17, z + 0.05 - P[:, 2], 0.04), 0.03))
    e.solid('hat', SU(0.04, dome, ridge, sides), c, 1100, 0.035, gloss=0.8)
    brim = lambda P: smax(np.abs(P[:, 2] - z + 0.06 * np.clip(-P[:, 1], 0, 1)) - 0.035, np.maximum(egg(P) - (0.2 + 0.16 * sstep(0, 1, -P[:, 1])), -(egg(P) + 0.03)), 0.03)
    e.solid('brim', brim, C(c) * 0.93, 520, 0.03, gloss=0.8)
@egg_def('egg-w3')
def w3(e):
    body(e, shell('#cfeaf4', 0.12, c='#ef9a98', z=1.18)); e.face(z=1.5, mz=1.13); beanie(e, 1.99); scarf(e, 0.76)
def beanie(e, z, c='#2f9c8c', fold='#46b8a4', pom='#f6fbff'):
    knit = lambda P: 0.012 * np.cos(az(P) * 30)
    e.solid('beanie', lambda P: wrap(above(z), -0.02, 0.12)(P) - knit(P), over(c, C(c) * 0.86, line(lambda P: ((P[:, 2] * 5) % 1) - 0.5, 0.12, 0.08)), 900, gloss=0.12)
    e.solid('fold', lambda P: wrap(lambda P: np.abs(P[:, 2] - z) - 0.13, -0.02, 0.19, 0.07)(P) - 0.02 * np.cos(az(P) * 24), fold, 900, 0.035, gloss=0.12)
    e.solid('pom', lumps(ball((0, 0, 2.66), 0.2), 0.035, 16), pom, 320, 0.03, gloss=0.05, sway=lambda P: P[:, 2] - 2.4)
def scarf(e, z, a='#c8382e', b='#fbeed6', tail=0.4):
    tilt = lambda P: P[:, 2] - z - 0.07 * P[:, 0]; st = over(a, b, lambda P: sstep(-0.1, 0.1, np.sin(az(P) * 9)))
    e.skin('scarf', wrap(lambda P: np.abs(tilt(P)) - 0.13, -0.02, 0.17, 0.09), st, 1000, gloss=0.1)
    p = front(tail, z); t = tube([(tail, p[1] - 0.12, z + 0.04, 0.15), (tail + 0.04, p[1] - 0.17, z - 0.3, 0.17), (tail + 0.05, p[1] - 0.06, z - 0.62, 0.17)], 0, (1, 2.4))
    e.solid('tail', lambda P: smax(t(P), z - 0.66 - P[:, 2], 0.03), over(a, b, lambda P: sstep(-0.15, 0.15, np.sin((P[:, 2]) * 24))), 420, 0.03, gloss=0.1, sway=lambda P: (z - P[:, 2]) * 0.8)
@egg_def('egg-w4')
def w4(e):
    body(e, shell('#ee7583', 0.12, c='#c94a58', z=1.18)); e.face()
    hat = lambda P: smax(np.abs(cone((0, 0, 0), 0.58, 0.72, 0.62)(P) + 0.03) - 0.035, -(P[:, 2] - 0.0), 0.02)
    flap = lambda P: smax(hat(P) - 0.07, P[:, 2] - 0.34 - 0.34 * np.abs(P[:, 0]), 0.02)
    st = over('#fff8ea', '#e8596c', line(lambda P: ((P[:, 0] + P[:, 2]) * 2.1 % 1) - 0.5, 0.09)); st = over(st, '#63c79c', line(lambda P: ((P[:, 0] + P[:, 2]) * 2.1 % 1) - 0.76, 0.05))
    e.solid('hat', at(U(hat, lambda P: box((0, 0, 0.36), (0.6, 0.5, 0.03))(P)), (0, 0, 1.98)), '#fff8ea', 800, 0.03, gloss=0.2); e.solid('flap', at(flap, (0, 0, 1.96)), at_paint(st, (0, 0, 1.96)), 900, 0.03, gloss=0.2)
    bib = lambda P: np.minimum(np.maximum(P[:, 2] - 0.62, np.abs(P[:, 0]) - 0.62), np.maximum(np.abs(P[:, 0]) - 0.42, P[:, 2] - 0.92))
    e.skin('apron', wrap(lambda P: np.maximum(bib(P), np.abs(az(P)) - 1.2), -0.02, 0.06, 0.03), over('#a7ecc6', '#7fd0a6', line(lambda P: P[:, 2] - 0.62, 0.012)), 700, gloss=0.2)
    e.solid('ties', cord(lambda P: P[:, 2] - 0.86 - 0.15 * np.clip(np.abs(P[:, 0]), 0, 1), 0.035, 0.02), '#7fd0a6', 320, 0.03)
def at_paint(paint, pos, r=(0, 0, 0)): M = rot(*r); pos = np.array(pos, float); return lambda P: paint((P - pos) @ M)
def goggles(e, z, lens='#8fe0ea', brass='#c8913a', strap='#6a4526', dx=0.33, r=0.24, up=0.0, metal=0.85, glow=0.0):
    e.solid('strap', wrap(lambda P: np.abs(P[:, 2] - z) - 0.09, -0.02, 0.06, 0.03), strap, 420, 0.03, gloss=0.3)
    for s in (-1, 1):
        p = front(s * dx, z); n = gradient(egg, p[None], 0.02)[0]; n /= ln(n); yaw = np.degrees(np.arctan2(n[0], -n[1])); pit = np.degrees(np.arcsin(n[2])); R = rot(0, 0, yaw) @ rot(90 - pit, 0, 0)
        cup = lambda P: smax(np.abs(np.hypot(P[:, 0], P[:, 1]) - r) - 0.05, np.abs(P[:, 2] - 0.04) - 0.11, 0.03)
        e.solid('cup%d' % s, at(cup, p, R), brass, 420, 0.026, gloss=0.8, metal=metal)
        e.solid('lens%d' % s, at(ellipsoid((0, 0, 0.05), (r, r, 0.07)), p, R), over(lens, '#ffffff', at_mask(lambda P: 1 - sstep(0.02, 0.05, np.abs(P[:, 0] * 0.7 + P[:, 1] * 0.7 - 0.07)), p, R)), 150, 0.03, gloss=1, glow=glow)
    e.solid('bridge', tube([(-0.12, front(0, z)[1] - 0.05, z + 0.02, 0.035), (0, front(0, z)[1] - 0.09, z + 0.05, 0.04), (0.12, front(0, z)[1] - 0.05, z + 0.02, 0.035)]), brass, 90, 0.02, gloss=0.8, metal=metal)
def at_mask(m, pos, M): pos = np.array(pos, float); return lambda P: m((P - pos) @ M)
@egg_def('egg-w5')
def w5(e):
    body(e, shell('#fbf0dc')); e.face(z=1.45, mz=1.08); goggles(e, 2.04, r=0.21, dx=0.29)
    coat = lambda P: np.maximum(P[:, 2] - 0.78 - 0.34 * sstep(0.0, 0.9, np.abs(P[:, 0])) * (P[:, 1] < 0.0) - 0.34 * (P[:, 1] >= 0), -(np.maximum(np.abs(P[:, 0]) - 0.75 * (P[:, 2] - 0.45), P[:, 1])))
    e.skin('coat', wrap(coat, -0.02, 0.07), over('#fbfaf4', '#c9cdc9', line(lambda P: np.where(P[:, 2] < 0.45, P[:, 0], 9), 0.012)), 1100, gloss=0.2)
    lap = mirror(lambda P: wrap(lambda Q: np.maximum(np.abs(Q[:, 0] - 0.75 * (Q[:, 2] - 0.38) - 0.07) - 0.1, np.maximum(Q[:, 1], np.abs(Q[:, 2] - 0.82) - 0.36)), 0.04, 0.13, 0.03)(P))
    e.solid('lapels', lap, '#ffffff', 420, 0.03, gloss=0.2); e.decal('b1', disc2(0.05, 0.05, 10, 1), 0.13, 0.36, '#8a8f8c', 0.08, 0.02)
@egg_def('egg-w6')
def w6(e):
    body(e, shell('#8d5a8a', 0.22, c='#c8708a')); e.face(brows=0, brow_c='#3a1a3a', bh=1.15)
    e.solid('beret', at(SU(0.12, ellipsoid((0.02, 0, 0.14), (0.95, 0.85, 0.22)), ellipsoid((-0.28, 0, 0.1), (0.72, 0.72, 0.2))), (0, 0.04, 2.05), (0, 12, 0)), over('#8f2447', '#7a1c3a', lambda P: sstep(0.3, -0.5, P[:, 0])), 700, gloss=0.15)
    e.solid('berband', cord(lambda P: P[:, 2] - 2.03 + 0.2 * P[:, 0], 0.07, 0.03), '#6a1732', 300, 0.03); e.solid('stalk', tube([(0.05, 0.05, 2.3, 0.05), (0.1, 0.03, 2.52, 0.04)]), '#6a1732', 60, 0.02)
    rib = lambda P: np.maximum(np.abs(P[:, 2] - 0.62 - 0.55 * np.abs(P[:, 0])) - 0.07, np.where(P[:, 1] < 0.2, -1, 0.1)); medal(e, rib, '#2f57a8')
def medal(e, rib, c, z=0.52, star_=False):
    e.solid('ribbon', wrap(rib, -0.02, 0.05, 0.03), c, 460, 0.03, gloss=0.3)
    y = front(0, z)[1]; e.solid('medal', at(cone((0, 0, 0), 0.19, 0.19, 0.09), (0, y - 0.0, z), (100, 0, 0)), '#f5b931', 260, 0.025, **GOLD); e.solid('medal2', at(torus((0, 0, 0.09), 0.17, 0.03), (0, y, z), (100, 0, 0)), '#ffd76a', 200, 0.02, **GOLD)
def cape(e, c, inner=None, z=1.02, w=1.0, flare=0.36, tris=900, open_=0.55, fur=None, bottom=0.1):
    """A cloak on the back and sides, open in front, flaring at its hem."""
    bod = lambda P: egg(P) - flare * sstep(z, bottom, P[:, 2]) ** 1.2 * sstep(-0.95, 0.4, P[:, 1])
    gap = lambda P: np.maximum(P[:, 1], np.abs(P[:, 0]) - open_ - 0.0 * P[:, 2]); f = lambda P: np.maximum(np.maximum(P[:, 2] - z, bottom - P[:, 2]), -gap(P))
    e.solid('cape', wrap(f, 0.0, 0.09, 0.05, bod), c, tris, 0.035, gloss=0.3, sway=lambda P: (0.8 - P[:, 2]) * 0.7)
    if fur:
        dots = lambda base: over(base, INK, lambda P: 1 - sstep(0.1, 0.2, ln(((P * 4.2 + [0, 0.5, 0.2]) % 1 - 0.5) * [1, 1, 0.55])))
        hem = lambda P: np.maximum(np.abs(np.maximum(np.maximum(P[:, 2] - z, bottom - P[:, 2]), -gap(P))) - 0.09, -9)
        e.solid('ermine', lumps(wrap(lambda P: np.maximum(np.abs(P[:, 2] - bottom - 0.05) - 0.1, -gap(P)), -0.02, 0.15, 0.08, bod), 0.012, 20), dots(fur), 800, 0.035, gloss=0.1, sway=lambda P: (0.8 - P[:, 2]) * 0.7)
        e.solid('collar', lumps(wrap(lambda P: np.abs(P[:, 2] - z - 0.02 - 0.16 * sstep(0, -0.9, P[:, 1]) * -1.4) - 0.14, -0.02, 0.2, 0.1), 0.014, 20), dots(fur), 1000, 0.035, gloss=0.1)
@egg_def('eggboss-w1')
def b1(e):
    body(e, shell('#ffc12e', 0.16, False), 0.8); e.face(brows=16, brow_c='#7a4a10', mz=1.14); crown(e, 2.06, 0.58, 0.56, 7); cape(e, '#c4202a', fur='#fffaf0'); clasp(e)
def clasp(e, z=0.8): 
    y = front(0, z)[1]; e.solid('clasp', ellipsoid((0, y - 0.12, z), (0.12, 0.08, 0.12)), '#f5b931', 140, 0.025, **GOLD)
@egg_def('eggboss-w2')
def b2(e):
    plates = lambda P: np.minimum(np.abs(np.abs(az(P)) - 0.62), np.minimum(np.abs(P[:, 2] - 1.05) + 0.0, np.abs(np.abs(az(P)) - 2.0)))
    riv = lambda P: ln(np.column_stack([((az(P) / 0.31 + 0.0) % 1 - 0.5) * 0.31, ((P[:, 2] - 0.95) % 2.0) - 0.0]))
    body(e, over(over(shell('#8f979e', 0.25, False), '#4c545c', line(plates, 0.014)), '#c4ccd2', lambda P: 1 - sstep(0.02, 0.035, riv(P))), 0.75, metal=0.55); e.face(brows=24, z=1.42, mz=0.98, bh=1.3); hard_hat(e, 1.97); crown(e, 0, 0.27, 0.3, 5, '#a9b2ba', None, (0, 0, 2.5), pearls=False)
    e.solid('chain', lambda P: np.hypot(P[:, 2] - 0.7 + 0.12 * sstep(0.7, 0, np.abs(P[:, 0])) * (P[:, 1] < 0), egg(P) - 0.05) - 0.055 - 0.028 * np.cos(az(P) * 26), '#59626a', 900, 0.03, gloss=0.7, metal=0.8)
    y = front(0, 0.6)[1]; gear = lambda P: smax(np.hypot(P[:, 0], P[:, 1]) - 0.2 - 0.035 * np.clip(np.cos(np.arctan2(P[:, 1], P[:, 0]) * 8) * 3, -1, 1), np.abs(P[:, 2]) - 0.05, 0.02)
    e.solid('gear', at(lambda P: np.maximum(gear(P), 0.075 - np.hypot(P[:, 0], P[:, 1])), (0, y - 0.1, 0.58), (96, 0, 0)), '#c8913a', 520, 0.02, **GOLD)
@egg_def('eggboss-w3')
def b3(e):
    body(e, shell('#bfe6f6', 0.14, c='#e8a0b4'), 0.8); e.face(z=1.48, mz=1.1, brows=12, brow_c='#6a98b8'); 
    def ice(P):
        q = np.column_stack([np.hypot(P[:, 0], P[:, 1]), np.arctan2(P[:, 1], P[:, 0]) + np.pi / 2, P[:, 2]]); n = 9; i = np.round(q[:, 1] / (2 * np.pi) * n) % n; a = q[:, 1] - np.round(q[:, 1] / (2 * np.pi) * n) * 2 * np.pi / n
        h = np.choose(i.astype(int), [0.72, 0.5, 0.34, 0.42, 0.3, 0.3, 0.42, 0.34, 0.5]); x, y = q[:, 0] * np.sin(a), q[:, 0] * np.cos(a) - 0.6 - 0.16 * P[:, 2]; w = 0.12 * np.clip((h + 0.05 - P[:, 2]) / 0.26, 0, 1)
        return np.maximum(np.maximum(np.abs(x) + np.abs(y) * 0.8 - w, P[:, 2] - h), -0.06 - P[:, 2]) * 0.6
    e.solid('ice', at(ice, (0, 0, 2.02)), grad_z('#7cc6ec', '#f2fcff', 1.98, 2.6), 1000, 0.028, gloss=1); e.solid('iceband', cord(lambda P: P[:, 2] - 2.02, 0.06, 0.03), '#a8dcf2', 300, 0.03, gloss=1)
    fluff(e, 'stole', [(np.sin(a) * 1.0, -np.cos(a) * 1.0, 0.86 - 0.16 * np.cos(a)) for a in np.linspace(-np.pi, np.pi, 22)[:-1]], 0.21, '#f7fcff'); fluff(e, 'stole2', [(s * (0.12 + 0.16 * t), -1.0 + 0.1 * t, 0.36 + 0.3 * t) for s in (-1, 1) for t in (0, 0.5, 1)], 0.16, '#f7fcff')
def fluff(e, name, pts, r, c, k=0.05, amp=0.02, tris=1000, body_=None, **kw):
    c0 = C(c); f = SU(k, *[ball(p, r * (1 + 0.12 * np.sin(i * 2.4))) for i, p in enumerate(pts)]); e.solid(name, lumps(f, amp, 17), c, tris, 0.035, gloss=0.05, **kw)
@egg_def('eggboss-w4')
def b4(e):
    glassy = grad_z('#e85a08', '#ff9a1e', 0.1, 2.0); body(e, over(glassy, '#ffd48a', lambda P: 0.85 * (P[:, 1] < 0) * (1 - sstep(0.05, 0.12, np.hypot((P[:, 0] + 0.52) * 1.3 + (P[:, 2] - 1.95) * 0.7, (P[:, 2] - 1.95) * 0.6)))), 1.0)
    e.face(brows=14, brow_c='#8a2a08'); crown(e, 0, 0.32, 0.4, 5, '#ff9ac4', '#d8346a', (0, 0, 2.28), (0, 6, 0))
@egg_def('eggboss-w5')
def b5(e):
    body(e, shell('#fbf0dc')); e.face(z=1.42, mouth=True, kind='dot', r=0.001, brows=-10, brow_c='#ffffff', mz=0.98); goggles(e, 1.42, '#28c0ae', r=0.25, dx=0.34)
    for s in (-1, 1): fluff(e, 'hair%d' % s, [(s * 0.98, 0.1, 1.55), (s * 1.18, 0.12, 1.75), (s * 1.3, 0.1, 1.52), (s * 1.1, 0.08, 1.98), (s * 0.86, 0.15, 1.84), (s * 1.22, 0.1, 1.28), (s * 1.0, 0.12, 1.24)], 0.2, '#f4f4f2', 0.06, 0.03, 700, sway=lambda P: np.abs(P[:, 0]) - 0.8)
    crown(e, 0, 0.27, 0.34, 6, '#c9703a', None, (0, 0, 2.3), pearls=False)
@egg_def('eggboss-w6')
def b6(e):
    body(e, shell('#3a3638', 0.3, False), 0.8); e.face(brows=10, brow_c='#c8b48a', halo='#7a7278', mouth=False); e.mouths(1.06, 1.0, '#f4e2bc'); crown(e, 1.98, 0.62, 0.46, 8, gem=None); e.solid('velvet', lumps(ellipsoid((0, 0, 2.28), (0.6, 0.6, 0.34)), 0.02, 9), '#5a2590', 520, gloss=0.15); e.solid('orb', ball((0, 0, 2.68), 0.09), '#f5b931', 90, 0.025, **GOLD)
    gap = lambda P: np.maximum(np.abs(P[:, 0]) - 0.95 * (P[:, 2] - 0.12), P[:, 1]); rb = lambda P: np.maximum(P[:, 2] - 1.0, -gap(P)); e.skin('robe', wrap(rb, -0.02, 0.09), '#6a2ea6', 1000, gloss=0.25)
    chk = lambda P: ((np.floor(P[:, 0] * 9) + np.floor(P[:, 2] * 9) + np.floor(P[:, 1] * 9)) % 2 == 0).astype(float); e.skin('trim', wrap(lambda P: np.abs(np.maximum(P[:, 2] - 1.0, -gap(P))) - 0.075, 0.02, 0.14, 0.05), over('#f2b935', '#2a2226', chk), 1100, gloss=0.5)

# ── the player's eggs ────────────────────────────────────────────────────────
@egg_def('egg-bunny')
def bunny(e):
    body(e, blush(shell('#fbd9bd', 0.06, False), '#f29a94', 0.42, 1.3, 0.1), 0.5); face = (0, 1.46, 0.66, 0.54); hood(e, '#fbf8f4', face, 0.13, grad_z('#ece2da', '#ffffff', 0, 1.2), '#ffffff', lip=0.01, gloss=0.12)
    fluff(e, 'fur', [(0.72 * np.sin(a), front(0.72 * np.sin(a), 1.46 + 0.58 * np.cos(a))[1] - 0.08, 1.46 + 0.58 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 21)[:-1]], 0.14, '#ffffff', 0.05, 0.018, 900)
    ear = lambda P: ellipsoid((0, 0, 0.5), (0.2, 0.11, 0.56))(P); M = [((s * 0.36, 0.05, 2.2), (6, s * 13, 0)) for s in (-1, 1)]; sw = lambda P: (P[:, 2] - 2.3) * 0.9
    e.solid('ears', U(*[at(ear, *m) for m in M]), '#fffdfa', 560, 0.035, gloss=0.12, sway=sw); inn = lambda P: ellipsoid((0, -0.075, 0.5), (0.12, 0.06, 0.42))(P); e.solid('earsin', U(*[at(inn, *m) for m in M]), '#f7a9ae', 300, 0.03, gloss=0.2, sway=sw)
    e.face(z=1.54, dx=0.29, r=0.135, kind='dot', mz=1.21, ms=0.85); e.decal('nose', disc2(0.075, 0.052, 12, 2), 0, 1.38, '#ef7f86', 0.03, 0.045)
    e.solid('buck', box((0, front(0, 1.13)[1] - 0.02, 1.125), (0.055, 0.03, 0.045), 0.02), '#ffffff', 60, 0.018, gloss=0.8)
    fluff(e, 'tail', [(0, 1.02, 0.5)], 0.24, '#ffffff', tris=200)
@egg_def('egg-bee')
def bee(e):
    st = lambda P: np.abs(((P[:, 2] - 0.18) / 0.42) % 1 - 0.5) - 0.25; base = blush(grad_z('#f0a81c', '#ffd34a', 0, 1.7), '#f08a4a', 0.58, 1.42)
    body(e, over(base, '#3a2618', lambda P: inside(st, 0.05)(P) * (P[:, 2] < 1.22))); e.face(z=1.68, dx=0.3, r=0.12, kind='dot', mz=1.42, ms=0.9)
    a = mirror(tube([(0.2, 0, 2.28, 0.03), (0.28, -0.02, 2.55, 0.028), (0.48, -0.06, 2.76, 0.026)])); e.solid('feelers', a, '#3a2618', 200, 0.025, sway=lambda P: P[:, 2] - 2.3); e.solid('knobs', mirror(ball((0.5, -0.06, 2.8), 0.085)), '#3a2618', 160, 0.025, gloss=0.8, sway=lambda P: P[:, 2] - 2.3)
    w = mirror(U(at(ellipsoid((0.42, 0, 0), (0.44, 0.035, 0.27)), (0.75, 0.42, 1.5), (0, -34, 18)), at(ellipsoid((0.3, 0, 0), (0.32, 0.035, 0.19)), (0.8, 0.42, 1.2), (0, 8, 18)))); e.solid('wings', w, over('#dcf4f6', '#a6d8de', line(lambda P: np.sin(P[:, 0] * 9 + P[:, 2] * 5), 0.12, 0.08)), 520, 0.028, gloss=0.95, sway=lambda P: (np.abs(P[:, 0]) - 0.8) * 1.4)
@egg_def('egg-boiled')
def boiled(e):
    body(e, spots(shell('#fffdf8', 0.05), '#b9a78c', [(-0.55, 0.5, 0.02), (-0.5, 0.4, 0.014), (0.6, 0.62, 0.022), (0.55, 0.36, 0.016), (0.4, 1.95, 0.014), (-0.36, 1.98, 0.014)], 0.01), 0.75)
    e.solid('cap', wrap(above(1.98, lambda P: zig(9, 0.1)(P) - 0.12 * P[:, 0]), -0.01, 0.08, 0.02), over('#d08a5a', '#a8623a', line(lambda P: np.sin(az(P) * 3 + P[:, 2] * 9), 0.05, 0.03)), 900, 0.03, gloss=0.4)
    for s in (-1, 1): e.decal('lid%d' % s, strip2([(-0.17, 0.05), (0, -0.045), (0.17, 0.05)], [0.02, 0.034, 0.02]), s * 0.38, 1.56, INK, 0.012, 0.025, occlude=False)
    e.mouths(1.32)
@egg_def('egg-cracked')
def cracked(e):
    def cr(P):
        a = az(P); d = np.full(len(P), 9.0)
        for a0, z0, z1, f, ph in [(-0.9, 1.5, 2.3, 9, 0), (0.95, 0.7, 1.5, 8, 2), (-0.3, 0.05, 0.55, 11, 1), (2.4, 0.4, 2.0, 7, 3), (-2.1, 0.5, 1.8, 8, 4), (0.5, 0.1, 0.8, 9, 5)]:
            w = a0 + 0.12 * (2 * np.abs((P[:, 2] * f / 4 + ph) % 1 - 0.5) * 2 - 1) + 0.05 * np.sin(P[:, 2] * 23 + ph); d = np.minimum(d, np.maximum(np.abs(a - w) * 0.8, np.maximum(z0 - P[:, 2], P[:, 2] - z1)))
        return d
    chip = lambda P: ln((P - [0.34, -0.3, 2.3]) * [1, 1, 1.3]) - 0.24 - 0.05 * np.sin(np.arctan2(P[:, 2] - 2.3, P[:, 0] - 0.34) * 7); f = D(egg, chip, 0.01)
    body(e, over(over(shell('#f4e3c4', 0.12), '#7a5636', line(cr, 0.008, 0.012)), '#5a3a22', lambda P: 1 - sstep(0.0, 0.03, chip(P))), 0.4, f, 1700); e.face(brows=-14, brow_c='#8a6a4a')
    for t in (45, -45): e.decal('pl%d' % t, box2(0.27, 0.085), -0.46, 0.66, over('#eeb084', '#d18a5c', lambda P: 1 - sstep(0.012, 0.02, np.hypot((P[:, 0] * 14) % 1 - 0.5, (P[:, 2] * 14) % 1 - 0.5) / 14 * 1.0)), 0.03 + (0.02 if t > 0 else 0), 0.012, turn=t, gloss=0.3)
def box2(w, h, r=0.06, rings=3):
    p = [];
    for cx, cz, a0 in [(w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)]: p += [(cx + r * np.cos(np.radians(a0 + t)), cz + r * np.sin(np.radians(a0 + t))) for t in (0, 45, 90)]
    q = []
    for a, b in zip(p, p[1:] + p[:1]): q += [a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)]
    return rings2(q[::-1], rings)
@egg_def('egg-chick')
def chick(e):
    f = lumps(off(egg, -0.04), 0.022, 13); body(e, blush(grad_z('#f5b52a', '#ffe05c', 0.5, 1.8), '#f59a4a', 0.52, 1.36), 0.1, f, 1600); e.face(z=1.62, dx=0.31, r=0.125, kind='dot', mouth=False)
    crk = lambda b: over(b, '#8a6a4c', line(lambda P: np.where(np.abs(np.sin(P[:, 2] * 3 + 1)) > 0.3, az(P) - 0.7 - 0.15 * np.abs((P[:, 2] * 4) % 1 - 0.5), 9), 0.01)); e.skin('cup', wrap(below(0.78, zig(10, 0.11)), -0.01, 0.1, 0.02), crk(shell('#fbefdb', 0.12, False)), 1300, gloss=0.5); e.solid('cap', at(wrap(above(1.98, zig(10, 0.1, 0.4)), 0.0, 0.1, 0.02), (0, 0, 0.1)), '#fbefdb', 900, 0.03, gloss=0.5)
    y = front(0, 1.4)[1]; e.solid('beak', U(at(cone((0, 0, 0), 0.13, 0.02, 0.24), (0, y + 0.04, 1.44), (84, 0, 0)), at(cone((0, 0, 0), 0.1, 0.02, 0.18), (0, y + 0.05, 1.33), (104, 0, 0))), '#f08a24', 260, 0.025, gloss=0.6)
    e.solid('wings', mirror(lumps(SU(0.06, *[at(ellipsoid((0.2, 0, 0), (0.24, 0.07, 0.09)), (0.9, -0.05, 1.12), (0, -a, 10)) for a in (10, 38, 64)]), 0.01, 14)), '#ffd23c', 520, 0.03, gloss=0.1, sway=lambda P: (np.abs(P[:, 0]) - 0.9) * 1.6)
@egg_def('egg-candy')
def candy(e):
    sw = lambda P: np.sin(az(P) * 3 + P[:, 2] * 5.2); body(e, blush(over('#fff3ea', '#f27fae', lambda P: sstep(-0.12, 0.12, sw(P))), '#f0668a', 0.6, 1.16), 0.85); e.face(r=0.2, dx=0.32, z=1.46)
    s = [(0.0, 1.86, 0.6, 0.2), (0.1, 2.14, 0.45, 0.19), (0.2, 2.4, 0.29, 0.17), (0.3, 2.62, 0.14, 0.13)]; t = np.linspace(0, 1, 90); hel_ = np.column_stack([0.62 * (1 - t) ** 0.8 * np.cos(t * 23), 0.62 * (1 - t) ** 0.8 * np.sin(t * 23), 1.95 + t * 0.85])
    f = SU(0.045, *[at(torus((0, 0, 0), R, q), (0.03 * i, 0, z), (0, 7, 0)) for i, (R, q, z) in enumerate([(0.56, 0.2, 1.96), (0.38, 0.19, 2.2), (0.2, 0.17, 2.42)])], ellipsoid((0, 0, 2.1), (0.5, 0.5, 0.4)), tube([(0.05, 0, 2.55, 0.15), (0.12, 0, 2.72, 0.09), (0.24, 0, 2.8, 0.03)])); rng = np.random.default_rng(4); e.solid('cream', f, grad_z('#f48ab4', '#ffc4d8', 1.8, 2.7), 1300, 0.035, gloss=0.6)
    for i, c in enumerate(['#ffe066', '#6fd6e8', '#fffaf0', '#8ee08a']):
        pts = []
        for j in range(8): a = rng.uniform(0, 6.28); z = rng.uniform(1.92, 2.5); r = 0.1 + 0.68 * (1 - (z - 1.85) / 0.9); pts.append(at(tube([(-0.05, 0, 0, 0.022), (0.05, 0, 0, 0.022)]), (r * np.cos(a), r * np.sin(a), z), (0, rng.uniform(-60, 60), rng.uniform(0, 180))))
        e.solid('spr%d' % i, U(*pts), c, 240, 0.018)
@egg_def('egg-chef')
def chef(e):
    body(e, shell()); e.face(z=1.58, dx=0.28, r=0.12, kind='dot', mz=1.16, ms=0.6)
    y = front(0, 1.34)[1]; e.solid('tache', mirror(tube([(0.02, y - 0.05, 1.36, 0.06), (0.14, y - 0.05, 1.31, 0.065), (0.27, y - 0.0, 1.35, 0.04), (0.33, y + 0.03, 1.42, 0.015)], 0.03)), '#3a2214', 300, 0.022, gloss=0.4)
    e.solid('puff', lumps(SU(0.12, *[ball((0.4 * np.cos(a), 0.4 * np.sin(a), 2.62), 0.3) for a in np.arange(6) * np.pi / 3], ball((0, 0, 2.76), 0.4)), 0.01, 8), '#fffdf8', 800, gloss=0.1, sway=lambda P: (P[:, 2] - 2.4) * 0.5); e.solid('hatband', lambda P: cone((0, 0, 1.98), 0.55, 0.58, 0.5)(P) - 0.012 * np.cos(az(P) * 18), '#f6f1e6', 520, gloss=0.1)
    kerchief(e, '#d8342e')
def kerchief(e, c, z=0.86):
    e.solid('scarf', wrap(lambda P: np.abs(P[:, 2] - z - 0.1 * np.cos(az(P)) * -0.6) - 0.11, -0.02, 0.1, 0.07), over(c, C(c) * 0.72, line(lambda P: P[:, 2] - z + 0.06, 0.012)), 700, gloss=0.25)
    y = front(0, z)[1] - 0.1; e.solid('ends', mirror(at(slab([(0, 0), (0.22, -0.3), (0.03, -0.24)], 0.035), (0.02, y - 0.02, z - 0.02), (-12, 0, 0))), c, 260, 0.025, gloss=0.25, sway=lambda P: z - P[:, 2]); e.solid('knot', ellipsoid((0, y - 0.02, z - 0.02), (0.09, 0.07, 0.08)), C(c) * 1.05, 100, 0.022)
@egg_def('egg-detective')
def detective(e):
    plaid = lambda P: 0.55 * (sstep(0.0, 0.1, np.sin(az(P) * 14)) + sstep(0.0, 0.1, np.sin(P[:, 2] * 30))) / 2; tw = over('#a8703e', '#5a3418', plaid)
    body(e, shell()); e.face(z=1.42, r=0.19, dx=0.34, brows=8, brow_c='#6a4526', mz=1.0, ms=0.6); e.skin('cap', wrap(above(1.92), -0.02, 0.15), tw, 900, gloss=0.1)
    pk = lambda P: smax(np.abs(P[:, 2] - 1.93 + 0.3 * np.clip(np.abs(P[:, 1]) - 0.72, 0, 1)) - 0.035, np.maximum(egg(P) - 0.13 - 0.27 * sstep(0.25, 0.9, np.abs(P[:, 1])), -(egg(P) + 0.03)), 0.03); e.solid('peaks', pk, over('#94602f', '#5a3418', plaid), 700, 0.032, gloss=0.1)
    e.solid('ribbon', U(mirror(tube([(0, 0, 2.6, 0.04), (0.2, 0, 2.7, 0.07), (0.05, 0, 2.62, 0.03)], 0.02)), ball((0, 0, 2.6), 0.07)), '#7a4a22', 220, 0.025); bow(e, 0.78, '#3a2a24', 0.95)
    p = front(-0.34, 1.42); e.solid('monocle', at(torus((0, 0, 0), 0.24, 0.036), p + [-0.03, -0.09, 0], (80, 0, -20)), '#e8b13a', 320, 0.024, **GOLD); e.solid('chain', tube([(-0.56, p[1] - 0.04, 1.32, 0.018), (-0.78, -0.72, 1.0, 0.018), (-0.92, -0.4, 0.78, 0.018)]), '#e8b13a', 120, 0.02, **GOLD)
def spikes(e, c, n=7, a0=0.35, a1=2.6, s=0.24, tris=600):
    f = []
    for t in np.linspace(a0, a1, n):
        z = ZC + (UP if np.cos(t) > 0 else LO) * np.cos(t); y = np.sin(t); g = gradient(egg, np.array([[0, y, z]]), 0.02)[0]; f.append(at(cone((0, 0, 0), s * 0.75, 0.02, s * 1.5), (0, y + g[1] * 0.06, z + g[2] * 0.06), (-np.degrees(np.arctan2(g[1], g[2])), 0, 0)))
    e.solid('spikes', U(*f), c, tris, 0.035, gloss=0.4)
@egg_def('egg-dino')
def dino(e):
    body(e, blush(shell('#f2cf6a', 0.08, False), '#ee9a5a', 0.5, 1.2)); sp = [(a, z, r, 1) for a, z, r in [(0.9, 0.5, 0.1), (-0.8, 0.42, 0.12), (1.3, 1.0, 0.13), (-1.25, 1.1, 0.1), (0.35, 2.12, 0.08), (-0.6, 2.02, 0.09), (0.2, 0.3, 0.08), (1.9, 1.5, 0.12), (-1.9, 1.6, 0.13), (-1.6, 0.6, 0.12), (1.7, 0.45, 0.1), (2.5, 1.0, 0.11), (-2.5, 1.1, 0.12)]]
    hood(e, '#8fbf3c', (0, 1.4, 0.68, 0.48), 0.11, spots(grad_z('#6d9c2a', '#a6d04c', 0, 2.0), '#5f8f26', sp), '#7aa830', gloss=0.35); spikes(e, '#f2b640', 7, -0.12); e.face(z=1.52, dx=0.31, r=0.19, mouth=False); e.mouths(1.18, 1.1); teeth(e, 1.2)
    for s in (-1, 1): e.decal('nos%d' % s, disc2(0.022, 0.03, 8, 1), s * 0.07, 1.33, '#8a6a20', 0.01, 0.005)
def teeth(e, z, w=0.14, n=2, s=0.05, pid=0, c='#ffffff'):
    y = front(0, z)[1]; e.solid('teeth', U(*[at(cone((0, 0, 0), s * 0.6, 0.006, s * 1.6), (x, y - 0.02, z + 0.03), (180, 0, 0)) for x in np.linspace(-w, w, n)]), c, 60 * n, 0.014, gloss=0.8)
@egg_def('egg-diver')
def diver(e):
    br = dict(gloss=0.7, metal=0.75); body(e, shell()); e.face(z=1.56, dx=0.19, r=0.085, kind='dot', mz=1.36, ms=0.55)
    hl = ellipsoid((0, 0, 1.62), (0.98, 0.95, 0.88)); o = oval(0, 1.56, 0.42, 0.42); e.skin('helmet', lambda P: smax(hl(P), -np.maximum(o(P), -(egg(P) + 0.02)), 0.05), over('#b87a34', '#8a5520', line(lambda P: np.minimum(np.abs(np.abs(az(P)) - 1.35), np.abs(P[:, 2] - 2.1)), 0.02)), 1500, **br)
    y = -0.99; ring = lambda R, r: at(torus((0, 0, 0), R, r), (0, y, 1.56), (90, 0, 0)); e.solid('port', ring(0.45, 0.075), '#d99a45', 420, 0.03, **br); e.solid('bolts', at(ring_of(ball((0.45, 0, 0.07), 0.035), (0, 0, 0), 8), (0, y, 1.56), (90, 0, 0)), '#f0c070', 320, 0.018, **br)
    e.solid('sides', mirror(at(torus((0, 0, 0), 0.24, 0.07), (0.98, -0.05, 1.6), (0, 90, 0))), '#d99a45', 360, 0.03, **br); e.solid('bars', mirror(U(*[at(tube([(0, -0.24, 0, 0.025), (0, 0.24, 0, 0.025)]), (1.0, -0.05, 1.6 + d)) for d in (-0.09, 0.09)])), '#8a5520', 160, 0.022, **br); e.solid('top', torus((0, 0, 2.5), 0.24, 0.07), '#d99a45', 260, 0.03, **br)
    e.solid('collar', wrap(lambda P: np.abs(P[:, 2] - 0.84 + 0.18 * np.clip(-P[:, 1], 0, 1)) - 0.17, -0.02, 0.17, 0.05), over('#c88a3c', '#8a5520', line(lambda P: P[:, 2] - 0.98 + 0.18 * np.clip(-P[:, 1], 0, 1), 0.012)), 800, **br); arms(e, '#e6cfa4', '#b87a34')
@egg_def('egg-dragon')
def dragon(e):
    body(e, blush(shell('#f8cd94', 0.08, False), '#ee8a6a', 0.46, 1.18)); sc = lambda P: np.abs(np.sin(az(P) * 9 + (np.floor(P[:, 2] * 5) % 2) * 1.57)) * 0.12 - (P[:, 2] * 5 % 1) * 0.2 + 0.03
    hood(e, '#2f9a80', (0, 1.4, 0.62, 0.46), 0.11, over(grad_z('#1f7a68', '#45b898', 0, 2.1), '#1c6a5a', lambda P: 0.7 * line(sc, 0.012, 0.012)(P) * (P[:, 2] < 0.95)), '#278a72', gloss=0.5); spikes(e, '#ea6a2c', 6, -0.1, 2.3, 0.21)
    e.solid('horns', mirror(tube([(0.5, -0.05, 2.12, 0.14), (0.68, -0.08, 2.32, 0.11), (0.66, -0.12, 2.56, 0.03)])), over('#f4dfb4', '#cda874', line(lambda P: ((P[:, 2] * 9) % 1) - 0.5, 0.1, 0.05)), 340, 0.03, gloss=0.5); e.solid('frills', mirror(U(at(cone((0, 0, 0), 0.1, 0.01, 0.26), (0.95, 0, 1.6), (0, 70, 0)), at(cone((0, 0, 0), 0.09, 0.01, 0.22), (1.0, 0, 1.36), (0, 86, 0)))), '#ea6a2c', 240, 0.028)
    wing = slab([(0, 0), (0.18, 0.46), (0.72, 0.4), (0.6, 0.2), (0.66, -0.02), (0.44, 0.02), (0.36, -0.2), (0.2, -0.06)], 0.035); e.solid('wings', mirror(at(wing, (0.9, 0.38, 1.0), (0, 0, 24))), over('#f0935a', '#2f9a80', lambda P: sstep(1.36, 1.42, P[:, 2] + 0.1 * np.abs(P[:, 0]))), 560, 0.028, gloss=0.4, sway=lambda P: (np.abs(P[:, 0]) - 0.95) * 1.3)
    e.face(z=1.46, dx=0.28, r=0.17, mz=1.17, brows=6, brow_c='#6a3a1a', bh=1.15); teeth(e, 1.2, 0.1)
@egg_def('egg-easter')
def easter(e):
    z = lambda P: P[:, 2]; band = lambda a, b: (lambda P: np.maximum(a - z(P), z(P) - b)); p = flat('#fdeea4')
    for a, b, c in [(-1, 0.3, '#bfa6e6'), (0.3, 0.62, '#9fd8dc'), (0.62, 0.72, '#fdeea4'), (1.9, 2.12, '#f6b4c8'), (1.68, 1.9, '#a8dce4'), (2.12, 3, '#c3a9ea')]: p = over(p, c, inside(band(a, b), 0.008))
    for zz, c, c2 in [(0.66, '#f2a0bc', '#ffffff'), (1.9, '#fbe27a', '#e888a8')]: p = over(p, c, line(lambda P, zz=zz: P[:, 2] - zz - zig(14, 0.07)(P), 0.03))
    p = spots(p, '#ee8fae', [(a, 0.45, 0.05, 1) for a in np.arange(-3, 3.3, 0.52)], 0.012); p = spots(p, '#b48ae0', [(a, 1.78, 0.045, 1) for a in np.arange(-3, 3.3, 0.6)], 0.012)
    for s in (-1, 1): p = spots(p, '#b592e2', [(s * 1.02 + 0.11 * np.cos(t), 1.2 + 0.11 * np.sin(t), 0.055, 1) for t in np.arange(5) * 1.2566], 0.012); p = spots(p, '#ffd45a', [(s * 1.02, 1.2, 0.05, 1)], 0.01)
    body(e, blush(p, x=0.56, z=1.1), 0.75); e.face(z=1.42, r=0.19, dx=0.33, mz=1.06, brows=0, brow_c='#9a7ab8')
@egg_def('egg-eggtastic')
def eggtastic(e):
    body(e, grad_z('#e89a12', '#ffd84e', 0.1, 1.9), 0.95, metal=0.12); hol = lambda P: np.hypot(np.abs(P[:, 0]) - 0.33, P[:, 2] - 1.55) - 0.205; m = lambda P: np.maximum(np.abs(P[:, 2] - 1.55 - 0.03 * np.cos(P[:, 0] * 6)) - 0.24 + 0.1 * sstep(-0.35, 0.5, P[:, 1]), -np.maximum(hol(P), P[:, 1]))
    e.skin('mask', wrap(m, -0.02, 0.05, 0.03), '#2a5aa8', 900, gloss=0.4); e.face(z=1.55, dx=0.33, r=0.17, mz=1.18); cape(e, '#d42a30', z=1.18, open_=0.72, flare=0.5, bottom=0.06); e.decal('star', rings2(star(5, 0.25, 0.115), 3), 0, 0.72, '#fff6dc', 0.03, 0.05, gloss=0.6)
    e.solid('knots', mirror(tube([(0.62, -0.78, 1.16, 0.1), (0.86, -0.5, 1.16, 0.12)], 0.05)), '#d42a30', 160)
@egg_def('egg-elf')
def elf(e):
    body(e, shell(z=1.14)); e.face(z=1.42, r=0.2, mz=1.05); e.solid('cuff', wrap(lambda P: np.maximum(1.68 - P[:, 2], P[:, 2] - 1.9 - zig(8, 0.13)(P)), -0.02, 0.13, 0.03), '#d8332c', 900, 0.03, gloss=0.2)
    e.solid('hat', tube([(0, 0, 1.9, 0.84), (0.02, 0, 2.2, 0.6), (0.18, 0, 2.52, 0.36), (0.52, 0, 2.66, 0.2), (0.86, 0, 2.42, 0.08)], 0.08), over('#3f9a44', '#2c7a34', lambda P: sstep(0.35, -0.6, P[:, 0])), 760, gloss=0.2, sway=lambda P: P[:, 0] * 1.1); e.solid('bell', ball((0.9, 0, 2.3), 0.12), over('#f4b93a', '#8a5a14', line(lambda P: P[:, 2] - 2.28, 0.014)), 140, 0.03, sway=lambda P: P[:, 0] * 0 + 0.95, **GOLD)
    e.solid('ears', mirror(at(ellipsoid((0.16, 0, 0), (0.28, 0.07, 0.13)), (0.86, -0.05, 1.42), (0, -28, 14))), over(CREAM, '#f2ae9a', lambda P: 0.8 * (1 - sstep(0.02, 0.08, np.abs(P[:, 2] - 1.42 - 0.5 * (np.abs(P[:, 0]) - 0.86))))), 260, 0.03)
    e.solid('ruff', wrap(lambda P: np.maximum(P[:, 2] - 0.74, 0.56 - zig(11, 0.12)(P) - P[:, 2]), 0.0, 0.12, 0.03), '#3f9a44', 900, 0.03, gloss=0.2); e.solid('cane', lambda P: np.hypot(P[:, 2] - 0.76, egg(P) - 0.07) - 0.07, over('#fff6ea', '#d8332c', lambda P: sstep(-0.1, 0.1, np.sin(az(P) * 14 + P[:, 2] * 24))), 700, 0.028, gloss=0.6)
@egg_def('egg-frog')
def frog(e):
    body(e, blush(shell('#fbd7a4', 0.06, False), '#f09a7a', 0.5, 1.12)); belly = oval(0, 0.36, 0.52, 0.4); eyes = mirror(ball((0.5, -0.12, 2.18), 0.29)); f = SU(0.1, off(egg, 0.11), eyes)
    hood(e, '#7cc440', (0, 1.38, 0.68, 0.48), 0.11, over(grad_z('#58a02c', '#8ed452', 0, 2.0), '#e9efb0', inside(belly, 0.02)), '#68b034', f, 1900, gloss=0.55)
    for s in (-1, 1): p = np.array([s * 0.52, -0.36, 2.24]); e.solid('fe%d' % s, ellipsoid(p, (0.19, 0.1, 0.19)), '#fffbe8', 140, 0.03, gloss=0.95); e.solid('fp%d' % s, ellipsoid(p + [0, -0.075, 0], (0.115, 0.05, 0.12)), '#1f140c', 100, 0.022, gloss=1); e.solid('fg%d' % s, ellipsoid(p + [-0.04, -0.12, 0.05], (0.034, 0.02, 0.036)), '#ffffff', 40, 0.012, glow=1)
    e.face(z=1.46, dx=0.31, r=0.18, mz=1.13); e.decal('n1', disc2(0.018, 0.024, 8, 1), -0.07, 1.98, '#3a6a1a', 0.125, 0.004); e.decal('n2', disc2(0.018, 0.024, 8, 1), 0.07, 1.98, '#3a6a1a', 0.125, 0.004)
@egg_def('egg-galactic')
def galactic(e):
    rng = np.random.default_rng(7); st = [(rng.uniform(-3.1, 3.1), rng.uniform(0.15, 2.3), rng.uniform(0.008, 0.02), 1) for _ in range(60)]
    neb = lambda P: 0.5 + 0.5 * np.sin(P[:, 0] * 3 + 2 * np.sin(P[:, 2] * 2.4)) * np.sin(P[:, 2] * 3 + P[:, 1] * 2); p = lambda P: C('#161c44') + (C('#4a3a98') - C('#161c44')) * neb(P)[:, None] * 0.75; p = over(p, '#3f7ab8', lambda P: 0.6 * np.exp(-((P[:, 2] - 0.62 - 0.4 * P[:, 0]) / 0.1) ** 2) * np.exp(-((P[:, 0] - 0.4) / 0.3) ** 2) * (P[:, 1] < 0))
    body(e, blush(spots(p, '#fdfbe8', st, 0.01), '#e87a9a', 0.58, 1.12, a=0.6), 0.95); e.face(z=1.42, r=0.21, iris='#2a4a9a', ink='#0c1230', white='#dff0ff', mouth=False); e.mouths(1.0, 1.0, '#ffd9e4')
    e.solid('rim', cord(lambda P: P[:, 2] - 0.72, 0.075, 0.07), '#c4cfe0', 460, 0.032, gloss=0.8, metal=0.6); e.solid('back', wrap(lambda P: np.maximum(0.74 - P[:, 2], 0.25 - P[:, 1]), 0.09, 0.14, 0.02), '#8fb4d8', 420, gloss=1); arch = lambda P: np.maximum(np.hypot(egg(P) - 0.13, P[:, 1] - 0.12) - 0.035, 0.74 - P[:, 2]); e.solid('arch', arch, '#dcecf8', 320, 0.026, gloss=1)
    e.solid('aerial', U(cone((0, 0.05, 2.5), 0.12, 0.09, 0.09), cone((0, 0.05, 2.56), 0.03, 0.03, 0.24)), '#c4cfe0', 200, 0.022, gloss=0.8, metal=0.6); e.solid('bulb', ball((0, 0.05, 2.88), 0.095), '#6ff2e6', 110, 0.026, gloss=1, glow=0.7)
@egg_def('egg-halloween')
def halloween(e):
    rib = lambda P: -0.045 * np.abs(np.cos(az(P) * 5)) ** 0.5 + 0.03; f = lambda P: egg(P) + 0.05 * (1 - np.abs(np.sin(az(P) * 5 + np.pi / 2)) ** 0.6) * sstep(0, 0.5, np.hypot(P[:, 0], P[:, 1])) - 0.02
    body(e, over(grad_z('#d8620c', '#ff9a26', 0, 1.9), '#b84e08', lambda P: 0.7 * (1 - sstep(0.02, 0.2, np.abs(np.sin(az(P) * 5 + np.pi / 2))))), 0.55, f, 2000); k = dict(gloss=0.3, body=off(egg, 0.0))
    for s in (-1, 1): e.decal('socket%d' % s, disc2(0.2, 0.24, 20, 3), s * 0.34, 1.5, '#3a1a08', 0.02, 0.01, pid=PID['eye' + ('L' if s < 0 else 'R')]); e.decal('gl%d' % s, disc2(0.09, 0.11, 12, 2), s * 0.32, 1.44, '#ffca4a', 0.04, 0.02, glow=0.8, pid=PID['iris' + ('L' if s < 0 else 'R')]); [e.pivot(PID[n + ('L' if s < 0 else 'R')], front(s * 0.34, 1.46)) for n in ('eye', 'iris')]
    e.mouths(1.15, 1.9, '#3a1a08'); bat = [(0, 0.1), (0.05, 0.13), (0.09, 0.07), (0.24, 0.12), (0.36, 0.02), (0.26, 0.0), (0.2, -0.08), (0.11, -0.03), (0, -0.12)]
    e.solid('bat', at(slab(bat + [(-x, z) for x, z in bat[-2:0:-1]], 0.04), (0, front(0, 0.68)[1] - 0.04, 0.68), (6, 0, 0)), '#2a1c24', 300, 0.022)
    H_ = lambda f: at(f, (0.1, 0, 2.14), (0, 14, 0)); e.solid('hat', H_(tube([(0, 0, 0, 0.52), (0, 0, 0.4, 0.34), (0.1, 0, 0.72, 0.16), (0.36, 0, 0.84, 0.05)], 0.06)), '#33292f', 600, gloss=0.2, sway=lambda P: (P[:, 2] - 2.5) * 0.9); e.solid('brim', H_(lambda P: smax(np.hypot(P[:, 0], P[:, 1]) - 0.9, np.abs(P[:, 2] - 0.1 * np.sin(P[:, 0] * 3)) - 0.035, 0.03)), '#33292f', 520, gloss=0.2); e.solid('hb', H_(lambda P: smax(np.abs(np.hypot(P[:, 0], P[:, 1]) - 0.5 + 0.35 * P[:, 2]) - 0.05, np.abs(P[:, 2] - 0.14) - 0.07, 0.02)), '#ee7a1c', 360, 0.03)
@egg_def('egg-king')
def king(e):
    body(e, shell(z=1.18)); e.face(brows=0, r=0.2, dx=0.33, mz=1.16); crown(e, 0, 0.44, 0.5, 7, pos=(0, 0, 2.18)); cape(e, '#b81f26', fur='#fffaf0'); clasp(e)
@egg_def('egg-kitten')
def kitten(e):
    a = spots(shell('#fff6e8', 0.08, False), '#e09a58', [(-1.0, 1.95, 0.52, 1), (-0.55, 0.5, 0.16, 1), (-1.6, 0.7, 0.4, 1), (2.6, 1.4, 0.5, 1)], 0.03); a = spots(a, '#8a6242', [(0.62, 1.98, 0.38, 1), (1.25, 0.62, 0.36, 1), (0.42, 0.95 - 0.3, 0.09, 1), (-2.4, 1.2, 0.4, 1)], 0.03); body(e, blush(a, z=1.34, r=0.1), 0.4)
    ear = lambda P: cone((0, 0, 0), 0.3, 0.03, 0.52, 0.06)((P) * [1, 1.8, 1]) * 0.7; M = [((s * 0.52, -0.02, 2.0), (0, s * 22, 0)) for s in (-1, 1)]; e.solid('ears', U(*[at(ear, *m) for m in M]), over('#e09a58', '#8a6242', lambda P: (P[:, 0] > 0) * 1.0), 380, 0.032, gloss=0.2, sway=lambda P: (P[:, 2] - 2.1) * 0.6)
    e.solid('earin', U(*[at(lambda P: ear((P - [0, -0.07, 0.03]) / 0.68) * 0.68, *m) for m in M]), '#f4a8a0', 260, 0.026); e.face(z=1.6, dx=0.33, r=0.135, kind='dot', mz=1.34, ms=0.8); e.decal('nose', disc2(0.06, 0.042, 12, 2), 0, 1.46, '#ee8078', 0.03, 0.04)
    e.solid('whisk', mirror(U(*[tube([(0.66, -0.62, 1.42 + d * 0.5, 0.014), (1.0, -0.62, 1.44 + d, 0.012), (1.24, -0.52, 1.42 + d * 1.6, 0.007)]) for d in (-0.1, 0.0, 0.1)])), '#6a4a34', 320, 0.014, sway=lambda P: (np.abs(P[:, 0]) - 0.8) * 1.2); e.solid('tail', tube([(0.3, 0.9, 0.3, 0.12), (0.9, 1.0, 0.5, 0.12), (1.05, 0.8, 0.95, 0.12), (0.9, 0.75, 1.2, 0.1)], 0.03), over('#e09a58', '#8a6242', lambda P: sstep(0.8, 0.9, P[:, 2])), 300, sway=lambda P: P[:, 2] * 0.8)
@egg_def('egg-knight')
def knight(e):
    st = dict(gloss=0.8, metal=0.75); body(e, shell()); e.face(z=1.4, dx=0.24, r=0.095, kind='dot', mz=1.22, ms=0.6); o = lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - 0.56, np.abs(P[:, 2] - 1.36) - 0.26), P[:, 1])
    e.skin('helm', wrap(lambda P: np.maximum(0.84 - P[:, 2], -o(P)), -0.02, 0.14, 0.05), over('#aab3bd', '#6c7680', line(lambda P: np.minimum(np.abs(P[:, 2] - 1.0), np.abs(np.abs(az(P)) - 1.5)), 0.014)), 1500, **st)
    sl = lambda P: np.maximum(np.abs((P[:, 0] * 6.5) % 1 - 0.5) - 0.17, np.abs(P[:, 2] - 1.86) - 0.09) / 6.5; e.skin('visor', wrap(lambda P: np.maximum(np.abs(P[:, 2] - 1.82) - 0.24, P[:, 1] - 0.1), 0.1, 0.23, 0.06), over(over('#b9c2cb', '#7e8892', line(lambda P: np.abs(P[:, 2] - 1.82) - 0.19, 0.012)), '#1f2328', inside(sl, 0.006)), 800, **st); e.solid('pivots', mirror(ball((0.98, 0.02, 1.7), 0.1)), '#e8edf2', 140, 0.026, **st)
    e.solid('plume', lumps(tube([(0, 0.05, 2.5, 0.07), (-0.1, 0.0, 2.8, 0.17), (-0.45, 0.02, 2.92, 0.2), (-0.8, 0.05, 2.66, 0.13), (-0.92, 0.05, 2.42, 0.04)], 0.06), 0.03, 15), over('#5a9ae0', '#a8d0ff', lambda P: sstep(-0.3, 0.7, np.sin(P[:, 0] * 18 + P[:, 2] * 10))), 520, gloss=0.15, sway=lambda P: (P[:, 2] - 2.4) * 1.2 + np.abs(P[:, 0]) * 0.4)
    sh = [(0, -0.22), (0.17, -0.06), (0.18, 0.16), (0, 0.2), (-0.18, 0.16), (-0.17, -0.06)]; y = front(0, 0.8)[1]; e.solid('shield', at(slab(sh, 0.05), (0, y - 0.12, 0.78), (-8, 0, 0)), '#dfe6ec', 180, 0.022, **st); e.solid('shield2', at(slab([(x * 0.76, z * 0.76) for x, z in sh], 0.05), (0, y - 0.15, 0.78), (-8, 0, 0)), '#3a78c8', 160, 0.02, gloss=0.8)
    e.solid('pauld', mirror(lambda P: smax(ball((1.0, 0, 0.96), 0.27)(P), 0.86 - P[:, 2], 0.04)), '#aab3bd', 260, 0.03, **st); arms(e, '#98a2ac', '#aab3bd')
@egg_def('egg-mummy')
def mummy(e):
    w = lambda P: np.sin(P[:, 2] * 15 + 2.2 * np.sin(az(P) * 1.0 + 0.6) + 1.2 * np.sin(az(P) * 2)); f = lambda P: egg(P) - 0.02 - 0.03 * np.clip(w(P) * 0.7 + 0.3, 0, 1); slit = lambda P: np.maximum(np.abs(P[:, 2] - 1.5 - 0.16 * P[:, 0]) - 0.2, np.maximum(P[:, 1], np.abs(P[:, 0]) - 0.7))
    body(e, over(over('#efe0bd', '#c2a878', line(w, 0.16, 0.12)), '#a07a50', inside(slit, 0.02)), 0.12, f, 2300); e.face(z=1.5, dx=0.34, r=0.23, only=(-1,), mz=1.05); e.meta['pivots'].update({'2': e.meta['pivots']['1'], '7': e.meta['pivots']['6']})
    e.solid('loose', tube([(0.62, -0.72, 1.5, 0.14), (0.75, -0.8, 1.05, 0.15), (0.78, -0.82, 0.6, 0.15), (0.92, -0.86, 0.2, 0.13)], 0, (1, 3.5)), over('#f4e8ca', '#c8ae80', line(lambda P: ((P[:, 0] - 0.1 * P[:, 2]) * 7 % 1) - 0.5, 0.07, 0.05)), 360, 0.028, gloss=0.1, sway=lambda P: 1.3 - P[:, 2])
@egg_def('egg-ninja')
def ninja(e):
    sl = lambda P: np.maximum(np.abs(P[:, 2] - 1.5) - 0.2 + 0.05 * np.abs(P[:, 0]), np.maximum(np.abs(P[:, 0]) - 0.66, P[:, 1])); body(e, over(grad_z('#22252c', '#474c58', 0, 2.2), '#f6c89a', inside(sl, 0.015)), 0.35); e.face(z=1.5, dx=0.29, r=0.115, kind='dot', brows=22, mouth=False, bh=1.25)
    e.solid('band', wrap(lambda P: np.abs(P[:, 2] - 1.86) - 0.13, -0.02, 0.08, 0.05), '#33589a', 700, gloss=0.25); e.solid('mask', wrap(lambda P: np.abs(P[:, 2] - 1.12) - 0.2, -0.02, 0.09, 0.07), over('#33589a', '#24427a', line(lambda P: np.minimum(np.abs(P[:, 2] - 1.08 + 0.06 * np.cos(P[:, 0] * 3)), np.abs(P[:, 2] - 1.2 - 0.05 * P[:, 0])), 0.012)), 800, gloss=0.25)
    e.solid('tails', U(tube([(0.7, 0.35, 1.88, 0.07), (1.05, 0.4, 2.02, 0.13), (1.45, 0.35, 1.92, 0.12)], 0, (1, 2.6)), tube([(0.7, 0.35, 1.82, 0.07), (1.05, 0.42, 1.72, 0.13), (1.4, 0.36, 1.5, 0.12)], 0, (1, 2.6))), '#33589a', 420, gloss=0.25, sway=lambda P: (P[:, 0] - 0.7) * 1.4); e.solid('knot', ball((0.76, 0.32, 1.86), 0.12), '#3f68b0', 110); arms(e, over('#2b2f38', '#33589a', lambda P: 1 - sstep(0.76, 0.8, P[:, 2])), '#f6c89a')
@egg_def('egg-panda')
def panda(e):
    body(e, shell('#ffffff', 0.05, False), 0.4); patch = lambda P: np.hypot((np.abs(P[:, 0]) - 0.32) * 1.1 + (P[:, 2] - 1.45) * 0.35, (P[:, 2] - 1.45) * 0.85) - 0.22; arm = lambda P: np.maximum(np.abs(P[:, 2] - 0.78) - 0.22 - 0.1 * sstep(-0.4, 0.4, P[:, 1]), -(np.hypot(P[:, 0] / 0.72, (P[:, 2] - 0.42) / 0.5) - 1 + 9 * (P[:, 1] > 0)))
    e.parts.clear(); e.rows.clear(); body(e, over(over(shell('#ffffff', 0.08, False), '#2c2b30', inside(arm, 0.02)), '#2c2b30', lambda P: inside(patch, 0.02)(P) * (P[:, 1] < 0)), 0.35)
    e.solid('hoodrim', cord(oval(0, 1.44, 0.8, 0.66), 0.05, 0.03), '#ece8e0', 620, 0.03, gloss=0.15); e.solid('ears', mirror(ellipsoid((0.62, 0.05, 2.12), (0.26, 0.16, 0.25))), '#2c2b30', 280, gloss=0.15, sway=lambda P: (P[:, 2] - 2.1) * 0.6); e.solid('earin', mirror(ellipsoid((0.62, -0.07, 2.12), (0.15, 0.09, 0.14))), '#5a565c', 160); e.face(z=1.46, dx=0.31, r=0.12, kind='dot', iris='#1a1210', mz=1.1, ms=0.85); e.decal('nose', disc2(0.08, 0.055, 14, 2), 0, 1.25, INK, 0.03, 0.045, gloss=0.9)
    fluff(e, 'tuft', [(0, -0.02, 2.42), (0.06, -0.02, 2.5), (-0.05, 0, 2.5)], 0.07, '#ffffff', tris=120)
@egg_def('egg-penguin')
def penguin(e):
    m = lambda P: np.maximum(np.minimum(np.hypot(np.abs(P[:, 0]) - 0.3, (P[:, 2] - 1.5)) - 0.37, np.hypot(P[:, 0] / 0.68, (P[:, 2] - 0.6) / 0.62) * 0.65 - 0.65), P[:, 1]); body(e, blush(over(grad_z('#1e2838', '#3a4a62', 0, 2.2), '#fffaf0', inside(m, 0.015)), '#f2a49a', 0.52, 1.28, 0.1), 0.6); e.face(z=1.56, dx=0.28, r=0.125, kind='dot', iris='#1c2436', mouth=False)
    y = front(0, 1.34)[1]; e.solid('beak', U(at(lambda P: cone((0, 0, 0), 0.15, 0.03, 0.22)(P * [1, 1.5, 1]) * 0.75, (0, y + 0.03, 1.37), (88, 0, 0)), at(lambda P: cone((0, 0, 0), 0.11, 0.02, 0.15)(P * [1, 1.5, 1]) * 0.75, (0, y + 0.04, 1.27), (104, 0, 0))), '#f29a2c', 280, 0.022, gloss=0.6); bow(e, 0.98, '#d8332c', 0.9); e.solid('wings', mirror(at(ellipsoid((0, 0, -0.34), (0.1, 0.24, 0.44)), (1.0, 0.0, 1.16), (0, -24, 0))), '#28344a', 360, gloss=0.6, sway=lambda P: (1.0 - P[:, 2]) * 0.8); e.solid('tuft', tube([(0, 0, 2.36, 0.07), (0.06, 0, 2.5, 0.05), (0.16, 0, 2.56, 0.015)]), '#28344a', 80, 0.024)
    e.solid('feet', mirror(ellipsoid((0.36, -0.72, 0.05), (0.24, 0.3, 0.09))), '#f29a2c', 220, 0.03)
@egg_def('egg-pirate')
def pirate(e):
    body(e, shell()); e.face(z=1.46, dx=0.34, r=0.14, kind='dot', only=(-1,), mz=1.12, ms=1.0, brows=0); e.meta['pivots'].update({'2': e.meta['pivots']['1'], '7': e.meta['pivots']['6'], '4': e.meta['pivots']['3']})
    e.solid('strap', wrap(lambda P: np.abs(P[:, 2] - 1.6 + 0.42 * P[:, 0] - 0.05) - 0.03, 0, 0.04, 0.02), '#241c1a', 420, 0.026); e.decal('patch', rings2([(-0.2, 0.13), (-0.08, 0.17), (0.08, 0.17), (0.2, 0.13), (0.18, -0.04), (0.08, -0.17), (-0.08, -0.17), (-0.18, -0.04)], 3), 0.36, 1.46, '#241c1a', 0.05, 0.05, gloss=0.4)
    brim = lambda P: 0.3 + 0.2 * np.cos(3 * (np.arctan2(P[:, 1], P[:, 0]) + np.pi / 2) + np.pi) * -1; e.solid('hatdome', ellipsoid((0, 0.02, 2.05), (0.72, 0.66, 0.5)), '#2f2724', 460, gloss=0.2)
    up = lambda P: smax(np.abs(np.hypot(P[:, 0] * 0.86, P[:, 1]) - 0.72 - 0.28 * np.clip(P[:, 2] - 1.8, 0, 1)) - 0.045, np.maximum(1.76 - P[:, 2], P[:, 2] - 2.12 - 0.26 * np.cos(2 * (az(P) - 0)) * 1.0 - 0.1), 0.03); e.solid('brim', up, over('#3a302c', '#d8a63a', lambda P: sstep(-0.09, -0.07, P[:, 2] - 2.22 - 0.26 * np.cos(2 * az(P)))), 1200, 0.034, gloss=0.25)
    sk = lambda P: np.abs(P[:, 1]) ; y = -0.98; e.solid('skull', at(U(ellipsoid((0, 0, 0.03), (0.13, 0.05, 0.12)), box((0, 0, -0.09), (0.075, 0.04, 0.05), 0.02)), (0, y + 0.02, 2.16), (-16, 0, 0)), '#fbf4e4', 160, 0.02); e.solid('sockets', at(mirror(ellipsoid((0.05, -0.04, 0.02), (0.034, 0.03, 0.036))), (0, y + 0.02, 2.16), (-16, 0, 0)), '#241c1a', 70, 0.012); e.solid('bones', at(U(tube([(-0.2, 0.02, -0.16, 0.026), (0.2, 0.02, 0.1, 0.026)]), tube([(0.2, 0.02, -0.16, 0.026), (-0.2, 0.02, 0.1, 0.026)])), (0, y + 0.02, 2.16), (-16, 0, 0)), '#fbf4e4', 160, 0.018)
    e.solid('ring', at(torus((0, 0, 0), 0.12, 0.028), (-0.98, -0.2, 1.2), (90, 0, 60)), '#f0b431', 200, 0.018, **GOLD); arms(e)
@egg_def('egg-princess')
def princess(e):
    body(e, shell('#f9c3cc', 0.08, c='#f07a90', z=1.24), 0.85); e.face(z=1.58, dx=0.33, r=0.145, kind='dot', mz=1.26, ms=0.95); lashes(e, 1.58, 0.33, 0.145)
    f = lambda P: 1.0 - 0.16 * np.cos(az(P)); e.solid('pearls', lambda P: np.minimum(ln(np.column_stack([((az(P) / (2 * np.pi) * 40) % 1 - 0.5) * 2 * np.pi / 40, P[:, 2] - f(P), egg(P) - 0.05])) - 0.066, 9), '#fff4ec', 2200, 0.028, gloss=1)
    tiara = [(-0.5, 0), (0.5, 0), (0.52, 0.12), (0.36, 0.1), (0.3, 0.28), (0.18, 0.14), (0, 0.46), (-0.18, 0.14), (-0.3, 0.28), (-0.36, 0.1), (-0.52, 0.12)]; g = poly2(tiara); bend = lambda P: np.maximum(g(np.column_stack([np.arctan2(P[:, 0], -P[:, 1]) * 0.55, P[:, 2] - 2.05])), np.abs(np.hypot(P[:, 0], P[:, 1]) - 0.6 + 0.1 * (P[:, 2] - 2.05)) - 0.035); e.solid('tiara', off(bend, 0.01), '#f6bc3a', 700, 0.026, **GOLD); e.solid('gem', ellipsoid((0, -0.62, 2.24), (0.06, 0.05, 0.085)), '#d86ab8', 90, 0.02, gloss=1); e.solid('gems', mirror(ball((0.3, -0.52, 2.2), 0.042)), '#d86ab8', 90, 0.016, gloss=1)
def lashes(e, z, dx, r):
    for s in (-1, 1): e.decal('lash%d' % s, strip2([(s * r * 0.3, r * 0.95), (s * r * 0.95, r * 0.75), (s * r * 1.5, r * 1.15)], [0.012, 0.026, 0.01]), s * dx, z, INK, 0.02, 0.02, pid=PID['eye' + ('L' if s < 0 else 'R')], occlude=False)
@egg_def('egg-robot')
def robot(e):
    seams = lambda P: np.minimum(np.abs(np.abs(az(P)) - 0.7) * 0.8, np.minimum(np.abs(P[:, 2] - 0.98), np.abs(P[:, 2] - 1.92))); riv = lambda P: np.minimum(ln(np.column_stack([((az(P) / 0.35) % 1 - 0.5) * 0.35, P[:, 2] - 1.04])), ln(np.column_stack([np.abs(az(P)) - 0.78, ((P[:, 2] / 0.3) % 1 - 0.5) * 0.3])))
    body(e, over(over(grad_z('#7f8f9a', '#c2d0d8', 0, 2.0), '#4a5862', line(seams, 0.012)), '#e4edf2', lambda P: 1 - sstep(0.02, 0.034, riv(P))), 0.8, metal=0.6)
    for s in (-1, 1): L = 'L' if s < 0 else 'R'; p = front(s * 0.34, 1.5); e.decal('rim' + L, disc2(0.25, 0.25, 22, 3), s * 0.34, 1.5, '#5a6872', 0.02, 0.05, gloss=0.8, metal=0.6); e.decal('eye' + L, disc2(0.185, 0.185, 20, 3), s * 0.34, 1.5, over('#ffb52a', '#ffe48a', lambda P, s=s: 1 - sstep(0.03, 0.14, np.hypot(P[:, 0] - s * 0.34, P[:, 2] - 1.5))), 0.075, 0.05, gloss=1, glow=0.55, pid=PID['eye' + L]); e.pivot(PID['eye' + L], p); e.pivot(PID['iris' + L], p)
    e.mouths(1.12, 1.0); y = front(0, 0.62)[1]; e.solid('panel', at(box((0, 0, 0), (0.36, 0.05, 0.22), 0.04), (0, y + 0.0, 0.62), (10, 0, 0)), '#9aa9b3', 160, 0.03, gloss=0.7, metal=0.5)
    for i, c in enumerate(['#5ac8c0', '#f0b431', '#e0503c']): e.solid('kn%d' % i, ellipsoid((-0.2 + 0.2 * i, y - 0.07, 0.7), (0.06, 0.05, 0.06)), c, 70, 0.02, gloss=1)
    e.solid('strip', at(box((0, 0, 0), (0.26, 0.03, 0.05), 0.02), (0, y - 0.04, 0.52), (10, 0, 0)), over('#e0503c', '#f0b431', lambda P: (np.floor(P[:, 0] * 7) % 2 == 0) * 1.0), 120, 0.02); e.solid('ears', mirror(at(cone((0, 0, 0), 0.2, 0.15, 0.14), (0.9, 0, 1.5), (0, 90, 0))), '#7f8f9a', 260, 0.03, gloss=0.8, metal=0.6)
    e.solid('mast', U(cone((0, 0, 2.38), 0.13, 0.08, 0.08), cone((0, 0, 2.4), 0.028, 0.028, 0.3)), '#7f8f9a', 200, 0.022, gloss=0.8, metal=0.6, sway=lambda P: P[:, 2] - 2.4); e.solid('lamp', ball((0, 0, 2.78), 0.12), '#e23a32', 130, 0.028, gloss=1, glow=0.35, sway=lambda P: P[:, 2] - 2.4)
@egg_def('egg-rockstar')
def rockstar(e):
    body(e, shell()); hair = SU(0.12, wrap(lambda P: np.maximum(1.92 - 0.5 * sstep(-0.3, 0.3, P[:, 1]) - 0.0 * P[:, 0] - P[:, 2], -9), -0.02, 0.14), tube([(0.45, -0.45, 2.1, 0.28), (0.1, -0.62, 2.35, 0.34), (-0.35, -0.55, 2.5, 0.3), (-0.42, -0.3, 2.78, 0.12)], 0.1), mirror(tube([(0.88, -0.2, 1.85, 0.12), (0.95, -0.22, 1.5, 0.09), (0.96, -0.24, 1.2, 0.03)], 0.03)))
    e.solid('hair', lambda P: hair(P) - 0.012 * np.sin(P[:, 0] * 16 + P[:, 2] * 10), over('#1e1a1e', '#5a5462', lambda P: 0.7 * sstep(0.6, 1, np.sin(P[:, 0] * 8 + P[:, 2] * 5))), 1300, gloss=0.8); e.mouths(1.02, 1.1); y = front(0.36, 1.46)[1] - 0.1
    for s in (-1, 1): st = star(5, 0.33, 0.17, 0.0); q = at(slab(st, 0.045), (s * 0.36, y, 1.44), (0, 0, s * 16)); e.solid('fr%d' % s, q, '#e0508c', 300, 0.024, gloss=0.8); e.solid('gl%d' % s, at(slab([(a * 0.72, b * 0.72) for a, b in st], 0.05), (s * 0.36, y - 0.012, 1.44), (0, 0, s * 16)), over('#8a1a4a', '#f08ab8', lambda P: sstep(0.0, 0.05, np.sin((P[:, 0] + P[:, 2]) * 13) - 0.75)), 220, 0.022, gloss=1)
    e.solid('bridge', tube([(-0.12, y - 0.02, 1.48, 0.03), (0.12, y - 0.02, 1.48, 0.03)]), '#e0508c', 60, 0.018); e.solid('temples', mirror(tube([(0.62, y + 0.1, 1.5, 0.028), (0.92, -0.3, 1.55, 0.028), (0.96, 0.1, 1.55, 0.028)])), '#e0508c', 120, 0.02)
    e.decal('bolt', rings2([(0.02, 0.2), (0.14, 0.2), (0.06, 0.05), (0.15, 0.05), (-0.06, -0.22), (0.0, -0.03), (-0.1, -0.03)], 3), 0.45, 0.72, '#f5bd32', 0.02, 0.02, gloss=0.6)
@egg_def('egg-santa')
def santa(e):
    suit = over('#fbd3b0', '#c8262a', lambda P: 1 - sstep(0.86, 0.88, P[:, 2] - 0.25 * sstep(-0.7, 0.3, P[:, 1]))); belt = over(suit, '#3a2418', inside(lambda P: np.abs(P[:, 2] - 0.28) - 0.09, 0.01)); body(e, blush(belt, '#ee7a68', 0.56, 1.4, 0.12)); e.face(z=1.58, dx=0.3, r=0.13, kind='dot', brows=-6, brow_c='#ffffff', mouth=False)
    fluff(e, 'beard', [(0.62 * np.sin(a), front(0.6 * np.sin(a), 1.18 - 0.22 * np.cos(a))[1] - 0.04, 1.2 - 0.36 * np.cos(a)) for a in np.linspace(-1.75, 1.75, 11)] + [(x, front(x, z)[1] - 0.06, z) for x, z in [(-0.3, 0.98), (0, 0.9), (0.3, 0.98), (-0.16, 0.68), (0.16, 0.68), (0, 0.55)]], 0.22, '#ffffff', 0.08, 0.02, 1300)
    y = front(0, 1.3)[1]; e.solid('tache', mirror(tube([(0.03, y - 0.14, 1.32, 0.1), (0.2, y - 0.13, 1.28, 0.1), (0.42, y + 0.0, 1.36, 0.03)], 0.04)), '#ffffff', 260, 0.03, gloss=0.1); e.solid('nose', ball((0, y - 0.13, 1.42), 0.1), '#f29a84', 110, 0.026, gloss=0.6); e.decal('mth', disc2(0.1, 0.07, 14, 2), 0, 1.15, '#b8382e', 0.21, 0.01)
    fluff(e, 'cuff', [(0.76 * np.sin(a), -0.76 * np.cos(a), 1.88) for a in np.linspace(0, 2 * np.pi, 19)[:-1]], 0.17, '#ffffff', 0.08, 0.02, 1000); e.solid('hat', tube([(0, 0, 1.95, 0.7), (0.05, 0, 2.3, 0.5), (0.35, 0, 2.58, 0.3), (0.8, 0, 2.42, 0.16), (1.02, -0.05, 2.0, 0.08)], 0.08), over('#d42a2c', '#a81c20', lambda P: sstep(0.3, -0.6, P[:, 0])), 760, gloss=0.15, sway=lambda P: P[:, 0] * 1.0); fluff(e, 'pom', [(1.04, -0.05, 1.86)], 0.18, '#ffffff', tris=220, sway=lambda P: P[:, 0] * 0 + 0.95)
    y2 = front(0, 0.28)[1]; e.solid('buckle', at(D(box((0, 0, 0), (0.15, 0.04, 0.11), 0.02), box((0, 0, 0), (0.09, 0.1, 0.055), 0.01), 0.01), (0, y2 - 0.03, 0.28), (24, 0, 0)), '#f0b431', 260, 0.02, **GOLD)
@egg_def('egg-snowman')
def snowman(e):
    body(e, shell('#fbfdff', 0.09, False), 0.3); e.face(z=1.6, dx=0.31, r=0.11, kind='dot', iris='#241c1c', mouth=False)
    for x, z in [(-0.26, 1.24), (-0.14, 1.17), (0, 1.14), (0.14, 1.17), (0.26, 1.24)]: e.decal('c%d' % int(x * 100), disc2(0.038, 0.038, 10, 2), x, z, '#241c1c', 0.01, 0.035, gloss=0.5)
    y = front(0, 1.42)[1]; e.solid('nose', at(lambda P: cone((0, 0, 0), 0.095, 0.015, 0.5)(P) - 0.008 * np.sin(P[:, 2] * 40), (0, y + 0.04, 1.42), (86, 0, -28)), '#ee7a24', 260, 0.024, gloss=0.4); scarf(e, 0.86)
    H_ = lambda f: at(f, (0.12, 0, 2.2), (0, 12, 0)); e.solid('hat', H_(U(cone((0, 0, 0.02), 0.36, 0.42, 0.5, 0.04), cone((0, 0, 0), 0.62, 0.62, 0.07))), '#2e2a30', 520, gloss=0.4); e.solid('hatband', H_(lambda P: smax(np.abs(np.hypot(P[:, 0], P[:, 1]) - 0.38) - 0.03, np.abs(P[:, 2] - 0.15) - 0.07, 0.02)), '#c8342c', 260, 0.028)
@egg_def('egg-strawberry')
def strawberry(e):
    def seeds(P):
        r = np.floor(P[:, 2] / 0.27); a = az(P) / (2 * np.pi) * 13 + (r % 2) * 0.5; return ln(np.column_stack([(a % 1 - 0.5) * 2 * np.pi / 13 * np.maximum(np.hypot(P[:, 0], P[:, 1]), 0.3), (P[:, 2] / 0.27 % 1 - 0.5) * 0.27 * 0.6])) - 0.03
    face = lambda P: sstep(0.0, 0.1, np.hypot(P[:, 0] / 0.68, (P[:, 2] - 1.34) / 0.42) - 1 + 9 * (P[:, 1] > 0)); body(e, blush(over(grad_z('#c41a1c', '#ee3a30', 0, 1.9), '#ffc95a', lambda P: inside(seeds, 0.01)(P) * face(P)), '#ff8a78', 0.6, 1.14, a=0.6), 0.9); e.face(z=1.46, r=0.19, dx=0.33, mz=1.08, brows=0, brow_c='#7a1410')
    leaf = at(lambda P: ellipsoid((0.4, 0, 0), (0.44, 0.2, 0.05))(P + np.column_stack([P[:, 0] * 0, P[:, 0] * 0, 0.45 * P[:, 0] ** 2 - 0.14 * P[:, 0]])), (0, 0, 2.38)); e.solid('leaves', ring_of(leaf, (0, 0, 0), 7), over('#5fa83a', '#3f7f26', line(lambda P: np.sin(az(P) * 3.5 + 0.0), 0.08, 0.05)), 1000, 0.03, gloss=0.4, sway=lambda P: (np.hypot(P[:, 0], P[:, 1]) - 0.5) * 0.7); e.solid('stem', tube([(0, 0, 2.36, 0.09), (0.02, 0, 2.6, 0.065), (0.12, 0, 2.8, 0.075)]), '#8a5a34', 160)
@egg_def('egg-unicorn')
def unicorn(e):
    body(e, shell('#ffffff', 0.05, c='#f8a4b8', z=1.14), 0.7); e.face(z=1.42, r=0.17, dx=0.36, mz=1.02, ms=0.9); lashes(e, 1.44, 0.36, 0.19); tw = lambda P: 0.02 * np.sin(np.arctan2(P[:, 1], P[:, 0]) * 2 + P[:, 2] * 26); e.solid('horn', at(lambda P: cone((0, 0, 0), 0.15, 0.015, 0.78)(P) - tw(P) * 0.7, (0, -0.22, 2.24), (12, 0, 0)), over('#ffd36a', '#e09a2a', lambda P: sstep(0.3, 0.9, np.sin(np.arctan2(P[:, 1] + 0.3, P[:, 0]) * 2 + P[:, 2] * 26))), 520, 0.024, **GOLD)
    e.solid('ears', mirror(at(lambda P: ellipsoid((0, 0, 0.18), (0.13, 0.08, 0.28))(P), (0.52, 0.02, 2.02), (0, 18, 0))), '#ffffff', 260, 0.03, sway=lambda P: P[:, 2] - 2.1); e.solid('earin', mirror(at(lambda P: ellipsoid((0, -0.05, 0.17), (0.075, 0.05, 0.18))(P), (0.52, 0.02, 2.02), (0, 18, 0))), '#f8b8cc', 140, 0.024, sway=lambda P: P[:, 2] - 2.1)
    L = [('#f7b4d4', [(0.05, -0.3, 2.36, 0.12), (-0.4, -0.6, 2.18, 0.18), (-0.78, -0.55, 1.86, 0.12), (-0.98, -0.45, 1.8, 0.03)]), ('#c4a6ee', [(0.1, -0.25, 2.4, 0.12), (-0.12, -0.68, 2.12, 0.16), (-0.45, -0.8, 1.86, 0.05)]), ('#9fdcf0', [(0.1, -0.2, 2.4, 0.12), (0.3, -0.62, 2.12, 0.15), (0.12, -0.84, 1.88, 0.04)]), ('#f7b4d4', [(0.2, 0.2, 2.35, 0.16), (0.85, 0.2, 1.9, 0.18), (1.1, 0.05, 1.4, 0.16), (1.02, -0.1, 0.9, 0.06)]), ('#c4a6ee', [(0.1, 0.35, 2.35, 0.17), (0.85, 0.4, 1.75, 0.2), (1.18, 0.25, 1.1, 0.18), (1.3, 0.1, 0.62, 0.05)]), ('#9fdcf0', [(0.0, 0.45, 2.3, 0.17), (0.7, 0.65, 1.6, 0.2), (1.0, 0.5, 0.9, 0.18), (1.15, 0.35, 0.4, 0.05)])]
    for i, (c, p) in enumerate(L): e.solid('mane%d' % i, tube(p, 0.03), over(c, C(c) * 0.5 + 0.5, lambda P: 0.7 * sstep(0.3, 1, np.sin(P[:, 0] * 11 + P[:, 2] * 9))), 260, 0.035, gloss=0.5, sway=lambda P: (np.abs(P[:, 0]) - 0.5) * 0.8)
@egg_def('egg-vampire')
def vampire(e):
    wid = lambda P: P[:, 2] - 1.86 - 0.16 * np.abs(P[:, 0]) + 0.3 * np.clip(0.26 - np.abs(P[:, 0]), 0, 1) - 0.0; body(e, shell('#d9c8ec', 0.12, c='#e88aa4', z=1.16)); e.face(z=1.5, r=0.19, dx=0.33, brows=24, mz=1.06); teeth(e, 1.03, 0.09, 2, 0.05)
    e.solid('hair', wrap(lambda P: P[:, 2] * 0 - wid(P) - (1.86 + 0.16 * np.abs(P[:, 0]) - 1.5) * sstep(-0.35, 0.45, P[:, 1]), -0.02, 0.07, 0.03), over('#221c26', '#4a4254', lambda P: 0.7 * sstep(0.7, 1, np.sin(az(P) * 9))), 900, 0.032, gloss=0.8)
    col = lambda t0, t1: lambda P: smax(np.abs(np.hypot(P[:, 0], P[:, 1]) - 0.98 - 0.55 * np.clip(P[:, 2] - 0.86, 0, 1)) - 0.035 + t0, np.maximum(np.maximum(0.8 - P[:, 2], P[:, 2] - 1.12 - 0.42 * sstep(0.35, 1.0, np.abs(np.sin(az(P))))), -(np.maximum(np.abs(P[:, 0]) - 0.62, P[:, 1]))), 0.03); e.solid('collar', col(0, 0), over('#c42430', '#241e28', lambda P: sstep(0.99, 1.0, np.hypot(P[:, 0], P[:, 1]) - 0.55 * np.clip(P[:, 2] - 0.86, 0, 1))), 900, 0.03, gloss=0.35)
    cape(e, over('#241e28', '#b81f2a', lambda P: (egg(P) < 0.05 + 0.3 * sstep(1, 0.1, P[:, 2])) * (P[:, 1] < 0.0) * 1.0), z=0.95, open_=0.68, flare=0.4, bottom=0.05); bow(e, 0.8, '#241e28', 0.7)
@egg_def('egg-viking')
def viking(e):
    st = dict(gloss=0.7, metal=0.7); body(e, shell('#f8d9b4')); e.face(z=1.52, dx=0.28, r=0.12, kind='dot', brows=0, brow_c='#c8601e', mouth=False); dome = wrap(above(1.76), -0.02, 0.12); e.solid('helm', dome, '#8b939a', 700, **st); e.solid('ridge', U(lambda P: smax(np.abs(P[:, 0]) - 0.09, smax(egg(P) - 0.17, 1.74 - P[:, 2], 0.03), 0.03), wrap(lambda P: np.abs(P[:, 2] - 1.78) - 0.1, 0, 0.17, 0.04)), '#6c747c', 900, 0.032, **st)
    e.solid('rivets', ring_of(ball((1.02, 0, 1.78), 0.045), (0, 0, 0), 14), '#d4dbe0', 560, 0.02, **st); e.solid('horns', mirror(tube([(0.78, 0, 1.98, 0.17), (1.08, 0, 2.12, 0.15), (1.2, 0, 2.42, 0.1), (1.08, 0, 2.72, 0.02)])), over('#f2e4c4', '#a88a5a', lambda P: sstep(0.95, 0.75, np.abs(P[:, 0]))), 460, gloss=0.5)
    y = lambda x, z: front(x, z)[1]; fluff(e, 'beard', [(x, y(x, z) - 0.06, z) for x, z in [(-0.62, 1.32), (-0.5, 1.08), (-0.24, 0.98), (0, 0.94), (0.24, 0.98), (0.5, 1.08), (0.62, 1.32), (-0.2, 0.78), (0.2, 0.78), (0, 0.72)]], 0.18, '#d0641e', 0.07, 0.02, 1000); e.solid('tache', mirror(tube([(0.02, y(0, 1.26) - 0.16, 1.28, 0.09), (0.22, y(0.2, 1.24) - 0.15, 1.23, 0.09), (0.44, y(0.44, 1.3) - 0.08, 1.3, 0.03)], 0.03)), '#e07a2a', 240, 0.03, gloss=0.2); e.decal('mth', disc2(0.1, 0.06, 14, 2), 0, 1.12, '#7a2418', 0.19, 0.01)
    e.solid('nose', ellipsoid((0, y(0, 1.4) - 0.07, 1.4), (0.1, 0.1, 0.08)), '#f0b48e', 100, 0.026); br = lambda x, z0: SU(0.02, *[ball((x + 0.03 * (-1) ** i, y(x, max(0.3, z0 - i * 0.1)) - 0.12, z0 - i * 0.1), 0.085 - 0.008 * i) for i in range(5)]); e.solid('braids', U(br(-0.4, 0.86), br(0.4, 0.86), br(0, 0.62)), '#d0641e', 520, 0.03, gloss=0.2, sway=lambda P: 0.8 - P[:, 2]); arms(e, '#f8d9b4')
@egg_def('egg-wizard')
def wizard(e):
    body(e, shell()); e.face(z=1.42, dx=0.27, r=0.11, kind='dot', brows=-4, brow_c='#ffffff', mouth=False); y = lambda x, z: front(x, z)[1]; fluff(e, 'beard', [(x, y(x, z) - 0.05, z) for x, z in [(-0.36, 1.12), (-0.18, 1.0), (0, 0.96), (0.18, 1.0), (0.36, 1.12), (-0.12, 0.76), (0.12, 0.76), (0, 0.56)]], 0.17, '#ffffff', 0.07, 0.02, 800); e.solid('tache', mirror(tube([(0.02, y(0, 1.2) - 0.15, 1.22, 0.075), (0.18, y(0.18, 1.2) - 0.13, 1.17, 0.075), (0.36, y(0.36, 1.2) - 0.06, 1.23, 0.02)], 0.03)), '#ffffff', 200, 0.028); e.decal('mth', disc2(0.07, 0.05, 12, 2), 0, 1.07, '#b8483c', 0.18, 0.01)
    hat = lambda P: tube([(0, 0, 1.86, 0.86), (0, 0, 2.3, 0.5), (0.08, 0, 2.72, 0.26), (0.34, 0, 2.98, 0.14), (0.66, 0, 2.86, 0.04)], 0.06)(P); blue = grad_z('#26348a', '#5468d0', 1.7, 2.9); e.solid('hat', hat, blue, 800, gloss=0.2, sway=lambda P: (P[:, 2] - 2.4) * 0.9); e.solid('brim', lambda P: smax(np.hypot(P[:, 0], P[:, 1]) - 1.24, np.maximum(np.abs(P[:, 2] - 1.78 - 0.09 * np.sin(az(P) * 2 + 0.5) * np.clip(np.hypot(P[:, 0], P[:, 1]) - 0.75, 0, 1) * 2) - 0.035, 0.6 - np.hypot(P[:, 0], P[:, 1])), 0.03), '#3a4cb0', 760, gloss=0.2)
    st = lambda s: rings2(star(5, s, s * 0.45), 2); hb = lambda P: hat(P)
    for x, z, s in [(-0.3, 2.12, 0.12), (0.18, 2.36, 0.1), (-0.02, 2.66, 0.07), (0.42, 2.06, 0.07)]: e.decal('st%d' % int(z * 100), st(s), x, z, '#ffd04a', 0.012, 0.015, hb, gloss=0.7, sway=lambda P: (P[:, 2] - 2.4) * 0.9)
    a = np.linspace(0.9, 5.4, 12); moon = [(0.13 * np.cos(t), 0.13 * np.sin(t)) for t in a] + [(0.05 + 0.085 * np.cos(t), 0.085 * np.sin(t)) for t in a[::-1]]; e.decal('moon', rings2(moon, 1), 0.06, 2.08, '#ffd04a', 0.014, 0.01, hb, gloss=0.7)
    arms(e); e.solid('staff', tube([(-1.32, -0.22, 0.05, 0.05), (-1.26, -0.24, 0.8, 0.055), (-1.32, -0.22, 1.4, 0.06), (-1.2, -0.22, 1.66, 0.07)]), '#8a5a32', 260)
@egg_def('egg-yolk')
def yolk(e):
    rim = lambda P: P[:, 2] - 1.98 - zig(9, 0.1)(P); f = lambda P: smax(smax(egg(P), rim(P), 0.02), -(egg(P) + 0.1 + 9 * (P[:, 2] < 1.6)), 0.01); body(e, over(over(shell(z=1.12), '#c8a880', lambda P: (egg(P) < -0.03) * 1.0), '#8a6a48', line(lambda P: np.where((P[:, 2] > 1.75) & (P[:, 1] < 0), P[:, 0] - 0.05 * np.sin(P[:, 2] * 30), 9), 0.008)), 0.5, f, 2000)
    e.solid('white', ellipsoid((0, 0, 1.72), (0.72, 0.72, 0.16)), '#fffdf2', 260, gloss=1); e.solid('yolk', ellipsoid((0, -0.02, 1.86), (0.46, 0.44, 0.26)), grad_z('#f59a0c', '#ffc62e', 1.7, 2.1), 360, gloss=1); e.solid('drip', tube([(0.62, -0.42, 2.0, 0.08), (0.68, -0.56, 1.82, 0.07), (0.7, -0.62, 1.68, 0.085)], 0.03), '#fff6d8', 200, 0.03, gloss=1); e.face(z=1.36, r=0.2, dx=0.34, mz=0.98, brows=0, brow_c='#a8805a')
# ── Egg Surprise (owner 27 Dec 2026): our own chocolate egg in our own foil, and Tock, the wind-up toy in it ──
CHOC, CHOC_D, FOIL, FOIL_D, STAR = '#7a4526', '#54301c', '#7b3a82', '#4f2458', '#f2c04a'
def star_mask(R=0.105, rows=((0.2, 5, 0.0), (0.46, 8, 0.4), (0.74, 9, 0.0), (1.02, 9, 0.5), (2.08, 6, 0.2), (2.3, 4, 0.6), (2.86, 5, 0.0))):
    """Five-pointed stars in rows round the egg: (height, how many, phase)."""
    def m(P):
        o = np.zeros(len(P)); a = az(P); rho = np.maximum(np.hypot(P[:, 0], P[:, 1]), 0.12)
        for z, n, ph in rows:
            step = 2 * np.pi / n; u = ((a / step + ph + 0.5) % 1 - 0.5) * step * rho; v = P[:, 2] - z; d = np.hypot(u, v); t = np.arctan2(u, v)
            k = np.abs(((t / (2 * np.pi / 5)) + 0.5) % 1 - 0.5) * 2; q = np.pi / 5; r = R * 0.44; edge = R * r * np.sin(q) / (R * np.sin(k * q) + r * np.sin((1 - k) * q)); o = np.maximum(o, 1 - sstep(-0.01, 0.01, d - edge))
        return o
    return m
def foil_paint():
    crease = lambda P: 0.55 * sstep(0.35, 1, np.abs(np.sin(az(P) * 7 + 2.4 * np.sin(P[:, 2] * 5)) * np.cos(P[:, 2] * 9 + az(P) * 3)))
    return over(over(grad_z(FOIL_D, FOIL, 0, 0.9), '#a765ae', crease), STAR, star_mask())
def foil_cup(e, z=0.83):
    rim = zig(7, 0.09, 0.2); r2 = wavy(3, 0.07, 0.7); top = lambda P: rim(P) + r2(P)
    e.skin('foil', lumps(wrap(below(z, top), -0.02, 0.085, 0.02), 0.012, 9), foil_paint(), 1050, gloss=0.85, metal=0.45)
    e.solid('lining', wrap(lambda P: np.abs(P[:, 2] - z - top(P)) - 0.045, 0.02, 0.15, 0.03), over('#dfe3ea', '#a9b0bd', lambda P: sstep(0.3, 0.9, np.sin(az(P) * 23))), 380, 0.03, gloss=0.9, metal=0.6)
@egg_def('egg-surprise')
def surprise(e):
    body(e, blush(grad_z(CHOC_D, CHOC, 0.4, 1.7), '#c06a4a', 0.56, 1.24), 0.85); e.face(z=1.56, dx=0.31, r=0.17, mz=1.17, ink='#23120a'); foil_cup(e)
    e.skin('cap', lumps(wrap(above(2.02, zig(8, 0.08)), -0.02, 0.085, 0.02), 0.012, 9), foil_paint(), 800, gloss=0.85, metal=0.45)
    fan = lambda P: smax(np.abs(np.hypot(P[:, 0], P[:, 1]) - (0.1 + 0.62 * np.clip(P[:, 2] - 2.56, 0, 1)) * (1 + 0.16 * np.cos(az(P) * 7))) - 0.035, np.maximum(2.52 - P[:, 2], P[:, 2] - 2.95 - 0.06 * np.cos(az(P) * 5)), 0.02)
    e.solid('tuft', SU(0.04, fan, cone((0, 0, 2.34), 0.3, 0.1, 0.24)), foil_paint(), 460, 0.028, gloss=0.85, metal=0.45, sway=lambda P: (P[:, 2] - 2.45) * 0.8)
    e.solid('string', U(torus((0, 0, 2.56), 0.125, 0.034), mirror(tube([(0.02, -0.14, 2.56, 0.026), (0.2, -0.2, 2.68, 0.026), (0.27, -0.2, 2.56, 0.026), (0.04, -0.15, 2.54, 0.026)]))), STAR, 240, 0.02, **GOLD)
@egg_def('egg-surprise-open')
def surprise_open(e):
    """The lower half it leaves behind: foil outside, chocolate inside, a ragged edge."""
    rim = zig(9, 0.1, 0.3); half = lambda P: smax(smax(egg(P), P[:, 2] - 1.02 - rim(P), 0.02), -(egg(P) + 0.11), 0.01)
    e.skin('body', half, over(CHOC, CHOC_D, lambda P: (egg(P) < -0.04) * 0.8), 1100, 0.05, gloss=0.8); foil_cup(e, 0.86)
@egg_def('egg-tock')
def tock(e):
    tin, dark, cream, mint = '#e8694a', '#b9452c', '#fbeed6', '#9fd8c0'; st = dict(gloss=0.8, metal=0.25)
    head = ellipsoid((0, 0, 1.86), (0.66, 0.56, 0.52)); pear = SU(0.22, ellipsoid((0, 0, 0.62), (0.62, 0.54, 0.46)), ellipsoid((0, 0, 0.98), (0.4, 0.36, 0.3)))
    e.solid('body', pear, tin, 900, 0.035, **st); e.decal('plate', disc2(0.35, 0.31, 28, 6), 0, 0.62, cream, 0.03, 0.01, body=pear, gloss=0.7)
    for i, (x, z) in enumerate([(-0.24, 0.62), (0.24, 0.62), (0, 0.42)]): e.solid('rivet%d' % i, ball((x, front(x, z, pear)[1] - 0.03, z), 0.045), '#c9ced6', 60, 0.018, gloss=0.9, metal=0.9)
    t = np.linspace(0, 1, 60); e.solid('spring', tube([(0.2 * np.cos(a * 22), 0.2 * np.sin(a * 22), 1.18 + a * 0.24, 0.036) for a in t]), '#cfd4dc', 520, 0.024, gloss=0.9, metal=0.9)
    e.skin('head', head, blush(cream, '#f0998a', 0.44, 1.74, 0.1), 900, 0.045, gloss=0.75); e.solid('helm', lambda P: smax(head(P) - 0.05, 2.0 - P[:, 2] + 0.5 * np.clip(-P[:, 1], 0, 1), 0.04), tin, 520, 0.035, **st)
    e.face(z=1.88, dx=0.23, r=0.15, mz=1.6, ms=0.8, body=head)
    e.solid('ears', mirror(at(ellipsoid((0, 0, 0), (0.25, 0.07, 0.25)), (0.62, 0.05, 2.28), (0, 0, 14))), mint, 360, 0.03, **st); e.solid('earcaps', mirror(ball((0.62, -0.04, 2.28), 0.07)), STAR, 120, 0.024, **GOLD)
    e.solid('arms', mirror(tube([(0.5, 0, 0.92, 0.09), (0.78, -0.06, 1.12, 0.08), (0.92, -0.08, 1.42, 0.08)], 0.04)), dark, 300, 0.03, **st); e.solid('hands', mirror(ball((0.94, -0.08, 1.52), 0.13)), tin, 200, 0.03, **st)
    e.solid('feet', mirror(ellipsoid((0.27, -0.12, 0.11), (0.21, 0.3, 0.12))), tin, 260, 0.03, **st)
    ring_ = lambda x: at(torus((0, 0, 0), 0.19, 0.055), (x, 0.92, 0.98), (90, 0, 0)); e.solid('key', U(ring_(-0.2), ring_(0.2), tube([(0, 0.35, 0.86, 0.06), (0, 0.92, 0.98, 0.06)])), STAR, 520, 0.026, **GOLD)
# ── rivals who sit at the head of the table (src/game/snap/rivals.ts) ────────────
@egg_def('egg-granny')
def granny(e):
    """Knits while she aims: a white bun, round glasses, a shawl, two needles and a sock on the way."""
    body(e, blush(shell('#6a5f6e', 0.24, False), '#cf7f74', 0.58, 1.2)); e.face(z=1.5, dx=0.31, r=0.15, brows=0, brow_c='#e9e4dc', mz=1.12, halo='#9a90a0', bh=2.1)
    hair = lambda c: over(c, '#c9c2b8', lambda P: sstep(0.35, 0.9, np.sin(az(P) * 15)) * 0.7)
    e.skin('hair', lumps(wrap(lambda P: (2.02 - 1.0 * np.clip(1 - np.clip(-P[:, 1], 0, 1) * 1.25, 0, 1) + 0.03 * np.sin(az(P) * 11) - P[:, 2]) * 0.7, -0.02, 0.09, 0.07), 0.022, 8), hair('#f0ebe2'), 1000, gloss=0.25)
    e.solid('bun', lumps(SU(0.05, ball((0, 0.22, 2.56), 0.27), at(torus((0, 0, 0), 0.2, 0.07), (0, 0.18, 2.42), (18, 0, 0))), 0.02, 13), hair('#f0ebe2'), 420, 0.035, gloss=0.25, sway=lambda P: (P[:, 2] - 2.4) * 0.6)
    y = front(0.31, 1.5)[1] - 0.09; rim = mirror(at(torus((0, 0, 0), 0.235, 0.028), (0.31, y, 1.5), (90, 0, 16))); e.solid('glasses', U(rim, tube([(-0.09, y - 0.05, 1.53, 0.024), (0.09, y - 0.05, 1.53, 0.024)]), mirror(tube([(0.54, y + 0.08, 1.52, 0.024), (0.9, -0.1, 1.56, 0.024)]))), '#e8b13a', 640, 0.022, **GOLD)
    e.skin('shawl', wrap(lambda P: np.maximum(P[:, 2] - 1.02 + 0.2 * np.clip(-P[:, 1], 0, 1), 0.4 + 0.05 * np.cos(az(P) * 14) - P[:, 2]), 0.0, 0.13, 0.05), over('#8a3f52', '#d9a0a0', lambda P: (np.sin(az(P) * 13) * np.sin(P[:, 2] * 15) > 0.45) * 0.8), 1100, gloss=0.1)
    e.solid('brooch', ball((0, front(0, 0.84)[1] - 0.13, 0.84), 0.09), '#e8b13a', 120, 0.024, **GOLD); arms(e, '#6a5f6e', '#7a6f7e', 0.0)
    e.solid('needles', U(tube([(-0.95, -0.5, 0.5, 0.03), (0.35, -1.2, 1.0, 0.03)]), tube([(0.95, -0.5, 0.5, 0.03), (-0.35, -1.24, 1.0, 0.03)]), ball((0.37, -1.21, 1.01), 0.06), ball((-0.37, -1.25, 1.01), 0.06)), '#d9b26a', 300, 0.024, gloss=0.6)
    e.solid('sock', lumps(SU(0.06, ellipsoid((0, -1.12, 0.52), (0.3, 0.1, 0.34)), ellipsoid((0.16, -1.12, 0.24), (0.3, 0.11, 0.14))), 0.014, 18), over('#3f8f86', '#f4c430', lambda P: (np.sin(P[:, 2] * 26) > 0.35) * 1.0), 420, 0.032, gloss=0.1)
@egg_def('egg-gym')
def gym(e):
    """Flexes, then misses: a head band, two mighty arms, a whistle."""
    body(e, blush(shell('#5d5a56', 0.26, False), '#c96a58', 0.6, 1.14)); e.face(z=1.44, dx=0.33, r=0.19, brows=0.2, brow_c='#1d1d22', halo='#8f8a84')
    e.solid('band', wrap(lambda P: np.abs(P[:, 2] - 1.95) - 0.13, -0.02, 0.09, 0.03), over('#d8392e', '#fbf0d8', lambda P: (np.abs(P[:, 2] - 1.95) < 0.045) * 1.0), 620, 0.035, gloss=0.15)
    e.solid('tails', U(tube([(0.62, 0.5, 1.95, 0.06), (0.95, 0.62, 1.78, 0.07), (1.12, 0.66, 1.5, 0.05)]), tube([(0.62, 0.5, 1.93, 0.05), (0.86, 0.7, 1.62, 0.07), (0.92, 0.76, 1.34, 0.05)])), '#d8392e', 260, 0.03, gloss=0.15, sway=lambda P: 2.0 - P[:, 2])
    skin = '#6b6762'; arm = mirror(SU(0.1, tube([(0.9, 0, 1.02, 0.2), (1.3, -0.05, 0.98, 0.2)], 0.05), ellipsoid((1.42, -0.06, 1.12), (0.25, 0.23, 0.27)), tube([(1.52, -0.08, 1.04, 0.17), (1.6, -0.1, 1.52, 0.14)], 0.05)))
    e.solid('arms', arm, shell(skin, 0.12, False), 760, 0.045); e.solid('fists', mirror(lumps(ball((1.58, -0.12, 1.72), 0.21), 0.02, 9)), '#77736d', 320, 0.035)
    e.solid('wrist', mirror(at(torus((0, 0, 0), 0.155, 0.055), (1.6, -0.1, 1.46), (0, 0, 0))), '#fbf0d8', 260, 0.028, gloss=0.1)
    e.skin('vest', wrap(lambda P: np.maximum(P[:, 2] - 0.72 + 0.1 * np.clip(-P[:, 1], 0, 1), -9), -0.01, 0.08, 0.03), over('#2f7f8f', '#f4c430', line(lambda P: P[:, 2] - 0.52, 0.045)), 900, gloss=0.2)
@egg_def('egg-baby')
def baby(e):
    """Cries until you shoot: a frilly bonnet, a bib, a dummy on a ribbon."""
    body(e, blush(shell('#626a78', 0.22, False), '#e08a84', 0.56, 1.16, 0.16)); e.face(z=1.42, dx=0.32, r=0.22, brows=0, brow_c='#2a2d36', bh=1.2, mz=1.06, halo='#98a0b0')
    o = oval(0, 1.36, 0.8, 0.62); f = lambda P: smax(smax(egg(P) - 0.1, -np.maximum(o(P), -(egg(P) + 0.05)), 0.06), 0.92 + 0.35 * np.clip(-P[:, 1], 0, 1) - P[:, 2], 0.05)
    e.skin('bonnet', f, spots('#f2e8d4', '#8fc4d8', [(a, z, 0.09, 1) for z, a0 in ((1.3, 0.3), (1.75, 0.0), (2.15, 0.3)) for a in np.arange(0, 6.2, 0.75) + a0], 0.02), 1500, gloss=0.15)
    e.solid('frill', lumps(cord(o, 0.1, 0.1), 0.0, 1), over('#ffffff', '#cfdce6', lambda P: sstep(0.0, 0.8, np.sin(np.arctan2(P[:, 2] - 1.36, P[:, 0]) * 22))), 900, 0.035, gloss=0.1)
    e.solid('curl', tube([(0.0, -0.62, 2.06, 0.05), (0.1, -0.78, 1.98, 0.05), (0.14, -0.82, 1.84, 0.045), (0.03, -0.86, 1.78, 0.035)], 0.02), '#d99a3a', 160, 0.022, gloss=0.4)
    y = front(0, 0.6)[1]; e.skin('bib', wrap(lambda P: np.maximum(np.hypot(P[:, 0] / 0.56, (P[:, 2] - 0.55) / 0.32) - 1, P[:, 1]) * 0.4, 0.0, 0.09, 0.03), over('#fff6e4', '#f0b43a', lambda P: (np.hypot(P[:, 0], P[:, 2] - 0.55) < 0.15) * 1.0), 520, gloss=0.15)
    e.solid('ribbon', tube([(0.42, y + 0.02, 0.86, 0.028), (0.66, y + 0.02, 0.62, 0.028), (0.72, y - 0.02, 0.4, 0.028)]), '#5aa9c8', 160, 0.02); e.solid('dummy', U(ellipsoid((0.72, y - 0.1, 0.32), (0.17, 0.05, 0.12)), at(torus((0, 0, 0), 0.09, 0.026), (0.72, y - 0.16, 0.26), (90, 0, 0))), '#f0b43a', 280, 0.022, gloss=0.8)
    arms(e, '#626a78', '#737b8a', -0.04)
