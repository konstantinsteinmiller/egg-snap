"""The things lying on the table, world by world (modelled on the painted tables, public/images/snap/table).

One merged model per world. Blender units are board units; the table top is z = 0, the player sits at -Y. The board
covers |x|, |y| < 4.4; the opponent stands at about (-7, 0) on a wide screen and at (0, 6.5) on a tall one: keep both free.
"""
import numpy as np
import egglib as L
from egglib import *

STEEL, STEEL_D, BRASS, GOLD_C = '#aab4bd', '#6d7882', '#d8a23c', '#e8b13a'
METAL = dict(gloss=0.85, metal=0.85)
WORLDS = {}
def world(n):
    def reg(fn): WORLDS[n] = fn; return fn
    return reg

class Set:
    """Collects parts, each sculpted at its own origin and then put on the table."""
    def __init__(self): self.parts = []; self.pos = (0, 0, 0); self.turn = (0, 0, 0); self.s = 1.0
    def at(self, x, y, z=0.0, rz=0.0, rx=0.0, ry=0.0, s=1.0): self.pos, self.turn, self.s = (x, y, z), (rx, ry, rz), s; return self
    def solid(self, f, paint, tris=300, h=0.05, gloss=0.4, metal=0.0, glow=0.0):
        V, F, N = sculpt(f, tris, h); col = np.clip(as_paint(paint)(V), 0, 1); M = rot(*self.turn)
        self.parts.append(dict(V=V * self.s @ M.T + np.array(self.pos, float), F=np.asarray(F), N=N @ M.T, col=col, gloss=gloss, metal=metal, glow=glow))
        return self
    def bake(self, rays=40, reach=1.6):
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        V = np.vstack([p['V'] for p in self.parts]); n = 0; F = []
        for p in self.parts: F.append(p['F'] + n); n += len(p['V'])
        g = np.array([[-20, -20, 0.0], [20, -20, 0], [20, 20, 0], [-20, 20, 0]]); bvh = BVHTree.FromPolygons([Vector(v) for v in np.vstack([V, g])], np.vstack(F + [np.array([[n, n + 1, n + 2], [n, n + 2, n + 3]])]).tolist())
        i = np.arange(rays) + 0.5; ct = np.sqrt(1 - i / rays); st = np.sqrt(1 - ct * ct); ph = np.pi * (1 + 5 ** 0.5) * i; D = np.column_stack([st * np.cos(ph), st * np.sin(ph), ct])
        for p in self.parts:
            N = p['N']; up = np.where(np.abs(N[:, 2:3]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]]); T = np.cross(up, N); T /= ln(T)[:, None]; B = np.cross(N, T); ao = np.empty(len(N))
            for v in range(len(N)):
                M = D[:, :1] * T[v] + D[:, 1:2] * B[v] + D[:, 2:] * N[v]; o = Vector(p['V'][v] + N[v] * 0.03); hit = 0.0
                for d in M:
                    r = bvh.ray_cast(o, Vector(d), reach)
                    if r[3] is not None: hit += 1 - 0.6 * r[3] / reach
                ao[v] = 1 - hit / rays
            p['ao'] = np.clip(0.15 + 0.95 * ao, 0, 1)

# ── shapes ───────────────────────────────────────────────────────────────────
def cyl(r, h, c=(0, 0, 0), e=0.03): return cone(c, r, r, h, e)
def lathe(pts, k=0.02):
    """A turned shape: outline (r, z) from the foot to the top, closed along the axis."""
    g = poly2([(0, pts[0][1])] + list(pts) + [(0, pts[-1][1])] + [(-r, z) for r, z in reversed(pts)])
    return lambda P: g(np.column_stack([np.hypot(P[:, 0], P[:, 1]), P[:, 2]])) - k
def flat_poly(pts, h, r=0.03):
    """A polygon (x, y) lying on the table, h thick."""
    g = poly2(pts)
    def f(P):
        w = np.column_stack([g(P[:, :2]) + r, np.abs(P[:, 2] - h / 2) - h / 2 + r]); return ln(np.maximum(w, 0)) + np.minimum(w.max(-1), 0) - r
    return f
def wood(c, d=0.86, fx=6.0):
    a, b = C(c), C(c) * d; return lambda P: a + (b - a) * sstep(0.35, 0.75, np.sin(P[:, 0] * fx + 1.4 * np.sin(P[:, 1] * 3 + P[:, 2] * 4)))[:, None]
def lying(f, r): return at(f, (0, 0, r), (0, 90, 0))   # a thing drawn upright, laid along +X

