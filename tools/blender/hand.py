"""The flicking hand, sculpted and rigged in Blender (after the painted child's hand, el/aim/hand-pull.webp).

Live, through Blender MCP or the Text editor:   import hand; hand.build(); hand.animate()
Shipped:                                        node tools/blender/hand.mjs   → public/models/hand.bin

A left hand seen from its back, as painted. Its own frame: fingers along +Y, back of the hand up (+Z), thumb at +X; the
wrist is at 0, the middle fingertip about 1 away. Every bone looks along its own +Y with its nail side at +Z, so bending
a joint is a turn about -X. The rest pose is half curled: no joint ever bends more than about 50 degrees from it, and
the skin keeps its volume.
"""
import os, sys, json, struct, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from functools import lru_cache
import numpy as np
import bpy
from mathutils import Matrix, Quaternion, Vector
import egglib as L
from egglib import SU, U, I, D, C, ln, sstep, over, ellipsoid, box, sculpt, smin

SKIN, WARM, PINK, NAIL, NAIL_E = '#f1b694', '#f9d2b6', '#e2917a', '#fbd9ca', '#e6a28e'
WOOL, WOOL_D, TEAL, TEAL_D = '#e2a63c', '#b97a22', '#4f8f80', '#3a6f65'

# ── the skeleton ─────────────────────────────────────────────────────────────
def rx(a): a = np.radians(a); return np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
def ry(a): a = np.radians(a); return np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
def rz(a): a = np.radians(a); return np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
def frame(y, z):
    y = np.array(y, float); y /= np.linalg.norm(y); z = np.array(z, float); z -= y * (z @ y); z /= np.linalg.norm(z); return np.column_stack([np.cross(y, z), y, z])
# Proportions of an adult hand (wrist to middle fingertip 189 mm = 1): phalanx lengths, joint widths and the 45 % wide palm
# are the usual anthropometric means. Fingers are slim enough to stand apart from the web on: never let two grow together.
# name: knuckle, its frame, bone lengths, radii at the joints and the tip
FINGERS = {
    'thumb':  ((0.120, 0.135, -0.050), frame((0.66, 0.66, -0.36), (0.80, -0.25, 0.48)), (0.240, 0.178, 0.148), (0.074, 0.062, 0.059, 0.047)),
    'index':  ((0.160, 0.492, 0.012), rz(-7), (0.212, 0.122, 0.108), (0.060, 0.0520, 0.0465, 0.0385)),
    'middle': ((0.050, 0.510, 0.024), rz(-1), (0.238, 0.142, 0.116), (0.061, 0.0535, 0.0480, 0.0395)),
    'ring':   ((-0.058, 0.480, 0.014), rz(5), (0.220, 0.137, 0.114), (0.058, 0.0500, 0.0450, 0.0375)),
    'pinky':  ((-0.155, 0.430, -0.008), rz(12), (0.174, 0.098, 0.102), (0.051, 0.0445, 0.0400, 0.0335)),
}
NAMES = list(FINGERS); BONES = ['palm'] + ['%s%d' % (f, i) for f in NAMES for i in (1, 2, 3)] + ['cuff']
PARENT = {b: ('palm' if b[-1] == '1' or b == 'cuff' else b[:-1] + str(int(b[-1]) - 1)) for b in BONES[1:]}
# a pose: per finger (spread, bend 1, bend 2, bend 3); the thumb's first joint also turns about itself
REST = {'thumb': (0, 8, 14, 18, 0), 'index': (-5, 22, 34, 18), 'middle': (0, 36, 54, 26), 'ring': (4, 34, 46, 24), 'pinky': (8, 28, 40, 22), 'wrist': (0, 0)}
def chain(f, pose):
    """The bones of a finger as (origin, frame) and its tip."""
    o, F, ls, _ = FINGERS[f]; p = pose[f]; o = np.array(o); R = F @ rz(p[0]) @ (ry(p[4]) if len(p) > 4 else np.eye(3)); out = []
    for i, l in enumerate(ls): R = R @ rx(-p[i + 1]); out.append((o, R)); o = o + R[:, 1] * l
    return out, o
