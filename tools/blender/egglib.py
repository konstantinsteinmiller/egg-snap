"""Sculpting kit for the 3D eggs. Runs inside Blender (`blender -b --python tools/blender/build_eggs.py`).

Every part is a signed-distance field, meshed with OpenVDB, thinned with Blender's Decimate, pulled back onto the exact
surface and given the field's own normals. Costumes are mostly `wrap`: a patch of cloth or shell round the egg, cut by
a 2D field. Units: the egg's widest radius is 1, it stands on z = 0 and looks along -Y.
"""
import os
import numpy as np
import bpy
import openvdb as vdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# ── colour ───────────────────────────────────────────────────────────────────
def C(h):
    if not isinstance(h, str): return np.asarray(h, float)
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def flat(c):
    c = C(c); return lambda P: np.tile(c, (len(P), 1))
def as_paint(c): return c if callable(c) else flat(c)
def over(base, top, mask):
    """`top` painted over `base` where mask(P) (0..1)."""
    base, top = as_paint(base), as_paint(top)
    def f(P):
        m = np.clip(mask(P), 0, 1)[:, None]; return base(P) * (1 - m) + top(P) * m
    return f
def inside(field, soft=0.02): return lambda P: 1 - sstep(-soft, soft, field(P))
def line(field, w, soft=0.015): return lambda P: 1 - sstep(w - soft, w + soft, np.abs(field(P)))
def grad_z(lo, hi, z0=0.0, z1=2.4):
    lo, hi = C(lo), C(hi); return lambda P: lo + (hi - lo) * sstep(z0, z1, P[:, 2])[:, None]

# ── fields ───────────────────────────────────────────────────────────────────
ln = lambda v: np.sqrt((v * v).sum(-1))
ZC, UP, LO = 0.93, 1.47, 1.02
H = ZC + UP
def egg(P):
    """The egg itself: two half ellipsoids that meet at the widest ring, its foot flattened."""
    q = P - np.array([0, 0, ZC]); r = np.ones_like(P); r[:, 2] = np.where(q[:, 2] > 0, UP, LO)
    k0 = ln(q / r); k1 = ln(q / (r * r)) + 1e-9
    d = np.where(k0 < 1e-4, -1.0, k0 * (k0 - 1) / k1)
    return smax(d, -P[:, 2], 0.12)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def U(*f): return lambda P: np.minimum.reduce([g(P) for g in f])
def SU(k, *f):
    def g(P):
        d = f[0](P)
        for h in f[1:]: d = smin(d, h(P), k)
        return d
    return g
def I(a, b, k=0.03): return lambda P: smax(a(P), b(P), k)
def D(a, b, k=0.03): return lambda P: smax(a(P), -b(P), k)
def off(f, r): return lambda P: f(P) - r
def ball(c, r): c = np.array(c, float); return lambda P: ln(P - c) - r
def ellipsoid(c, r):
    c, r = np.array(c, float), np.array(r, float)
    def f(P):
        q = P - c; k0 = ln(q / r); k1 = ln(q / (r * r)) + 1e-9; return np.where(k0 < 1e-4, -r.min(), k0 * (k0 - 1) / k1)
    return f
def box(c, h, r=0.03):
    c, h = np.array(c, float), np.array(h, float) - r
    def f(P):
        q = np.abs(P - c) - h; return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
    return f
def torus(c, R, r, squash=1.0):
    c = np.array(c, float)
    def f(P):
        q = P - c; return np.hypot(np.hypot(q[:, 0], q[:, 1]) - R, q[:, 2] / squash) - r
    return f
def cone(c, r0, r1, h, r=0.03):
    """A round-edged frustum standing on c: radius r0 at its foot, r1 at the top."""
    c = np.array(c, float)
    def f(P):
        q = P - c; rho = np.hypot(q[:, 0], q[:, 1]); t = np.clip(q[:, 2] / h, 0, 1)
        side = (rho - (r0 + (r1 - r0) * t)) * h / np.hypot(h, r0 - r1); cap = np.abs(q[:, 2] - h / 2) - h / 2
        return smax(side, cap, r)
    return f