def screw(s, x, y, rz, k=1.0, c=BRASS):
    s.at(x, y, 0, rz, s=k)
    thread = lambda P: np.hypot(P[:, 1], P[:, 2] - 0.2) - (0.085 + 0.03 * np.abs(((P[:, 0] * 7 + np.arctan2(P[:, 2] - 0.2, P[:, 1]) / 6.283) % 1) * 2 - 1)) * np.clip((1.0 - P[:, 0]) * 2.2, 0.05, 1)
    s.solid(I(thread, box((0.4, 0, 0.2), (0.6, 0.3, 0.3))), c, 420, 0.03, **METAL).solid(D(lying(cone((0, 0, -0.32), 0.2, 0.11, 0.16, 0.02), 0.2), box((-0.34, 0, 0.2), (0.05, 0.3, 0.03), 0.005)), c, 200, 0.03, **METAL)
def nut(s, x, y, rz=0.0, k=1.0, c=STEEL):
    a = [(0.3 * np.cos(t), 0.3 * np.sin(t)) for t in np.arange(6) * np.pi / 3]; s.at(x, y, 0, rz, s=k).solid(D(flat_poly(a, 0.2, 0.035), cyl(0.15, 0.6, (0, 0, -0.2))), c, 260, 0.035, **METAL)
def curl(s, x, y, rz, k=1.0, turns=1.6):
    """A plane shaving: a band rolled up, standing on its edge."""
    def f(P):
        q = P - np.array([0, 0, 0.24]); r = np.hypot(q[:, 0], q[:, 1]); a = np.arctan2(q[:, 1], q[:, 0]); d = np.full(len(P), 9.0)
        for n in range(3):
            t = a + 2 * np.pi * n; ok = (t > -np.pi * 0.9) & (t < np.pi * 2 * turns); rr = 0.12 + 0.05 * (t + np.pi); d = np.minimum(d, np.where(ok, np.abs(r - rr), 9.0) - 0.014)
        return np.maximum(np.clip(d, -1, 0.3), np.abs(q[:, 2] + 0.05 * np.sin(a * 2)) - 0.22)
    s.at(x, y, 0, rz, s=k).solid(f, wood('#e8c48c', 0.88), 700, 0.03, gloss=0.25)

@world(1)
def nursery(s):
    def block(x, y, z, rz, c, k=0.75): s.at(x, y, z, rz).solid(box((0, 0, k), (k, k, k), 0.09), wood(c, 0.94, 4), 260, 0.07, gloss=0.6)
    # a little tower at the back left, a pair in front
    block(-6.7, 7.3, 0, 12, '#d8402f'); block(-5.0, 7.6, 0, -8, '#3f86c9'); block(-5.9, 7.45, 1.5, 20, '#f4c430')
    s.at(-5.9, 7.45, 3.0, 20).solid(at(slab([(-0.75, 0), (0.75, 0), (0, 1.1)], 0.6, 0.06), (0, 0, 0)), '#5aa845', 220, 0.06, gloss=0.6)
    block(-7.6, -5.6, 0, 24, '#d8402f', 0.7); s.at(-5.9, -6.2).solid(cyl(0.62, 1.3, e=0.08), '#3f86c9', 420, 0.06, gloss=0.6)
    s.at(-7.3, -7.6, 0, 40).solid(at(slab([(-0.9, 0), (0.9, 0), (0, 1.3)], 0.45, 0.06), (0, 0, 0)), '#f4c430', 240, 0.06, gloss=0.6)
    # crayons
    for x, y, rz, c, d in ((6.4, -5.7, -24, '#3f86c9', '#28598c'), (7.4, -6.9, 38, '#d8402f', '#96281c'), (3.4, 7.4, 14, '#5aa845', '#3a7230')):
        s.at(x, y, 0, rz).solid(lying(cyl(0.21, 1.9, (0, 0, -0.95)), 0.21), c, 260, 0.05, gloss=0.35).solid(lying(cone((0, 0, 0.95), 0.17, 0.05, 0.42), 0.21), c, 140, 0.04, gloss=0.45).solid(lying(cyl(0.225, 0.12, (0, 0, -0.75), 0.02), 0.21), d, 120, 0.035).solid(lying(cyl(0.225, 0.12, (0, 0, 0.7), 0.02), 0.21), d, 120, 0.035)
    # the spinning top, leaning on its rim
    s.at(7.1, 6.6, 0.0, 30, rx=24, s=1.25)
    top = lathe([(0.03, 0.05), (0.3, 0.4), (0.78, 0.85), (0.8, 1.02), (0.55, 1.2), (0.16, 1.3)]); bands = ((0, 0.42, '#e8b13a'), (0.42, 0.68, '#d8402f'), (0.68, 0.9, '#fff1d2'), (0.9, 1.06, '#3f86c9'), (1.06, 1.4, '#d8402f'))
    for a, b, c in bands: s.solid(I(top, box((0, 0, (a + b) / 2), (2, 2, (b - a) / 2), 0.0), 0.004), c, 260, 0.045, gloss=0.8)
    s.solid(lathe([(0.1, 1.25), (0.09, 1.75), (0.15, 1.85), (0.1, 1.98)]), '#b9793a', 160, 0.04, gloss=0.6)
    # a striped ball
    s.at(9.0, 2.6, 0, 20, rx=20); R = 1.15; cols = ('#d8402f', '#fff4dc', '#3f86c9', '#fff4dc', '#f4c430', '#fff4dc')
    ang = lambda P: (np.arctan2(P[:, 1], P[:, 0]) / (2 * np.pi)) % 1
    for i, c in enumerate(cols): s.solid(I(ball((0, 0, R), R), lambda P, i=i: (np.abs(((ang(P) * 6 - i - 0.5 + 3) % 6) - 3) - 0.5) * np.hypot(P[:, 0], P[:, 1]) * 1.0, 0.004), c, 260, 0.07, gloss=0.85)