def skeleton(pose):
    out = {'palm': (np.zeros(3), np.eye(3)), 'cuff': (np.array([0, -0.02, 0.0]), rz(180 + pose['wrist'][1]) @ rx(pose['wrist'][0]))}
    for f in NAMES:
        for i, b in enumerate(chain(f, pose)[0]): out['%s%d' % (f, i + 1)] = b
    return out

# ── the sculpt ───────────────────────────────────────────────────────────────
def pill(a, b, r0, r1):
    a, b = np.array(a, float), np.array(b, float); ab = b - a
    def f(P): q = P - a; t = np.clip(q @ ab / (ab @ ab), 0, 1); return ln(q - ab * t[:, None]) - (r0 + (r1 - r0) * t)
    return f
def finger(f):
    bones, tip = chain(f, REST); r = FINGERS[f][3]; parts = []
    for i, (o, R) in enumerate(bones): # shafts a little slimmer than the joints on the back, a soft pad on the palm side
        l = FINGERS[f][2][i]; e = bones[i + 1][0] if i < 2 else tip - R[:, 1] * r[3]; m = (o + e) / 2; q = (r[i] + r[i + 1]) / 2
        parts += [pill(o, m, r[i], q * 0.95), pill(m, e, q * 0.95, r[i + 1]), inside_of(m - R[:, 2] * q * 0.34, R, (q * 0.86, l * 0.40, q * 0.78))]
    return SU(0.014, *parts)
def inside_of(o, R, r):
    """An ellipsoid in a bone's own frame."""
    r = np.array(r, float); o = np.array(o, float); e = ellipsoid((0, 0, 0), r); return lambda P: e((P - o) @ R)
def palm_field():
    w = [(0.070, -0.02, 0.004), (0.028, -0.03, 0.012), (-0.022, -0.03, 0.012), (-0.066, -0.02, 0.0)]; F3 = ('index', 'middle', 'ring', 'pinky')
    rays = [pill(a, np.array(FINGERS[f][0]) - [0, 0.006, 0.006], 0.088, FINGERS[f][3][0] * 1.08) for a, f in zip(w, F3)]
    # the web: skin between the roots, up to 45 % of the first phalanx
    webs = []
    for a, b in zip(F3[:-1], F3[1:]):
        p, q = (chain(f, REST)[0][0] for f in (a, b)); la, lb = FINGERS[a][2][0], FINGERS[b][2][0]; webs.append(pill(p[0] * 0.5 + q[0] * 0.5, (p[0] + p[1][:, 1] * la * 0.34 + q[0] + q[1][:, 1] * lb * 0.34) / 2 - [0, 0, 0.012], 0.050, 0.030))
    tendons = [pill(np.array(a) + [0, 0.14, 0.066], np.array(FINGERS[f][0]) + [0, -0.03, FINGERS[f][3][0] * 0.80], 0.012, 0.016) for a, f in zip(w, F3)]
    th = chain('thumb', REST)[0]; ball = pill((0.055, 0.05, -0.045), th[1][0] * 0.55 + th[0][0] * 0.45, 0.098, 0.074) # the thumb's own muscle
    web = pill(np.array(FINGERS['index'][0]) + [0.0, -0.16, -0.035], th[1][0] * 0.35 + th[0][0] * 0.65, 0.046, 0.040)
    heel = ellipsoid((-0.092, 0.17, -0.052), (0.092, 0.18, 0.078)); arm = SU(0.05, *[pill((x, -0.32, 0), (x, 0.02, 0), 0.105, 0.102) for x in (-0.05, 0.05)]) # a wrist is flat: wider than thick
    return SU(0.045, SU(0.03, *rays), ball, web, heel, arm, ellipsoid((0.0, 0.29, -0.012), (0.195, 0.23, 0.076)), SU(0.02, *webs), SU(0.03, *tendons))
def skin():
    palm, fs = palm_field(), [finger(f) for f in NAMES]
    def f(P):
        b = palm(P); return np.minimum.reduce([smin(b, g(P), 0.022 if i else 0.05) for i, g in enumerate(fs)])
    return f