def spline(pts, n=24):
    """Catmull-Rom through pts (each x, y, z, radius)."""
    p = np.array(pts, float)
    if len(p) == 2: t = np.linspace(0, 1, 6)[:, None]; return p[0] * (1 - t) + p[1] * t
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    m = max(2, n // (len(p) - 1))
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, m, endpoint=i == len(q) - 3):
            a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
def tube(pts, k=0.0, flatten=None):
    """A tapered tube through pts (x, y, z, r). flatten=(axis, f): squeezed along an axis."""
    s = spline(pts)
    def f(P):
        best = None
        for a, b in zip(s[:-1], s[1:]):
            ab = b[:3] - a[:3]; q = P - a[:3]; t = np.clip(q @ ab / (ab @ ab + 1e-12), 0, 1)[:, None]; e = q - ab * t
            if flatten: e = e.copy(); e[:, flatten[0]] *= flatten[1]
            d = ln(e) - (a[3] + (b[3] - a[3]) * t[:, 0]); best = d if best is None else (smin(best, d, k) if k else np.minimum(best, d))
        return best * (0.7 if flatten else 1)
    return f
def rot(rx=0, ry=0, rz=0):
    a, b, c = np.radians([rx, ry, rz]); ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    X = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]); Y = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]); Z = np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]])
    return Z @ Y @ X
def at(f, pos=(0, 0, 0), r=(0, 0, 0), s=1.0):
    """f moved: scaled by s, turned by r (degrees), then put at pos."""
    M = rot(*r) if not isinstance(r, np.ndarray) else r; pos = np.array(pos, float)
    return lambda P: f((P - pos) @ M / s) * s
def mirror(f): return lambda P: f(np.column_stack([np.abs(P[:, 0]), P[:, 1:]]))
def ring_of(f, c, n, phase=0.0):
    """f repeated n times round the vertical axis through c (f is drawn on the +X side)."""
    c = np.array(c, float)
    def g(P):
        q = P - c; a = np.arctan2(q[:, 1], q[:, 0]) - phase; s = 2 * np.pi / n; a = (a + s / 2) % s - s / 2; r = np.hypot(q[:, 0], q[:, 1])
        return f(np.column_stack([r * np.cos(a), r * np.sin(a), q[:, 2]]))
    return g
def poly2(pts):
    v = np.array(pts, float)
    def f(p):
        d = np.full(len(p), 1e9); s = np.ones(len(p)); j = len(v) - 1
        for i in range(len(v)):
            e = v[j] - v[i]; w = p - v[i]; b = w - e * np.clip(w @ e / (e @ e), 0, 1)[:, None]; d = np.minimum(d, (b * b).sum(-1))
            c1 = p[:, 1] >= v[i][1]; c2 = p[:, 1] < v[j][1]; c3 = e[0] * w[:, 1] > e[1] * w[:, 0]
            s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s); j = i
        return s * np.sqrt(d)
    return f
def slab(pts, half, r=0.02):
    """The polygon pts (x, z) as a plate, 2 * half thick along Y."""
    g = poly2(pts)
    def f(P):
        a = g(P[:, [0, 2]]) + r; b = np.abs(P[:, 1]) - half + r; w = np.column_stack([a, b])
        return ln(np.maximum(w, 0)) + np.minimum(w.max(-1), 0) - r
    return f
def star(n, R, r, turn=0.0): return [((R if i % 2 == 0 else r) * np.sin(np.pi * i / n + turn), (R if i % 2 == 0 else r) * np.cos(np.pi * i / n + turn)) for i in range(2 * n)]
def lumps(f, amp, freq, seed=0.0):
    """Clay lumps: fur, wool, cloud."""
    def g(P):
        q = P * freq + seed
        n = np.sin(q[:, 0] + 1.7 * np.sin(q[:, 1])) * np.sin(q[:, 1] * 1.1 + 1.3 * np.sin(q[:, 2])) * np.sin(q[:, 2] * 0.9 + 1.9 * np.sin(q[:, 0]))
        return f(P) - amp * n
    return g