@world(2)
def workshop(s):
    # the wrench: a flat shank, an open jaw, a ring
    hole = lambda c, r: (lambda P: np.hypot(P[:, 0] - c[0], P[:, 1] - c[1]) - r)
    shank = flat_poly([(-1.5, -0.2), (1.5, -0.24), (1.5, 0.24), (-1.5, 0.2)], 0.2, 0.06); jaw = D(cyl(0.62, 0.3, (1.8, 0, 0), 0.06), flat_poly([(1.75, -0.27), (2.6, -0.27), (2.6, 0.27), (1.75, 0.27), (1.6, 0)], 0.9), 0.04); ring = D(cyl(0.52, 0.3, (-1.8, 0, 0), 0.06), hole((-1.8, 0), 0.27), 0.04)
    s.at(-6.4, -5.7, 0, -32).solid(D(SU(0.1, shank, jaw, ring), at(flat_poly([(-1.1, -0.08), (1.1, -0.1), (1.1, 0.1), (-1.1, 0.08)], 0.2, 0.03), (0, 0, 0.15)), 0.02), STEEL, 1500, 0.045, **METAL)
    # the hammer
    s.at(6.2, 7.5, 0, 24).solid(at(lying(lathe([(0.16, -1.9), (0.2, -1.2), (0.15, 0.2), (0.17, 1.7)]), 0.36)), wood('#b9793a', 0.84), 420, 0.05, gloss=0.5)
    s.solid(SU(0.05, box((1.85, 0, 0.36), (0.26, 0.42, 0.3), 0.08), at(cyl(0.34, 0.4, (0, 0, 0), 0.05), (1.85, -0.35, 0.36), (90, 0, 0)), at(cone((0, 0, 0), 0.3, 0.09, 0.9, 0.04), (1.85, 0.35, 0.36), (-90, 0, 0))), STEEL_D, 700, 0.05, **METAL)
    # a desk lamp at the back left: it stands for the light on the table
    s.at(-6.8, 7.8, 0, -20).solid(lathe([(1.0, 0.0), (1.0, 0.12), (0.8, 0.26), (0.2, 0.34), (0.12, 0.5)]), '#2f6f70', 420, 0.06, gloss=0.8, metal=0.3)
    s.solid(tube([(0, 0, 0.4, 0.09), (-0.5, 0, 1.9, 0.09), (0.2, -0.1, 3.4, 0.09)]), BRASS, 300, 0.05, **METAL).solid(ball((-0.42, 0, 1.9), 0.17), STEEL_D, 100, 0.05, **METAL)
    s.at(-6.5, 7.6, 3.5, -20, ry=-38, rx=28).solid(D(lathe([(1.05, -0.9), (0.85, -0.4), (0.42, 0.1), (0.2, 0.35)], 0.03), at(lathe([(0.98, -1.2), (0.78, -0.4), (0.32, 0.0)], 0.0), (0, 0, -0.02)), 0.02), '#2f6f70', 900, 0.06, gloss=0.8, metal=0.3).solid(ball((0, 0, -0.42), 0.36), '#fff0b8', 180, 0.06, glow=1.0)
    # an oil can
    s.at(8.6, 2.2, 0, 150).solid(lathe([(0.95, 0), (0.98, 0.1), (0.98, 0.9), (0.55, 1.3), (0.14, 1.45), (0.14, 1.6)]), '#b5462e', 520, 0.06, gloss=0.75).solid(tube([(0, 0, 1.5, 0.13), (0.55, 0, 2.2, 0.08), (1.3, 0, 2.5, 0.045)]), BRASS, 260, 0.045, **METAL).solid(tube([(-0.9, 0, 0.9, 0.08), (-1.5, 0, 0.95, 0.08), (-1.35, 0, 0.25, 0.08), (-0.95, 0, 0.25, 0.08)]), STEEL_D, 220, 0.05, **METAL).solid(cyl(1.0, 0.1, (0, 0, 0.42), 0.02), BRASS, 200, 0.05, **METAL)
    # a pencil, a gear, screws, nuts, shavings
    s.at(3.6, 7.0, 0, -12).solid(lying(cyl(0.12, 2.4, (0, 0, -1.2), 0.02), 0.12), '#f0b429', 200, 0.04, gloss=0.6).solid(lying(cone((0, 0, 1.2), 0.11, 0.02, 0.36, 0.01), 0.12), '#f1d2a0', 120, 0.03).solid(lying(cyl(0.13, 0.3, (0, 0, -1.45), 0.03), 0.12), '#e8837a', 100, 0.04)
    s.at(7.4, -5.6, 0, 10).solid(D(SU(0.02, cyl(0.72, 0.26, e=0.04), ring_of(box((0.8, 0, 0.13), (0.16, 0.12, 0.12), 0.03), (0, 0, 0), 10)), hole((0, 0), 0.26), 0.03), BRASS, 900, 0.045, **METAL)
    for a in ((-8.2, -3.6, 40, 1), (6.2, -7.2, 160, 1.1), (8.4, 5.2, -60, 1), (-3.4, 7.2, 25, 0.9), (4.6, -7.8, 80, 0.9)): screw(s, *a, c=BRASS if a[3] == 1 else STEEL)
    for a in ((-4.6, -7.6, 10, 1.1), (-8.6, -6.4, 0, 0.9), (8.3, -3.4, 22, 1.2), (5.3, 6.0, 5, 0.9)): nut(s, *a)
    for a in ((7.0, 4.6, 20, 1.5), (-8.6, 4.6, 200, 1.7), (8.9, -7.2, 90, 1.6), (-6.9, -8.2, 300, 1.3)): curl(s, *a)