def skin_paint():
    base = C(SKIN); warm = C(WARM); pink = C(PINK); joints, tips = [], []
    for f in NAMES:
        b, tip = chain(f, REST); r = FINGERS[f][3]; tips.append((tip, r[3]))
        for i, (o, R) in enumerate(b):
            if f == 'thumb' and i == 0: continue
            joints.append((o + R[:, 2] * r[i] * 0.9, r[i] * (0.95 if i else 1.15), 0.50 if i else 0.42))
    def g(P):
        c = np.tile(base, (len(P), 1)); k = sstep(-0.10, 0.10, P[:, 2] + 0.02)[:, None]; c = c * (1 - 0.55 * k) + warm * 0.55 * k
        for o, r, a in joints: m = (a * np.exp(-(ln(P - o) / r) ** 2 * 1.6))[:, None]; c = c * (1 - m) + pink * m
        for o, r in tips: m = (0.5 * np.exp(-(ln(P - o) / (r * 1.5)) ** 2))[:, None]; c = c * (1 - m) + pink * m
        return c
    return g
def nail(f):
    (_, (_, _), (o, R)), tip = chain(f, REST); r = FINGERS[f][3]; l = FINGERS[f][2][2]; q = (r[2] + r[3]) / 2; body = finger(f)
    c = o + R[:, 1] * l * 0.66 + R[:, 2] * q * 0.95; w = q * (0.74 if f != 'thumb' else 0.8); shape = inside_of(c, R, (w, l * 0.47, q * 0.8))
    F = I(L.off(body, 0.0085), shape, 0.012); e = lambda P: (P - c) @ R[:, 1] / (l * 0.47)
    return F, lambda P: C(NAIL_E) + (C(NAIL) - C(NAIL_E)) * sstep(-0.95, -0.35, e(P))[:, None] + (C('#fff3ea') - C(NAIL)) * (0.7 * sstep(0.62, 0.8, e(P)))[:, None]
def cuff_parts():
    """Knitted ribs at the wrist, the teal stripe, the sleeve; drawn along -Y."""
    ang = lambda P: np.arctan2(P[:, 2], P[:, 0]); rho = lambda P: np.hypot(P[:, 0], P[:, 2] * 1.12); t = lambda P: -P[:, 1]
    def band(y0, y1, r0, r1, n, amp, k=0.02):
        def f(P): u = np.clip((t(P) - y0) / (y1 - y0), 0, 1); r = r0 + (r1 - r0) * u + 0.012 * np.sin(u * np.pi) + amp * np.cos(ang(P) * n); return L.smax(rho(P) - r, np.abs(t(P) - (y0 + y1) / 2) - (y1 - y0) / 2, k) * 0.8
        return f
    rib = lambda n, a, b: (lambda P: C(b) + (C(a) - C(b)) * sstep(-0.5, 0.6, np.cos(ang(P) * n))[:, None])
    return [('ribs', band(-0.035, 0.175, 0.166, 0.182, 24, 0.0075), rib(24, WOOL, WOOL_D), 1500, 0.011), ('stripe', band(0.165, 0.245, 0.196, 0.200, 24, 0.004), rib(24, TEAL, TEAL_D), 520, 0.013), ('sleeve', band(0.235, 0.98, 0.188, 0.232, 5, 0.005, 0.03), lambda P: C(WOOL) + (C('#efbd5a') - C(WOOL)) * (0.6 * sstep(-0.1, 0.2, P[:, 2]))[:, None], 760, 0.02)]