# 2D fields on the egg's surface (negative inside), for `wrap`, paint and lines.
X, Y, Z = (lambda P: P[:, 0]), (lambda P: P[:, 1]), (lambda P: P[:, 2])
az = lambda P: np.arctan2(P[:, 0], -P[:, 1])             # 0 in front, + to the egg's left on screen's right
def above(z, wave=None): return lambda P: (z + (wave(P) if wave else 0)) - P[:, 2]
def below(z, wave=None): return lambda P: P[:, 2] - (z + (wave(P) if wave else 0))
def zig(n, a, phase=0.0): return lambda P: a * (2 * np.abs((az(P) / (2 * np.pi) * n + phase) % 1 - 0.5) * 2 - 1)
def wavy(n, a, phase=0.0): return lambda P: a * np.sin(az(P) * n + phase)
def oval(x, z, rx, rz, front=True):
    """A front (or back) oval, seen along Y."""
    def f(P):
        a, b = (P[:, 0] - x) / rx, (P[:, 2] - z) / rz; k = np.sqrt(a * a + b * b); d = (k - 1) * min(rx, rz)
        return np.maximum(d, P[:, 1] if front else -P[:, 1])
    return f
def wrap(field, t0=-0.03, t1=0.08, k=0.05, body=egg):
    """A patch round the body from t0 to t1 over its skin, where field < 0, with soft edges."""
    m, h = (t0 + t1) / 2, (t1 - t0) / 2; return lambda P: smax(field(P), np.abs(body(P) - m) - h, k)
def cord(field, r, lift=0.0, body=egg, squash=1.0):
    """A round cord lying on the body along field = 0."""
    return lambda P: np.hypot(field(P), (body(P) - lift) / squash) - r

# ── meshing ──────────────────────────────────────────────────────────────────
def grid_eval(f, lo, hi, h):
    n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    out = np.empty(n, np.float32); G = np.stack(np.meshgrid(ax[1], ax[2], indexing='ij'), -1).reshape(-1, 2)
    for s in range(0, n[0], 24):
        xs = ax[0][s:s + 24]; P = np.empty((len(xs) * len(G), 3)); P[:, 0] = np.repeat(xs, len(G)); P[:, 1:] = np.tile(G, (len(xs), 1))
        out[s:s + 24] = f(P).reshape(len(xs), n[1], n[2])
    return out
LO_B, HI_B = np.array([-2.6, -2.2, -0.3]), np.array([2.6, 2.2, 4.8])
def gradient(f, V, e):
    g = np.empty_like(V)
    for i in range(3):
        d = np.zeros(3); d[i] = e; g[:, i] = f(V + d) - f(V - d)
    return g / (2 * e)
def pull(f, V, e, n=2, cap=0.05):
    for _ in range(n):
        g = gradient(f, V, e); d = f(V) / np.maximum((g * g).sum(-1), 0.05); V = V - g * np.clip(d, -cap, cap)[:, None]
    return V
def mesh_of(V, F):
    me = bpy.data.meshes.new('t'); me.from_pydata(V.tolist(), [], F.tolist() if isinstance(F, np.ndarray) else F); me.update(); return me
LOD = float(os.environ.get('LOD', 1))   # < 1: the light models of weak devices (public/models/lo), this share of every part's triangles
def sculpt(f, tris, h):
    tris = tris if LOD >= 1 else max(20, round(tris * LOD))
    c = 0.1; g = grid_eval(f, LO_B, HI_B, c); w = np.argwhere(g < c * 0.9)
    if not len(w): raise ValueError('empty part')
    lo = LO_B + (w.min(0) - 1.5) * c; hi = LO_B + (w.max(0) + 1.5) * c
    h = min(h, (hi - lo).max() / 14)
    a = grid_eval(f, lo, hi, h); grid = vdb.FloatGrid(3 * h); grid.copyFromArray(np.clip(a, -3 * h, 3 * h) + 1e-7)
    V, quads = grid.convertToQuads(isovalue=0.0)
    V = pull(f, np.asarray(V, float) * h + lo, h * 0.5)
    F = np.vstack([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]).astype(int)
    if len(F) > tris:
        ob = bpy.data.objects.new('t', mesh_of(V, F)); bpy.context.scene.collection.objects.link(ob)
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(F); m.use_collapse_triangulate = True
        me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
        V = np.array([v.co for v in me.vertices], float); F = np.array([t.vertices for t in me.loop_triangles], int)
        old = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(old)
        V = pull(f, V, h * 0.6, 1, h)
    N = gradient(f, V, h * 0.7); N /= np.maximum(ln(N), 1e-9)[:, None]
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (fn * N[F].mean(1)).sum() < 0: F = F[:, ::-1]
    return V, F, N