@world(3)
def winter(s):
    red, redd = '#c94a3a', '#9c3428'; knit = lambda P: C(red) + (C(redd) - C(red)) * sstep(0.1, 0.7, np.abs(np.sin(P[:, 0] * 11)) * (0.6 + 0.4 * np.sin(P[:, 1] * 16 + 6 * np.abs(np.sin(P[:, 0] * 5.5)))))[:, None]
    s.at(-6.9, 7.2, 0, 34, s=1.15).solid(lumps(SU(0.18, ellipsoid((0, 0.5, 0.3), (1.05, 1.5, 0.34)), ellipsoid((1.05, -0.1, 0.26), (0.36, 0.85, 0.27)), box((0, -0.9, 0.28), (0.72, 0.5, 0.24), 0.14)), 0.018, 11), knit, 2200, 0.05, gloss=0.1)
    s.solid(D(lumps(box((0, -1.6, 0.3), (0.86, 0.34, 0.3), 0.16), 0.03, 14), box((0, -2.2, 0.3), (0.6, 0.6, 0.12), 0.08)), '#f4e6d2', 700, 0.05, gloss=0.1)
    # the mug of cocoa
    s.at(7.4, -4.6, 0, 35, s=1.15); s.solid(D(lathe([(0.95, 0), (1.05, 0.1), (1.1, 1.7), (1.06, 1.76)], 0.03), lathe([(0.9, 0.2), (0.96, 2.2)], 0)), '#3d8f8c', 900, 0.06, gloss=0.9).solid(tube([(1.02, 0, 1.4, 0.13), (1.62, 0, 1.35, 0.13), (1.6, 0, 0.55, 0.13), (1.0, 0, 0.4, 0.13)]), '#3d8f8c', 320, 0.06, gloss=0.9)
    s.solid(cyl(0.96, 0.1, (0, 0, 1.38), 0.02), '#5a2f1c', 200, 0.06, gloss=0.85); s.solid(torus((0, 0, 1.76), 1.08, 0.05), '#f4e6d2', 320, 0.05, gloss=0.8)
    for x, y, a in ((0.2, 0.3, 10), (-0.4, 0.1, 40), (0.1, -0.4, 70), (0.55, -0.1, 25)): s.solid(at(box((0, 0, 0), (0.16, 0.16, 0.13), 0.06), (x, y, 1.5), (8, 5, a)), '#fff8ee', 90, 0.05, gloss=0.3)
    # pinecones and twigs of fir
    def cone_(x, y, rz, k):
        s.at(x, y, 0, rz, s=k); fs = [lying(ellipsoid((0, 0, 0), (0.34, 0.34, 0.72)), 0.44)]
        for i in range(34):
            t = i / 34; z = -0.75 + 1.4 * t; r = 0.46 * np.sqrt(max(0.02, 1 - (z / 0.86) ** 2)); a = i * 2.4; fs.append(at(ellipsoid((0, 0, 0), (0.2, 0.17, 0.07)), (z, r * np.cos(a), 0.44 + r * np.sin(a) * 0.95), (np.degrees(-a) + 90, -28, 0)))
        s.solid(U(*fs), lambda P: C('#6b4027') + (C('#c99a6a') - C('#6b4027')) * sstep(0.36, 0.56, np.hypot(P[:, 1], P[:, 2] - 0.44))[:, None], 2000, 0.035, gloss=0.25)
    cone_(-7.0, -5.9, 30, 1.25); cone_(6.4, 7.2, -20, 1.4)
    def twig(x, y, rz, k):
        s.at(x, y, 0, rz, s=k); fs = [tube([(-1.1, 0, 0.1, 0.04), (0, 0.06, 0.14, 0.035), (1.1, 0, 0.1, 0.02)])]
        s.solid(fs[0], '#6b4027', 90, 0.04); fs = []
        for i in range(12):
            t = -1 + 2 * i / 11
            for sd in (-1, 1): fs.append(tube([(t, 0.02, 0.12, 0.028), (t + 0.42, sd * 0.4, 0.17 + 0.05 * (i % 3), 0.012)]))
        s.solid(U(*fs), '#3f7a54', 900, 0.03, gloss=0.35)
    twig(-5.4, -7.4, -20, 1.2); twig(8.4, 1.6, 70, 1.3); twig(4.6, 8.3, 160, 1.3); twig(5.6, -7.4, 200, 1.1); twig(-8.6, 4.2, 110, 1.2)
    # little drifts
    for x, y, a, b, h in ((-8.4, -4.0, 1.1, 0.7, 0.3), (8.9, 4.4, 1.5, 1.0, 0.42), (-3.6, 8.0, 1.3, 0.7, 0.3), (7.9, -7.6, 1.2, 0.8, 0.28)): s.at(x, y).solid(I(lumps(ellipsoid((0, 0, 0), (a, b, h)), 0.05, 3.5, x), lambda P: -P[:, 2] - 0.02, 0.02), '#f6fcff', 380, 0.08, gloss=0.5)