# ── skin weights ─────────────────────────────────────────────────────────────
def weights(V, F):
    W = np.zeros((len(V), len(BONES))); sk = skeleton(REST); best = np.full(len(V), 1e9); who = np.zeros(len(V), int)
    for n, f in enumerate(NAMES):
        b, tip = chain(f, REST); r = FINGERS[f][3]; pts = [x[0] for x in b] + [tip]
        d = np.minimum.reduce([pill(pts[i], pts[i + 1], r[i], r[i + 1])(V) for i in range(3)]); m = d < best; best[m] = d[m]; who[m] = n
    for n, f in enumerate(NAMES):
        v = np.where(who == n)[0]; b, _ = chain(f, REST); r = FINGERS[f][3]; w = [np.ones(len(v))]
        for i, (o, R) in enumerate(b):
            up = R[:, 1] + (b[i - 1][1][:, 1] if i else (np.array([0.25, 0.97, 0]) if f == 'thumb' else np.array([0, 1.0, 0]))); up /= np.linalg.norm(up) # the plane that halves the bend
            soft = r[i] * ((1.5 if f == 'thumb' else 1.15) if i == 0 else 0.8); s = sstep(-soft, soft, (V[v] - o) @ up); w.append(w[i] * s); w[i] = w[i] * (1 - s)
        j = 1 + n * 3; near = 1 - sstep(*((-0.045, 0.075) if f == 'thumb' else (0.0, 0.045)), best[v]) # web and palm further off stay with the palm: a bent finger does not drag its neighbour along
        for i in range(3): W[v, j + i] = w[i + 1] * near
        W[v, 0] = 1 - W[v, j:j + 3].sum(1)
    s = 1 - sstep(-0.10, 0.06, V[:, 1]); W *= (1 - s)[:, None]; W[:, -1] = s
    A = [[] for _ in V] # evened out over the skin, so no two neighbours tear
    for a, b, c in F: A[a] += [b, c]; A[b] += [a, c]; A[c] += [a, b]
    for _ in range(7): W = 0.5 * W + 0.5 * np.array([W[q].mean(0) if q else W[i] for i, q in enumerate(A)])
    keep = np.argsort(-W, 1)[:, :4]; T = np.zeros_like(W); np.put_along_axis(T, keep, np.take_along_axis(W, keep, 1), 1); return T / T.sum(1, keepdims=True)

# ── into Blender ─────────────────────────────────────────────────────────────
PARTS = []
def build():
    """Sculpts the hand, paints it, puts it on its bones."""
    PARTS.clear(); L.LO_B, L.HI_B = np.array([-1.0, -1.3, -1.0]), np.array([1.0, 1.4, 1.0])
    f = skin(); V, F, N = sculpt(f, 5700, 0.0095); PARTS.append(dict(name='skin', V=V, F=F, N=N, col=skin_paint()(V), gloss=0.32, W=weights(V, F)))
    for n in NAMES:
        g, paint = nail(n); V, F, N = sculpt(g, 90, 0.007); W = np.zeros((len(V), len(BONES))); W[:, BONES.index(n + '3')] = 1; PARTS.append(dict(name='nail-' + n, V=V, F=F, N=N, col=paint(V), gloss=0.8, W=W))
    for name, g, paint, tris, h in cuff_parts():
        V, F, N = sculpt(g, tris, h); W = np.zeros((len(V), len(BONES))); W[:, -1] = 1; PARTS.append(dict(name=name, V=V, F=F, N=N, col=paint(V), gloss=0.1, W=W))
    shade(); scene()
def shade(rays=48, reach=0.32):
    """Ambient occlusion of the half curled hand, kept light: the fingers move."""
    from mathutils.bvhtree import BVHTree
    def tree(ps):
        n = 0; F = []
        for p in ps: F.append(p['F'] + n); n += len(p['V'])
        return BVHTree.FromPolygons([Vector(v) for v in np.vstack([p['V'] for p in ps])], np.vstack(F).tolist())
    full, bare = tree(PARTS), tree([p for p in PARTS if not p['name'].startswith('nail')]) # skin under a nail is not in its shade: that would smear out beside it
    i = np.arange(rays) + 0.5; ct = np.sqrt(1 - i / rays); st = np.sqrt(1 - ct * ct); ph = np.pi * (1 + 5 ** 0.5) * i; Dd = np.column_stack([st * np.cos(ph), st * np.sin(ph), ct])
    for p in PARTS:
        bvh = bare if p['name'] == 'skin' else full; N = p['N']; up = np.where(np.abs(N[:, 2:3]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]]); T = np.cross(up, N); T /= ln(T)[:, None]; B = np.cross(N, T); ao = np.empty(len(N))
        for v in range(len(N)):
            M = Dd[:, :1] * T[v] + Dd[:, 1:2] * B[v] + Dd[:, 2:] * N[v]; o = Vector(p['V'][v] + N[v] * 0.006); hit = 0.0
            for d in M:
                r = bvh.ray_cast(o, Vector(d), reach)
                if r[3] is not None: hit += 1 - r[3] / reach
            ao[v] = 1 - hit / rays
        p['ao'] = np.clip(0.30 + 0.75 * ao, 0, 1)