# ── flat pieces laid on the shell (eyes, mouths, badges) ─────────────────────
def disc2(rx, rz, seg=20, rings=4):
    if LOD < 1: seg, rings = max(5, seg // 2), 2 if rings > 2 else 1
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False); return rings2(np.column_stack([rx * np.sin(a), rz * np.cos(a)]), rings)
def rings2(pts, rings=3):
    """A star-shaped outline filled with rings. Returns points, triangles, k (0 centre .. 1 rim, >1 skirt)."""
    p = np.array(pts, float); c = p.mean(0)
    if LOD < 1: rings = min(rings, 2); p = p[::2] if len(p) > 11 else p
    n = len(p); V = [c]; K = [0.0]
    for r in range(1, rings + 1): V += list(c + (p - c) * r / rings); K += [r / rings] * n
    V += list(c + (p - c) * 1.02); K += [2.0] * n
    F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for r in range(rings):
        a, b = 1 + r * n, 1 + (r + 1) * n
        for i in range(n): j = (i + 1) % n; F += [(a + i, b + i, b + j), (a + i, b + j, a + j)]
    return np.array(V), np.array(F), np.array(K)
def strip2(pts, w, seg=3):
    """A stroke through pts (x, z), w its half width (number or list), with round ends."""
    q = spline([(x, z, 0, 0) for x, z in pts], 12 if LOD >= 1 else 2)[:, :2]; m = len(q); w = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, np.size(w)), np.atleast_1d(w)) if np.size(w) > 1 else np.full(m, float(np.max(w)))
    t = np.gradient(q, axis=0); t /= ln(t)[:, None]; q = np.vstack([q[0] - t[0] * w[0] * 0.9, q, q[-1] + t[-1] * w[-1] * 0.9]); t = np.vstack([t[0], t, t[-1]]); w = np.r_[w[0] * 0.25, w, w[-1] * 0.25]
    nrm = np.column_stack([-t[:, 1], t[:, 0]]); V, K = [], []; u = np.linspace(-1, 1, seg)
    for i in range(len(q)):
        for s in u: V.append(q[i] + nrm[i] * s * w[i]); K.append(2.0 if abs(s) == 1 or i in (0, len(q) - 1) else abs(s))
    F = []
    for i in range(len(q) - 1):
        for j in range(seg - 1): a = i * seg + j; F += [(a, a + 1, a + seg), (a + 1, a + seg + 1, a + seg)]
    return np.array(V), np.array(F), np.array(K)
def shoot(V, body):
    """From the front onto the body. What goes past it (a brow over a low forehead) stays level with its neighbours instead of flying off behind."""
    W = V.copy()
    for step in range(16):
        V = W.copy(); V[:, 2] -= 0.04 * step
        for _ in range(60): V[:, 1] += np.clip(body(V), -0.4, 0.4) * 0.9
        ok = np.abs(body(V)) < 0.03
        if ok.any(): break
    if not ok.all():
        at = np.flatnonzero(ok); d = ((W[~ok][:, None, [0, 2]] - W[at][None][:, :, [0, 2]]) ** 2).sum(2); V[~ok] = np.column_stack([W[~ok][:, 0], V[at[d.argmin(1)], 1], W[~ok][:, 2]])
    return V