@world(4)
def candy(s):
    # the lollipop: a flat swirl on a stick
    def swirl(P):
        r = np.hypot(P[:, 0], P[:, 1]); a = np.arctan2(P[:, 1], P[:, 0]); m = sstep(-0.12, 0.12, np.sin(a * 2 + r * 6.5)); return C('#fff4ea') + (C('#e8526a') - C('#fff4ea')) * m[:, None]
    def lolly(x, y, rz, k, z=0.02): s.at(x, y, z, rz, s=k).solid(cyl(1.0, 0.34, (0, 0, 0), 0.14), swirl, 3200, 0.05, gloss=0.95).solid(tube([(0.9, 0, 0.14, 0.08), (3.1, 0, 0.1, 0.08)]), '#fff4dc', 140, 0.05, gloss=0.4)
    lolly(7.0, -5.0, -52, 1.15); lolly(-7.4, 7.6, 20, 1.2)
    # wrapped sweets
    def sweet(x, y, rz, c, k=1.0):
        s.at(x, y, 0, rz, s=k).solid(ellipsoid((0, 0, 0.4), (0.5, 0.42, 0.4)), over(c, '#fff4ea', lambda P: sstep(0.3, 0.5, np.sin(P[:, 0] * 14 + P[:, 2] * 5))), 1100, 0.045, gloss=0.95)
        for d in (-1, 1): s.solid(at(I(cone((0, 0, 0), 0.07, 0.42, 0.55, 0.02), lambda P: np.abs(P[:, 1] + 0.05 * np.sin(np.arctan2(P[:, 1], P[:, 0]) * 6)) - 0.12, 0.03), (d * 0.45, 0, 0.4), (0, d * 90, 0)), c, 260, 0.04, gloss=0.8)
    sweet(5.4, -7.2, 24, '#f29a3f'); sweet(8.7, -2.6, -30, '#5cc3b0', 1.1); sweet(-8.4, 4.6, 60, '#e8526a', 1.1); sweet(3.6, 7.3, -16, '#9a63ee')
    # the popcorn bag
    s.at(7.2, 6.9, 0, 18, s=1.15); bag = lambda P: smax(np.maximum(np.abs(P[:, 0]) - (0.72 + 0.12 * P[:, 2]), np.abs(P[:, 1]) - (0.5 + 0.08 * P[:, 2])), np.maximum(-P[:, 2], P[:, 2] - 2.0 - 0.1 * np.abs(((P[:, 0] * 4) % 1) * 2 - 1)), 0.05)
    for i in range(7): s.solid(I(bag, lambda P, i=i: np.abs(P[:, 0] / (0.72 + 0.12 * P[:, 2]) - (i - 3) * 2 / 7) * 0.8 - 1.0 / 7 * 0.8, 0.004), '#fff4ea' if i % 2 else '#e8526a', 200, 0.06, gloss=0.35)
    rng = np.random.default_rng(4); pop = [ball((rng.uniform(-0.75, 0.75), rng.uniform(-0.45, 0.45), 2.12 + rng.uniform(0, 0.4)), rng.uniform(0.17, 0.25)) for _ in range(26)]; s.solid(U(*pop), lambda P: C('#fff0c2') + (C('#f3cf7a') - C('#fff0c2')) * sstep(0.1, 0.8, np.sin(P[:, 0] * 9 + P[:, 1] * 7))[:, None], 1300, 0.05, gloss=0.2)
    for x, y in ((5.6, 5.9), (6.1, 5.5), (8.7, 5.4), (5.3, 6.6)): s.at(x, y).solid(U(ball((0, 0, 0.17), 0.17), ball((0.16, 0.08, 0.15), 0.14), ball((-0.05, 0.17, 0.14), 0.13)), '#fff0c2', 120, 0.045)
    # a cupcake
    s.at(-6.2, -5.9, 0, s=1.1).solid(lambda P: (np.maximum(np.hypot(P[:, 0], P[:, 1]) - (0.6 + 0.2 * P[:, 2]) - 0.035 * np.cos(np.arctan2(P[:, 1], P[:, 0]) * 18), np.abs(P[:, 2] - 0.42) - 0.42)) * 0.8, '#5cc3b0', 900, 0.045, gloss=0.4)
    s.solid(SU(0.04, torus((0, 0, 0.98), 0.5, 0.3), torus((0, 0, 1.32), 0.3, 0.26), ellipsoid((0, 0, 1.62), (0.27, 0.27, 0.34))), '#ffc2d6', 700, 0.055, gloss=0.6).solid(ball((0, 0, 2.05), 0.2), '#d8303f', 140, 0.05, gloss=0.95)
    # sprinkles
    for i in range(34):
        side = -1 if i < 20 else 1; x, y = (rng.uniform(-9.2, -4.8), rng.uniform(-8.4, -3.6)) if side < 0 else (rng.uniform(4.8, 9.2), rng.uniform(3.4, 8.6))
        if (x + 6.2) ** 2 + (y + 5.9) ** 2 < 1.4: continue
        s.at(x, y, 0, rng.uniform(0, 180)).solid(tube([(-0.14, 0, 0.07, 0.065), (0.14, 0, 0.07, 0.065)]), ('#e8526a', '#5cc3b0', '#f4c430', '#9a63ee')[i % 4], 40, 0.04, gloss=0.7)