def scene():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    sc = bpy.context.scene; arm = bpy.data.objects.new('Hand rig', bpy.data.armatures.new('Hand rig')); sc.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; arm.show_in_front = True
    bpy.ops.object.mode_set(mode='EDIT'); sk = skeleton(REST)
    for b in BONES:
        e = arm.data.edit_bones.new(b); o, R = sk[b]; e.head = (0, 0, 0); e.tail = (0, 0.5 if b in ('palm', 'cuff') else FINGERS[b[:-1]][2][int(b[-1]) - 1], 0); M = np.eye(4); M[:3, :3] = R; M[:3, 3] = o; e.matrix = Matrix(M.tolist())
        if b != 'palm': e.parent = arm.data.edit_bones[PARENT[b]]
    bpy.ops.object.mode_set(mode='OBJECT')
    mat = bpy.data.materials.new('Gouache'); mat.use_nodes = True; bs = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); vc = mat.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; mat.node_tree.links.new(vc.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.55
    for p in PARTS:
        me = L.mesh_of(p['V'], p['F']); me.name = p['name']; ob = bpy.data.objects.new(p['name'], me); sc.collection.objects.link(ob); me.materials.append(mat); at = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); at.data.foreach_set('color_srgb', np.column_stack([p['col'] * (0.55 + 0.45 * p['ao'][:, None]), np.ones(len(p['V']))]).astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        for i, b in enumerate(BONES):
            g = ob.vertex_groups.new(name=b); w = p['W'][:, i]
            for v in np.where(w > 0.002)[0]: g.add([int(v)], float(w[v]), 'REPLACE')
        ob.parent = arm; m = ob.modifiers.new('Rig', 'ARMATURE'); m.object = arm
    for name, d, e in (('Sun', (-0.5, -0.36, 0.74), 3.2), ('Fill', (0.7, -0.4, 0.4), 0.9)):
        l = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN')); l.data.energy = e; l.data.angle = 0.2; l.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(l)
    w = sc.world or bpy.data.worlds.new('World'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.62, 0.5, 0.42, 1); bg.inputs[1].default_value = 0.7
    sc.view_settings.view_transform = 'Standard'
    print('hand', sum(len(p['V']) for p in PARTS), 'verts', sum(len(p['F']) for p in PARTS), 'tris')

# ── the flick ────────────────────────────────────────────────────────────────
FPS = 60
def nail_at(pose, f='middle'):
    """Where a fingernail is and the way it faces."""
    b, _ = chain(f, pose); o, R = b[2]; r = FINGERS[f][3]; return o + R[:, 1] * FINGERS[f][2][2] * 0.62 + R[:, 2] * (r[2] + r[3]) / 2, R[:, 2]
THUMB_LO, THUMB_HI = np.array([-48, -12, 0, -4, 0]), np.array([30, 50, 62, 72, 74])
def hold(pose, nat, press=0.012):
    """Bends the thumb until its pad lies on the middle fingernail (damped least squares; nat: how it likes to stand)."""
    at, n = nail_at(pose); r = FINGERS['thumb'][3]; q = (r[2] + r[3]) / 2 - press; a = np.array(nat, float); nat = a.copy()
    def res(a):
        b, _ = chain('thumb', {'thumb': a}); o, R = b[2]; pad = o + R[:, 1] * FINGERS['thumb'][2][2] * 0.60
        return np.r_[(pad - at - n * q) * 60, (1 - R[:, 2] @ n) * 1.1, (a - nat) / 60 * [0.8, 0.8, 0.7, 0.7, 0.5]]
    for _ in range(160):
        e = res(a); J = np.column_stack([(res(a + np.eye(5)[i] * 0.05) - e) / 0.05 for i in range(5)]); a = np.clip(a + np.clip(np.linalg.solve(J.T @ J + np.eye(5) * 2e-3, -J.T @ e), -6, 6), THUMB_LO, THUMB_HI)
    return tuple(a), float(np.linalg.norm(res(a)[:3]) / 60)
def mix(a, b, k): return {f: tuple(np.array(a[f], float) * (1 - k) + np.array(b[f], float) * k) for f in a}
def smooth(k): return k * k * (3 - 2 * k)
# laid against the thumb, not yet loaded … bent back as far as it goes
EASY = {'thumb': (-6, 14, 22, 20, 40), 'index': (2, 10, 26, 14), 'middle': (0, 46, 72, 28), 'ring': (-1, 40, 48, 26), 'pinky': (-5, 34, 42, 24), 'wrist': (4, 0), 'root': (50, 18)}
FULL = {'thumb': (-14, 18, 26, 30, 52), 'index': (3, 6, 34, 18), 'middle': (0, 60, 98, 42), 'ring': (-2, 58, 70, 34), 'pinky': (-8, 50, 62, 30), 'wrist': (-16, 0), 'root': (62, 24)}
OUT = {'thumb': (-40, -6, 8, 8, 20), 'index': (0, 20, 44, 24), 'middle': (0, -9, 3, -6), 'ring': (-3, 26, 34, 18), 'pinky': (-9, 24, 34, 18), 'wrist': (12, 0), 'root': (22, 12)}
LOOSE = {'thumb': (-14, 8, 14, 12, 20), 'index': (4, 15, 24, 13), 'middle': (0, 20, 26, 13), 'ring': (-1, 28, 34, 18), 'pinky': (-5, 26, 32, 17), 'wrist': (3, 0), 'root': (34, 18)}
@lru_cache(None)
def cocked(k):
    """The hand at pull k (0..1): the middle finger gives most of its bend early and strains towards the end."""
    p = mix(EASY, FULL, k); t, miss = hold(p, p['thumb']); c = smooth(min(1, k / MEET)); p['thumb'] = tuple(np.array(EASY['thumb'], float) * (1 - c) + np.array(t) * c); return p, miss if k >= MEET else 0.0
def released(t):
    """t s after letting go. The thumb slips off, the finger whips out from the root to the tip and hits the egg at HIT, still half bent; it carries through, then the hand goes loose."""
    a, _ = cocked(1.0); p = {}
    go = lambda t0, t1: smooth(np.clip((t - t0) / (t1 - t0), 0, 1)); back = go(0.17, 0.46)
    ring = np.exp(-max(0, t - 0.064) * 22) * np.sin(max(0, t - 0.064) * 62) # the finger rings a little after the hit
    for f in a:
        A, O, Z = np.array(a[f], float), np.array(OUT[f], float), np.array(LOOSE[f], float); k = np.full(len(A), go(0.0, 0.11))
        if f == 'middle': k = np.array([1, go(0.0, 0.054), go(0.004, 0.060), go(0.010, 0.064)])
        if f == 'thumb': k = np.full(5, go(-0.012, 0.034))
        q = A + (O - A) * k; q = q + (Z - q) * back
        if f == 'middle': q = q + np.array([0, 3.0, 7.0, 6.0]) * ring
        p[f] = tuple(q)
    return p
HIT, CLIP, MEET = 0.036, 0.5, 0.5 # MEET: from this pull on the thumb holds the nail
KEYS = 17
def tables():
    c = [cocked(i / (KEYS - 1)) for i in range(KEYS)]; miss = max(m for _, m in c); fl = [released(i / FPS / 2) for i in range(int(CLIP * FPS * 2) + 1)]
    return [p for p, _ in c], fl, miss
def pose_rig(pose, frame):
    arm = bpy.data.objects['Hand rig']; rest = skeleton(REST); sk = skeleton(pose)
    for b in BONES[1:]:
        pb = arm.pose.bones[b]; pa = PARENT[b]; q = lambda s: np.block([[s[1], s[0][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]])
        now = np.linalg.inv(q(sk[pa])) @ q(sk[b]); was = np.linalg.inv(q(rest[pa])) @ q(rest[b]); m = Matrix((np.linalg.inv(was) @ now).tolist()); pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = m.to_quaternion(); pb.location = m.to_translation(); pb.keyframe_insert('rotation_quaternion', frame=frame)
def animate():
    """Keys it onto the rig: frames 1-61 the pull, 61-72 held at full strain, 73 let go."""
    c, fl, miss = tables(); sc = bpy.context.scene; sc.render.fps = FPS; sc.frame_start, sc.frame_end = 1, 73 + int(CLIP * FPS); arm = bpy.data.objects['Hand rig']; arm.animation_data_clear()
    for i in range(KEYS): pose_rig(c[i], 1 + i * 60 / (KEYS - 1))
    for f in (66, 72): pose_rig(c[-1], f)
    for i in range(0, len(fl), 2): pose_rig(fl[i], 73 + i // 2)
    sc.frame_set(61); print('thumb off the nail by', round(miss, 4)); return miss

# ── at the table ─────────────────────────────────────────────────────────────
# The shot goes along +Y. Thumb side up, the arm from behind on the left and a little above: the bent finger lies open to the player's eye.
STANCE = dict(size=1.3, high=0.5)
def roll(pose): return rx(-pose['root'][1]) @ ry(-pose['root'][0])
def yaw():
    """The turn that lets the fingernail fly straight along the shot as it meets the egg."""
    a, b = (roll(released(HIT + d)) @ nail_at(released(HIT + d))[0] for d in (-0.002, 0.002)); v = b - a; return float(np.degrees(np.arctan2(v[0], v[1])))
def stage(gap=0.8, zoom=15, eye=38):
    """An egg, the player's eye 38 degrees over the table, and the hand behind the egg: what the game shows."""
    for n in ('Egg', 'Table', 'Eye'):
        if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
    sc = bpy.context.scene; L.LO_B, L.HI_B = np.array([-1.5, -1.5, -0.3]), np.array([1.5, 1.5, 3.0]); V, F, _ = sculpt(L.egg, 1500, 0.06); r = 0.42; me = L.mesh_of(V * r, F); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new('Egg', me); sc.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=9); t = bpy.context.object; t.name = 'Table'
    for ob, c in ((o, (0.75, 0.62, 0.42, 1)), (t, (0.16, 0.30, 0.17, 1))):
        m = bpy.data.materials.new(ob.name); m.use_nodes = True; next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = c; ob.data.materials.append(m)
    Y, S = rz(yaw()), STANCE['size']; shell = np.array([0, -r * 0.97, STANCE['high']]); arm = bpy.data.objects['Hand rig']; arm.rotation_mode = 'QUATERNION'; arm.scale = (S,) * 3; p = released(HIT); home = shell - Y @ roll(p) @ nail_at(p)[0] * S; c, fl, _ = tables()
    def put(frame, pose, back): # the nail, not the wrist, is what stands behind the egg
        arm.rotation_quaternion = Matrix((Y @ roll(pose)).tolist()).to_quaternion(); arm.location = home - np.array([0, back, 0]); arm.keyframe_insert('location', frame=frame); arm.keyframe_insert('rotation_quaternion', frame=frame)
    for i in range(KEYS): put(1 + i * 60 / (KEYS - 1), c[i], 0.12 + gap * i / (KEYS - 1))
    put(72, c[-1], 0.12 + gap)
    for i in range(0, len(fl), 2): t = i / FPS / 2; put(73 + i // 2, fl[i], (0.12 + gap) * max(0, 1 - t / HIT) ** 1.5 + 0.35 * smooth(np.clip((t - 0.12) / 0.38, 0, 1)))
    for f, y in ((1, 0), (74, 0), (75, 0.0), (103, 6.0)): o.location = (0, y, 0); o.keyframe_insert('location', frame=f)
    a = np.radians(eye); cam = bpy.data.objects.new('Eye', bpy.data.cameras.new('Eye')); sc.collection.objects.link(cam); d = np.array([0, -np.cos(a), np.sin(a)]); cam.location = np.array([-0.15, -0.7, 0.35]) + d * 9; cam.rotation_euler = Vector(d.tolist()).to_track_quat('Z', 'Y').to_euler(); cam.data.angle = np.radians(zoom); sc.camera = cam

# ── to the game ──────────────────────────────────────────────────────────────
ORDER = ('thumb', 'index', 'middle', 'ring', 'pinky', 'wrist', 'root')
def lowest(pose):
    """The lowest point of the hand under its wrist, as it stands (hand units): it must not dip into the board."""
    rest, sk, R = skeleton(REST), skeleton(pose), roll(pose); out = []
    for p in PARTS:
        V = np.zeros_like(p['V'])
        for i, b in enumerate(BONES): V += p['W'][:, i:i + 1] * ((p['V'] - rest[b][0]) @ rest[b][1] @ sk[b][1].T + sk[b][0])
        out.append((V @ R.T)[:, 2].min())
    return min(out)
def export(path):
    """hand.bin: a JSON header (skeleton, both motions, one row of angles per key), then deflated planes like the eggs'."""
    c, fl, miss = tables(); row = lambda p: [round(float(v), 1) for f in ORDER for v in p[f]] + [round(float(lowest(p)), 3)]
    n = 0; P, N, Cc, G, B, W, F = [], [], [], [], [], [], []
    for p in PARTS:
        v = len(p['V']); F.append(p['F'] + n); n += v; P.append(p['V']); N.append(p['N']); Cc.append(np.column_stack([p['col'], p['ao']])); G.append(np.column_stack([np.full(v, 127 * p['gloss']), np.zeros(v), 255 * (1 - sstep(-0.90, -0.42, p['V'][:, 1])), np.zeros(v)])) # z: the arm fades out up the sleeve
        k = np.argsort(-p['W'], 1)[:, :4]; w = np.take_along_axis(p['W'], k, 1); q = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); q[:, 0] += 255 - q.sum(1); B.append(k); W.append(q)
    P, N, Cc, G, B, W, F = [np.vstack(a) for a in (P, N, Cc, G, B, W, F)]; k = float(np.abs(P).max()); r4 = lambda a: [round(float(v), 4) for v in np.asarray(a).ravel()]
    nail = lambda f: [round(FINGERS[f][2][2] * 0.62, 4), round((FINGERS[f][3][2] + FINGERS[f][3][3]) / 2, 4)]
    head = json.dumps(dict(v=n, f=len(F), scale=k, bones=len(BONES), rest=row(REST | {'root': (0, 0)})[:-3], fingers=[dict(o=r4(FINGERS[f][0]), r=r4(FINGERS[f][1]), l=r4(FINGERS[f][2])) for f in NAMES], nail=nail('middle'), yaw=round(yaw(), 2), hit=HIT, clip=CLIP, pull=[row(p) for p in c], flick=[row(p) for p in fl]), separators=(',', ':')).encode()
    raw = b''.join([np.round(P / k * 32767).astype('<i2').T.tobytes(), np.round(N * 127).astype('i1').T.tobytes(), np.round(np.clip(Cc, 0, 1) * 255).astype('u1').T.tobytes(), np.round(G).astype('u1').T.tobytes(), B.astype('u1').T.tobytes(), W.astype('u1').T.tobytes(), F.astype('<u2').tobytes()])
    open(path, 'wb').write(struct.pack('<I', len(head)) + head + zlib.compress(raw, 9)); print('HAND %d verts %d tris %.1f kB, thumb off the nail by %.3f' % (n, len(F), os.path.getsize(path) / 1024, miss), flush=True)

if __name__ == '__main__' and '--' in sys.argv:
    out = sys.argv[sys.argv.index('--') + 1]; os.makedirs(out, exist_ok=True); build(); animate(); export(os.path.join(out, 'hand.bin')); stage(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'hand.blend'), compress=True)