def lay(shape, x=0.0, z=0.0, lift=0.02, dome=0.02, body=egg, scale=1.0, turn=0.0, sink=0.03):
    """The 2D shape projected from the front onto the body, `lift` over it, domed."""
    p, F, K = shape; c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn)); p = p @ np.array([[c, s], [-s, c]]) * scale
    V = np.column_stack([p[:, 0] + x, np.full(len(p), -3.0), p[:, 1] + z])
    V = shoot(V, body); g = gradient(body, V, 0.02); g /= ln(g)[:, None]
    V = V + g * (np.where(K > 1, -sink, lift + dome * (1 - np.minimum(K, 1) ** 2)))[:, None]
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    F = np.where((fn * g[F].mean(1)).sum(1)[:, None] < 0, F[:, ::-1], F)
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    top = K[F].max(1) <= 1.0
    for i in range(3): np.add.at(N, F[:, i], fn * np.where(top, 1.0, 0.15)[:, None])
    N /= np.maximum(ln(N), 1e-12)[:, None]
    return V, F, N
def front(x, z, body=egg):
    return shoot(np.array([[x, -3.0, z]], float), body)[0]

# ── the egg being built ──────────────────────────────────────────────────────
PID = dict(none=0, eyeL=1, eyeR=2, browL=3, browR=4, irisL=6, irisR=7, smile=10, happy=11, sad=12, oh=13, flat=14)
TEX_W, TEX_H = 1024, 512
class Egg:
    def __init__(self, id): self.id, self.parts, self.rows, self.meta = id, [], [], {'browIdle': 0, 'pivots': {}}
    def add(self, name, V, F, N, paint, gloss=0.5, metal=0.0, sway=None, pid=0, row=None, glow=0.0, occlude=True):
        col = as_paint(paint)(V) if row is None else np.ones((len(V), 3))
        sw = np.zeros(len(V)) if sway is None else np.clip(sway(V), 0, 1)
        self.parts.append(dict(name=name, V=V, F=np.asarray(F), N=N, col=np.clip(col, 0, 1), gloss=gloss, metal=metal, sway=sw, pid=pid, row=row, glow=glow, occlude=occlude))
    def solid(self, name, f, paint, tris=500, h=0.035, **k):
        """A sculpted part with vertex colours."""
        V, F, N = sculpt(f, tris, h); self.add(name, V, F, N, paint, **k)
    def skin(self, name, f, paint, tris=1400, h=0.05, **k):
        """A sculpted part whose paint goes into the texture (cylindrical, one row each): sharp patterns."""
        V, F, N = sculpt(f, tris, h); row = len(self.rows); self.rows.append((as_paint(paint), f)); self.add(name, V, F, N, paint, row=row, **k)
    def decal(self, name, shape, x, z, paint, lift=0.02, dome=0.02, body=egg, scale=1.0, turn=0.0, **k):
        V, F, N = lay(shape, x, z, lift, dome, body, scale, turn); self.add(name, V, F, N, paint, **k)
    def pivot(self, pid, p): self.meta['pivots'][str(pid)] = [float(v) for v in p]

    # The face: eyes, brows and five mouths (the game shows one), all on the shell.
    def face(self, z=1.52, dx=0.34, r=0.235, kind='big', ink='#2b1a10', white='#fff6e2', iris='#3a2114', mouth=True, mz=None, ms=1.0, brows=None, brow_c=None, body=egg, look=(0, 0), lids=None, halo=None, only=(-1, 1), my=0.0, bh=None):
        # bh: how high the brows sit over the eyes (in r); lower under a hat, so it does not swallow them
        for s in only:
            L = 'L' if s < 0 else 'R'; x = s * dx; piv = front(x, z, body); self.pivot(PID['eye' + L], piv); self.pivot(PID['iris' + L], piv)
            if kind == 'big':
                if halo: self.decal('halo' + L, disc2(r * 1.2, r * 1.2, 20, 2), x, z, halo, 0.0, 0.01, body, pid=PID['eye' + L], occlude=False)
                self.decal('rim' + L, disc2(r * 1.1, r * 1.1, 22, 2), x, z, ink, 0.006, 0.012, body, gloss=0.25, pid=PID['eye' + L], occlude=False)
                self.decal('eye' + L, disc2(r, r, 22, 3), x, z, white, 0.016, 0.045, body, gloss=0.85, pid=PID['eye' + L], occlude=False)
                ix, iz = x - s * r * 0.12 + look[0], z + look[1]; q = r * 0.66; b = 0.05
            else: ix, iz, q, b = x, z, r, 0.012
            pid = PID['iris' + L]
            self.decal('iris' + L, disc2(q * (0.86 if kind == 'dot' else 1), q, 20, 3), ix, iz, over(iris, ink, lambda P, ix=ix, iz=iz, q=q: 1 - sstep(q * 0.45, q * 0.62, np.hypot(P[:, 0] - ix, P[:, 2] - iz))), b + 0.012, 0.03, body, gloss=0.95, pid=pid, occlude=False)
            self.decal('spark' + L, disc2(q * 0.3, q * 0.34, 10, 1), ix - q * 0.3, iz + q * 0.42, '#ffffff', b + 0.05, 0.006, body, gloss=0.2, glow=1, pid=pid, occlude=False)
            self.decal('glint' + L, disc2(q * 0.13, q * 0.13, 8, 1), ix + q * 0.36, iz - q * 0.36, '#ffffff', b + 0.046, 0.004, body, gloss=0.2, glow=1, pid=pid, occlude=False)
            bw = r * (0.95 if kind == 'big' else 1.3); bz = z + r * (bh or (1.42 if kind == 'big' else 2.0))
            self.decal('brow' + L, strip2([(-bw * 0.8, -0.02), (0, 0.045), (bw * 0.8, -0.02)], [0.024, 0.042, 0.024]), x, bz, brow_c or ink, 0.03, 0.03, body, turn=0 if brows is None else -s * brows, pid=PID['brow' + L], occlude=False)
            self.pivot(PID['brow' + L], front(x, bz, body))
        if brows is not None: self.meta['browIdle'] = 1
        if mouth: self.mouths(mz if mz is not None else z - r - 0.2, ms, ink, body)
    def mouths(self, z, s=1.0, ink='#2b1a10', body=egg, teeth=False):
        self.pivot(10, front(0, z, body)); k = dict(body=body, occlude=False)
        self.decal('m-smile', strip2([(-0.17 * s, 0.05 * s), (-0.09 * s, -0.025 * s), (0, -0.045 * s), (0.09 * s, -0.025 * s), (0.17 * s, 0.05 * s)], [0.02, 0.03, 0.02]), 0, z, ink, 0.012, 0.022, pid=10, **k)
        self.decal('m-sad', strip2([(-0.16 * s, -0.06 * s), (-0.08 * s, 0.015 * s), (0, 0.035 * s), (0.08 * s, 0.015 * s), (0.16 * s, -0.06 * s)], [0.02, 0.03, 0.02]), 0, z, ink, 0.012, 0.022, pid=12, **k)
        self.decal('m-flat', strip2([(-0.14 * s, 0.0), (0, 0.012), (0.14 * s, 0.035 * s)], [0.02, 0.03, 0.022]), 0, z, ink, 0.012, 0.022, pid=14, **k)
        a = np.linspace(np.pi, 2 * np.pi, 13); D_ = [(0.21 * s * np.cos(t), 0.2 * s * np.sin(t)) for t in a] + [(0.12 * s, 0.035 * s), (0, 0.045 * s), (-0.12 * s, 0.035 * s)]
        self.open('m-happy', D_, z + 0.05 * s, s, ink, 11, k)
        a = np.linspace(0, 2 * np.pi, 16, endpoint=False); self.open('m-oh', [(0.1 * s * np.cos(t), 0.13 * s * np.sin(t)) for t in a], z, s * 0.6, ink, 13, k)
    def open(self, name, pts, z, s, ink, pid, k):
        p = np.array(pts); c = p.mean(0)
        self.decal(name + '-rim', rings2(c + (p - c) * 1.16, 2), 0, z, ink, 0.008, 0.008, pid=pid, **k)
        lo = p[:, 1].min()
        tongue = lambda P: 1 - sstep(-0.015, 0.015, np.hypot(P[:, 0] * 0.9, P[:, 2] - z - lo + 0.02 * s) - 0.13 * s)
        self.decal(name, rings2(p, 5), 0, z, over('#6e1f1c', '#e8675c', tongue), 0.02, 0.004, gloss=0.6, pid=pid, **k)

    # ── bake ─────────────────────────────────────────────────────────────────
    def bake_ao(self, rays=56, reach=1.1):
        V = np.vstack([p['V'] for p in self.parts if p['occlude']]); n = 0; F = []
        for p in self.parts:
            if p['occlude']: F.append(p['F'] + n); n += len(p['V'])
        g = np.array([[-3, -3, 0.0], [3, -3, 0], [3, 3, 0], [-3, 3, 0]]); F = np.vstack(F + [np.array([[n, n + 1, n + 2], [n, n + 2, n + 3]])]); V = np.vstack([V, g])
        bvh = BVHTree.FromPolygons([Vector(v) for v in V], F.tolist())
        i = np.arange(rays) + 0.5; ct = np.sqrt(1 - i / rays); st = np.sqrt(1 - ct * ct); ph = np.pi * (1 + 5 ** 0.5) * i
        L = np.column_stack([st * np.cos(ph), st * np.sin(ph), ct])
        for p in self.parts:
            N = p['N']; up = np.where(np.abs(N[:, 2:3]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]]); T = np.cross(up, N); T /= ln(T)[:, None]; B = np.cross(N, T); ao = np.empty(len(N))
            for v in range(len(N)):
                M = (L[:, :1] * T[v] + L[:, 1:2] * B[v] + L[:, 2:] * N[v]); o = Vector(p['V'][v] + N[v] * 0.025); hit = 0.0
                for d in M:
                    r = bvh.ray_cast(o, Vector(d), reach)
                    if r[3] is not None: hit += 1 - (r[3] / reach) ** 1.0 * 0.6
                ao[v] = 1 - hit / rays
            # corners buried in another part take their open neighbours' shade, then two rounds of smoothing: no streaks
            F = p['F']; E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.vstack([E, E[:, ::-1]])
            def mean(w):
                a, b = np.zeros(len(ao)), np.zeros(len(ao)); np.add.at(a, E[:, 0], (ao * w)[E[:, 1]]); np.add.at(b, E[:, 0], w[E[:, 1]]); return a, b
            open_ = (ao > 0.2).astype(float)
            for _ in range(3): a, b = mean(open_); fill = (open_ == 0) & (b > 0); ao = np.where(fill, a / np.maximum(b, 1e-9), ao); open_ = np.where(fill, 1.0, open_)
            for _ in range(2 if p['row'] is None else 3): a, b = mean(np.ones(len(ao))); ao = 0.45 * ao + 0.55 * a / np.maximum(b, 1)
            p['ao'] = np.clip(ao, 0, 1)
    def texture(self):
        """The painted rows, stacked: each a cylindrical unwrap (u round the egg, 0.5 in front; v up)."""
        if not self.rows: return None
        out = []
        u = (np.arange(TEX_W) + 0.5) / TEX_W * 2 * np.pi - np.pi; v = (np.arange(TEX_H) + 0.5) / TEX_H * TEX_Z
        A, ZZ = np.meshgrid(u, v)
        for paint, f in self.rows:
            r = np.full(A.size, 2.2); dx, dy = np.sin(A).ravel(), -np.cos(A).ravel(); z = ZZ.ravel()
            for _ in range(48): r -= np.clip(f(np.column_stack([dx * r, dy * r, z])), -0.2, 0.2); r = np.maximum(r, 0.02)
            out.append(np.clip(paint(np.column_stack([dx * r, dy * r, z])), 0, 1).reshape(TEX_H, TEX_W, 3))
        return np.vstack(out)
TEX_Z = 2.72