@world(5)
def lab(s):
    # the big horseshoe
    arc = lambda P: np.where(P[:, 0] < 0, np.abs(np.hypot(P[:, 0], P[:, 1]) - 1.05), np.where(P[:, 0] < 1.5, np.abs(np.abs(P[:, 1]) - 1.05), 9))
    bar = lambda a, b: (lambda P: smax(np.maximum(np.where(P[:, 0] < 0, np.abs(np.hypot(P[:, 0], P[:, 1]) - 1.05), np.abs(np.abs(P[:, 1]) - 1.05)) - 0.4, np.abs(P[:, 2] - 0.36) - 0.34), np.maximum(a - P[:, 0], P[:, 0] - b), 0.05))
    s.at(-6.8, 7.0, 0, 215).solid(bar(-2, 1.1), '#d8402f', 900, 0.06, gloss=0.85).solid(bar(1.12, 1.75), '#eef3f6', 320, 0.05, gloss=0.85, metal=0.4)
    # flask and beaker
    def flask(x, y, c, k=1.0):
        s.at(x, y, 0, s=k).solid(lathe([(0.74, 0.7), (0.72, 0.76), (0.42, 1.35), (0.28, 1.5), (0.28, 2.1), (0.36, 2.16)], 0.03), '#d6ecee', 700, 0.055, gloss=1.0).solid(lathe([(1.09, 0.02), (1.14, 0.14), (0.79, 0.8)], 0.03), c, 500, 0.055, gloss=1.0).solid(lathe([(0.24, 2.0), (0.26, 2.42), (0.22, 2.46)], 0.02), '#b9793a', 160, 0.045)
    flask(7.3, -5.0, '#4fcfa0', 1.1); flask(8.7, 3.0, '#f0a23a', 0.95)
    s.at(6.4, 7.4).solid(lathe([(0.8, 0.9), (0.84, 0.95), (0.84, 1.7), (0.92, 1.8)], 0.03), '#d6ecee', 520, 0.055, gloss=1.0).solid(lathe([(0.91, 0.04), (0.93, 0.1), (0.93, 1.0)], 0.02), '#5aa9e6', 420, 0.055, gloss=1.0)
    # a coil of copper wire
    s.at(-6.6, -6.0, 0, 20)
    for i in range(6): s.solid(torus((0.04 * np.sin(i * 2.1), 0.05 * np.cos(i * 1.7), 0.1 + 0.15 * (i // 2)), 1.25 + 0.2 * (i % 2) - 0.03 * i, 0.095), ('#d07b3f', '#b9632b', '#e0935a')[i % 3], 420, 0.045, **METAL)
    s.solid(tube([(1.2, 0.2, 0.2, 0.08), (2.0, 0.7, 0.12, 0.08), (2.5, 0.1, 0.1, 0.08)]), '#d07b3f', 160, 0.045, **METAL)
    # a battery, a gauge, screws and nuts
    s.at(-8.8, 3.6, 0, 70).solid(lying(cyl(0.42, 1.3, (0, 0, -1.0), 0.05), 0.42), '#2b3440', 280, 0.06, gloss=0.7).solid(lying(cyl(0.425, 0.6, (0, 0, 0.32), 0.05), 0.42), BRASS, 220, 0.06, **METAL).solid(lying(cyl(0.16, 0.16, (0, 0, 0.92), 0.03), 0.42), STEEL, 80, 0.05, **METAL)
    s.at(3.5, 7.6, 0, -8).solid(box((0, 0, 0.45), (1.0, 0.5, 0.45), 0.1), '#3d6d92', 300, 0.07, gloss=0.6).solid(at(cyl(0.34, 0.08, e=0.02), (-0.4, -0.5, 0.48), (90, 0, 0)), '#fff4dc', 160, 0.04, gloss=0.6).solid(tube([(-0.4, -0.6, 0.36, 0.022), (-0.25, -0.6, 0.66, 0.015)]), '#d8402f', 40, 0.025).solid(at(cyl(0.13, 0.12, e=0.03), (0.42, -0.5, 0.5), (90, 0, 0)), '#d8402f', 100, 0.04, gloss=0.9)
    for a in ((8.6, -2.8, 130, 1), (5.4, -7.2, 20, 1.1), (-4.8, -7.8, 70, 1), (8.8, 6.0, 200, 1)): screw(s, *a)
    for a in ((6.6, -7.7, 10, 1), (-8.7, -3.8, 0, 1.1), (4.9, 6.2, 15, 0.9)): nut(s, *a)

@world(6)
def masters(s):
    # books
    def book(x, y, z, rz, c, w=1.15, d=1.55, h=0.42):
        s.at(x, y, z, rz).solid(box((0.05, 0, h / 2), (w - 0.06, d - 0.09, h / 2 - 0.05), 0.02), '#f1e2c0', 160, 0.07, gloss=0.1)
        for q in (0.045, h - 0.045): s.solid(box((0, 0, q), (w, d, 0.045), 0.03), c, 200, 0.07, gloss=0.5)
        s.solid(box((-w, 0, h / 2), (0.07, d, h / 2), 0.05), c, 160, 0.06, gloss=0.5)
        for q in (-0.9, 0.9): s.solid(box((-w - 0.02, q, h / 2), (0.075, 0.07, h / 2 + 0.012), 0.03), GOLD_C, 90, 0.045, **METAL)
        s.solid(D(box((0.05, 0, h + 0.005), (w * 0.72, d * 0.76, 0.02), 0.01), box((0.05, 0, h), (w * 0.64, d * 0.69, 0.1), 0.01)), GOLD_C, 260, 0.04, **METAL)
    book(-6.6, 7.4, 0, 14, '#8c2436'); book(-6.5, 7.35, 0.44, -6, '#2c5a78', 1.05, 1.4); book(-6.7, 7.5, 0.88, 22, '#7a5a24', 0.95, 1.25, 0.36)
    # the candle
    s.at(7.0, 6.8, 0, 30).solid(lathe([(0.5, 0), (1.1, 0.1), (1.35, 0.32), (1.3, 0.36), (0.9, 0.18), (0.42, 0.2), (0.42, 0.62), (0.34, 0.66)], 0.03), GOLD_C, 800, 0.055, **METAL).solid(D(at(torus((0, 0, 0), 0.34, 0.08), (1.6, 0, 0.42), (90, 0, 0)), box((9, 0, 0), (0.1, 0.1, 0.1))), GOLD_C, 260, 0.045, **METAL)
    s.solid(lumps(SU(0.06, lathe([(0.34, 0.4), (0.32, 1.7), (0.22, 1.78)], 0.02), tube([(0.32, 0.05, 1.7, 0.07), (0.36, 0.05, 1.1, 0.09)]), tube([(-0.2, -0.27, 1.72, 0.06), (-0.22, -0.3, 1.35, 0.08)])), 0.01, 6), '#fff1d6', 420, 0.05, gloss=0.5).solid(tube([(0, 0, 1.7, 0.03), (0.02, 0, 1.95, 0.025)]), '#2b1a10', 40, 0.03).solid(tube([(0.02, 0, 1.93, 0.1), (0.0, 0, 2.12, 0.14), (0.04, 0, 2.5, 0.02)], 0.05), grad_z('#fff6d0', '#ff9a2a', 1.95, 2.5), 160, 0.035, glow=1.0)
    # the trophy
    s.at(-6.8, -5.6, 0, 20, s=1.1).solid(lathe([(0.62, 0), (0.62, 0.3), (0.5, 0.36)], 0.03), '#4a2a1a', 200, 0.05, gloss=0.7).solid(D(lathe([(0.4, 0.38), (0.12, 0.62), (0.12, 0.95), (0.3, 1.1), (0.72, 1.5), (0.8, 2.2), (0.86, 2.26)], 0.02), lathe([(0.4, 1.4), (0.68, 1.7), (0.76, 2.6)], 0)), GOLD_C, 900, 0.05, **METAL)
    for d in (-1, 1): s.solid(tube([(d * 0.74, 0, 2.05, 0.06), (d * 1.2, 0, 2.0, 0.06), (d * 1.1, 0, 1.5, 0.06), (d * 0.6, 0, 1.35, 0.06)]), GOLD_C, 220, 0.045, **METAL)
    # chess pieces, standing and fallen
    foot = [(0.42, 0), (0.44, 0.1), (0.36, 0.18), (0.24, 0.3)]
    pawn = SU(0.03, lathe(foot + [(0.15, 0.7), (0.26, 0.78), (0.14, 0.84)]), ball((0, 0, 1.02), 0.24)); bishop = SU(0.03, D(SU(0.04, lathe(foot + [(0.14, 1.0), (0.27, 1.1), (0.15, 1.17)]), ellipsoid((0, 0, 1.42), (0.23, 0.23, 0.34))), at(box((0.2, 0, 0), (0.25, 0.4, 0.025), 0.005), (0.05, 0, 1.55), (0, -35, 0)), 0.01), ball((0, 0, 1.8), 0.07))
    rook = D(D(lathe(foot + [(0.2, 0.9), (0.33, 1.0), (0.33, 1.32)]), cyl(0.2, 0.6, (0, 0, 1.14))), ring_of(box((0.3, 0, 1.32), (0.15, 0.06, 0.12), 0.005), (0, 0, 0), 5), 0.01)
    queen = SU(0.03, lathe(foot + [(0.15, 1.25), (0.29, 1.36), (0.16, 1.44), (0.33, 1.85)]), ring_of(ball((0.3, 0, 1.9), 0.07), (0, 0, 0), 7), ball((0, 0, 1.98), 0.11))
    dark, pale = '#6a3a20', '#e8c999'; k = 1.15
    for f, x, y, rz, c, n in ((pawn, 6.4, -5.6, 0, dark, 420), (bishop, 7.7, -5.0, 30, dark, 620), (rook, 7.1, -6.9, 0, pale, 620), (pawn, 8.8, 2.4, 0, pale, 420), (queen, 8.7, 4.0, 0, dark, 900), (rook, -8.8, 4.2, 10, dark, 620)): s.at(x, y, 0, rz, s=k).solid(f, wood(c, 0.88), n, 0.045, gloss=0.8)
    s.at(5.2, -7.4, 0, 40, s=k).solid(at(pawn, (-0.6, 0, 0.3), (0, 82, 0)), wood(pale, 0.88), 420, 0.045, gloss=0.8); s.at(3.7, 7.3, 0, -25, s=k).solid(at(bishop, (-0.8, 0, 0.32), (0, 82, 0)), wood(pale, 0.88), 620, 0.045, gloss=0.8)
