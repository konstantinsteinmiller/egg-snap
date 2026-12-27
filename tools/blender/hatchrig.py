"""The skeletons of the hatchlings (hatch-01 .. hatch-30): which part hangs on which bone, and where the joints are.

Bones, in this order: hips, chest, head; then every limb, `n` bones along its curve (shoulder .. hand, hip .. foot);
then the loose things (ears, tails, hats, a hula hoop). Every point hangs on two bones at most. The poses are made in
the game (src/game/snap/view3d/limbs.ts): hands and feet are given a place to be, the joints between follow.
Points are Blender's: x to the viewer's right, -y towards the viewer, z up.
"""
import numpy as np
from egglib import sstep, spline
M = lambda p: [(-x, y, z) for x, y, z in p]

def limb(kind, pts, parts, tips=(), n=4, tilt=0.0): return dict(kind=kind, pts=pts, parts=tuple(parts), tips=tuple(tips), n=n, tilt=tilt)
def both(kind, pts, parts, tips=(), **k): return [limb(kind, M(pts), parts, tips, **k), limb(kind, pts, parts, tips, **k)]
def legs(x, z, r=0.0): return both('leg', [(x, 0, z), (x + 0.01, 0, (z + 0.14) / 2), (x + 0.02, 0, 0.14)], ['legs'])
def loose(kind, parts, at, w=None): return dict(kind=kind, parts=tuple(parts) if parts else None, at=at, w=w)
def ears(x, z, parts=('ears',)): return [loose('ear', parts, (s * x, 0, z), lambda P, s=s: (P[:, 0] * s > 0) * sstep(x * 0.92, x * 1.25, np.abs(P[:, 0]))) for s in (-1, 1)]

R = {}
def rig(id, limbs=(), loose=(), chest=None, head=None, headw=None, stiff=1.0, low=()): R['hatch-' + id] = dict(limbs=list(limbs), loose=list(loose), chest=chest, head=head, headw=headw, stiff=stiff, low=tuple(low))

rig('01', both('arm', [(0.66, -0.12, 1.3), (0.72, -0.5, 1.02), (0.34, -0.76, 1.24)], ['arms'], ['fingers']) + both('leg', [(0.56, 0.0, 0.45), (0.8, -0.34, 0.42), (0.68, -0.58, 0.1)], ['thighs'], ['feet']))
rig('02', both('arm', [(0.52, 0, 1.36), (0.92, 0.02, 1.14), (0.66, -0.18, 0.94)], ['wings']) + both('leg', [(0.27, 0, 0.6), (0.285, -0.01, 0.35), (0.3, -0.02, 0.1)], ['legs'], ['feet']), [loose('lag', ['tuft'], (0, 0, 2.24), lambda P: sstep(2.24, 2.5, P[:, 2]))], head=(1.36, 1.6))
rig('03', both('arm', [(0.68, -0.2, 0.98), (0.78, 0.16, 0.95), (0.82, 0.62, 1.05)], ['wings']) + both('leg', [(0.28, 0, 0.42), (0.29, -0.01, 0.25), (0.3, -0.02, 0.08)], ['legs'], ['feet']), [loose('lag', ['tuft'], (0, 0, 2.26), lambda P: sstep(2.26, 2.45, P[:, 2])), loose('tail', ['body'], (0, 0.75, 1.0), lambda P: sstep(0.72, 0.98, P[:, 1]))], chest=(0.45, 0.9), head=(1.2, 1.5))
rig('04', both('arm', [(0.78, 0, 1.12), (1.12, -0.05, 0.98), (1.18, -0.14, 1.44)], ['arms']) + legs(0.3, 0.45), [loose('puff', ['steam'], (0, 0, 2.2))])
rig('05', [limb('arm', [(-0.76, 0, 1.4), (-1.14, 0.02, 1.2), (-0.76, -0.14, 0.98)], ['arm-hip']), limb('arm', [(0.74, 0, 1.72), (1.1, 0, 1.86), (1.15, 0, 2.4)], ['arm-up'])] + both('leg', [(0.28, 0, 0.8), (0.33, -0.02, 0.52), (0.36, -0.04, 0.26)], ['legs'], ['shoes']), stiff=0.15)
rig('06', [limb('arm', [(-0.86, 0, 1.4), (-1.1, -0.06, 1.24), (-1.2, -0.14, 1.55)], ['arms'], ['stick', 'parasol']), limb('arm', [(0.86, 0, 1.3), (1.12, -0.04, 1.02), (0.84, -0.16, 0.86)], ['arms']), limb('leg', [(-0.16, 0, 0.6), (-0.02, -0.24, 0.36), (-0.3, -0.36, 0.14)], ['legs']), limb('leg', [(0.2, 0, 0.62), (0.23, -0.01, 0.37), (0.26, -0.02, 0.14)], ['legs'])])
rig('07', both('arm', [(0.9, 0, 0.98), (1.02, -0.03, 0.94), (1.16, -0.05, 0.9)], ['wingtips']) + both('leg', [(0.4, 0, 0.7), (0.41, 0, 0.45), (0.42, 0, 0.2)], ['legs'], ['feet']), chest=(0.55, 0.62), head=(1.13, 1.17), stiff=0.6)
rig('08', both('arm', [(0.7, -0.14, 1.06), (0.62, -0.58, 0.88), (0.33, -0.76, 0.9)], ['arms']) + both('leg', [(0.34, -0.1, 0.36), (0.37, -0.28, 0.24), (0.38, -0.44, 0.1)], [], ['feet']) + [], ears(0.5, 1.98))
R['hatch-08']['limbs'][1]['tips'] += ('wrench',)
rig('09', [limb('cable', [(0.9, 0.3, 0.3), (1.36, -0.05, 0.05), (1.32, -0.76, 0.1)], ['cable'], n=5)], [loose('pop', ['toast', 'egg', 'crumbs'], (0, 0, 1.7)), loose('press', ['lever'], (1.0, -0.1, 1.28), lambda P: sstep(0.96, 1.0, P[:, 0]))], stiff=0.35)
rig('10', [limb('arm', [(-0.44, -0.08, 1.22), (-0.68, -0.22, 1.15), (-0.88, -0.34, 1.12)], ['arms'], ['spoon']), limb('arm', [(0.44, -0.08, 1.2), (0.6, -0.24, 1.1), (0.76, -0.38, 1.0)], ['arms'])] + both('leg', [(0.42, 0.0, 0.56), (0.48, -0.03, 0.36), (0.48, -0.12, 0.12)], ['legs'], ['claws']), [loose('tail', ['body', 'spikes'], (0, 0.36, 0.72), lambda P: sstep(0.38, 0.72, P[:, 1]) * sstep(1.3, 1.0, P[:, 2]))], chest=(0.4, 0.85), headw=lambda P: sstep(1.3, 1.58, P[:, 2] + 0.35 * np.clip(-P[:, 1] - 0.3, 0, 1)))
rig('11', both('arm', [(0.64, 0.02, 1.4), (0.78, 0.06, 1.0), (0.8, 0.14, 0.5)], ['wings']) + both('leg', [(0.26, -0.05, 0.34), (0.27, -0.14, 0.2), (0.28, -0.22, 0.07)], [], ['feet']), head=(1.36, 1.56))
rig('12', both('arm', [(0.5, 0, 1.36), (0.72, -0.22, 1.12), (0.3, -0.42, 1.16)], ['arms']) + both('leg', [(0.22, 0, 0.74), (0.22, 0, 0.42), (0.22, 0, 0.08)], ['sticks']), stiff=0.7)
rig('13', [limb('arm', [(-0.64, -0.06, 1.0), (-0.74, -0.46, 1.06), (-0.3, -0.68, 1.34)], ['arms']), limb('arm', [(0.64, 0, 1.02), (0.88, -0.04, 0.66), (0.86, -0.12, 0.44)], ['arms'])] + both('leg', [(0.33, 0, 0.42), (0.35, -0.05, 0.28), (0.36, -0.12, 0.15)], [], ['feet', 'claws']), [loose('tail', ['scarf'], (0.55, 0.2, 1.24), lambda P: sstep(0.62, 0.95, P[:, 0]))], head=(1.3, 1.55))
rig('14', [limb('arm', [(-0.36, -0.03, 1.3), (-0.6, -0.06, 1.2), (-0.86, -0.08, 1.0)], ['fins']), limb('arm', [(0.36, 0, 1.24), (0.66, -0.16, 1.16), (0.84, -0.24, 1.36)], ['fins'], ['brush', 'bristle'])], chest=(0.45, 0.95), head=(1.3, 1.65), low=('can', 'rim', 'water', 'lid'))
rig('15', both('arm', [(0.62, 0, 1.3), (0.94, -0.12, 1.24), (0.96, -0.3, 1.04)], ['arms']) + both('leg', [(0.33, 0, 0.42), (0.35, -0.05, 0.28), (0.36, -0.12, 0.17)], [], ['feet']), [loose('hoop', ['ring'], (0, 0, 0.86))] + ears(0.4, 2.2), head=(1.36, 1.6))
rig('16', [], [loose('shell', ['roll', 'ice', 'egg', 'egg-crack'], (-0.36, 0.12, 0.42))] + [loose('stalk', ['stalks', 'knobs', 'pupils'], (x, -0.3, 1.7), lambda P, s=s: (s * (P[:, 0] - 0.57) > 0) * sstep(1.7, 2.1, P[:, 2])) for s, x in ((-1, 0.4), (1, 0.74))], chest=(-9, -8), headw=lambda P: sstep(0.0, 0.8, P[:, 0] * 0.5 + (P[:, 2] - 0.55) * 0.8) * (P[:, 0] > -0.2))
rig('17', both('arm', [(0.94, 0, 1.22), (1.18, -0.04, 1.02), (1.16, -0.14, 0.76)], ['arms']) + legs(0.3, 0.52), stiff=0.8)
rig('18', [limb('arm', [(-0.72, 0, 1.0), (-1.0, -0.06, 1.12), (-1.24, -0.13, 1.24)], ['arms']), limb('arm', [(0.72, 0, 1.0), (1.02, -0.06, 0.86), (1.22, -0.13, 1.0)], ['arms'])] + legs(0.32, 0.5), [loose('lag', ['cherry', 'stem'], (0, 0, 1.72))], chest=(0.45, 0.95), head=(1.0, 1.7), stiff=1.5)
rig('19', both('arm', [(0.6, -0.12, 1.12), (0.56, -0.56, 1.0), (0.26, -0.76, 1.12)], ['arms'], ['hooves']) + both('leg', [(0.28, -0.08, 0.5), (0.28, -0.09, 0.32), (0.28, -0.1, 0.14)], ['legs'], ['hooves']), ears(0.46, 1.72), head=(1.3, 1.5))
R['hatch-19']['limbs'][1]['tips'] += ('floss',)
rig('20', legs(0.24, 0.5), [loose('cape', ['cape'], (0, 0.5, 0.78), lambda P: sstep(0.8, 0.3, P[:, 2]))], chest=(0.5, 1.0), head=(1.35, 1.9), stiff=1.2)
rig('21', both('leg', [(0.32, 0, 0.6), (0.36, -0.02, 0.42), (0.4, -0.05, 0.28)], ['legs'], ['boots']), [loose('fish', None, (0, -0.35, 1.24))], stiff=0.1)
rig('22', [limb('arm', [(-0.42, 0, 1.0), (-0.72, -0.04, 0.8), (-0.7, -0.11, 0.54)], ['arms']), limb('arm', [(0.42, 0, 1.0), (0.8, -0.06, 0.92), (0.87, -0.13, 1.24)], ['arms'])] + legs(0.17, 0.5) + both('wing', [(0.6, 0.02, 1.62), (0.86, 0, 1.68), (1.12, -0.02, 1.74)], ['hair'], n=3), stiff=0.6)
_t = lambda a: [(0.3 * np.sin(a), -0.3 * np.cos(a), 0.94), (0.72 * np.sin(a), -0.68 * np.cos(a), 0.26), (1.1 * np.sin(a + 0.2), -1.02 * np.cos(a + 0.2), 0.12)]
rig('23', both('arm', [(0.42, 0.04, 1.08), (1.02, -0.02, 1.08), (1.0, -0.1, 1.72)], ['arms'], ['forks']) + both('arm', [(0.4, -0.08, 0.92), (0.9, -0.16, 0.72), (1.22, -0.2, 0.98)], ['arms'], ['forks']) + [limb('leg', _t(a), ['legs'], n=3) for a in (-0.42, 0.42, -1.25, 1.25, -2.4, 2.4)], chest=(1.0, 1.3), head=(1.35, 1.7))
rig('24', both('arm', [(0.6, 0, 1.06), (1.0, -0.02, 1.08), (1.12, -0.04, 1.44)], ['arms']) + both('leg', [(0.28, 0, 0.5), (0.29, 0, 0.3), (0.3, 0, 0.14)], ['feet']), [loose('lag', ['flower', 'heart'], (0.2, 0, 2.16))])
rig('25', [limb('arm', [(-0.62, 0, 1.08), (-0.8, -0.06, 0.76), (-0.76, -0.13, 0.48)], ['arms']), limb('arm', [(0.6, 0, 1.12), (0.92, -0.14, 1.14), (0.46, -0.58, 1.44)], ['arms'])] + both('leg', [(0.28, 0, 0.44), (0.3, -0.01, 0.32), (0.32, -0.02, 0.2)], ['legs'], ['slippers', 'snouts', 'beads']), [loose('tail', ['nightcap', 'pompom'], (-0.2, 0, 2.28), lambda P: sstep(-0.2, -0.6, P[:, 0]))], head=(1.3, 1.55))
rig('26', [limb('arm', [(-0.44, 0, 1.1), (-0.78, -0.14, 0.9), (-0.86, -0.36, 0.86)], ['arms'], ['cane']), limb('arm', [(0.44, 0, 1.12), (0.84, 0, 0.98), (0.56, -0.24, 0.72)], ['arms'])], [loose('lag', ['beard'], (0, -0.5, 1.45), lambda P: sstep(1.4, 0.9, P[:, 2]))], chest=(0.3, 0.85), head=(1.0, 1.55))
rig('27', both('arm', [(0.36, 0, 1.46), (0.78, -0.03, 1.42), (1.18, -0.05, 1.34)], ['sleeves', 'drape']) + both('leg', [(0.24, 0, 0.66), (0.26, -0.01, 0.42), (0.28, -0.02, 0.14)], ['shins', 'socks']), [loose('cape', ['body'], (0, 0, 1.1), lambda P: sstep(1.1, 0.5, P[:, 2]))], chest=(1.05, 1.3), head=(1.4, 1.75))
rig('28', [], [loose('wheel', ['wheels', 'hubs'], (0, y, 0.24), lambda P, s=s: (P[:, 1] * s > 0) * 1.0) for y, s in ((-0.4, -1), (0.4, 1))] + [loose('jaw', ['jaw', 'inner', 'teeth'], (0, -0.25, 1.56))], chest=(0.86, 1.2), head=(1.25, 1.75))
rig('29', [limb('arm', [(-0.52, -0.1, 1.06), (-0.86, -0.1, 0.94), (-1.02, 0.06, 0.66)], ['arms']), limb('arm', [(0.52, -0.1, 1.06), (0.84, -0.2, 0.92), (1.07, -0.32, 1.16)], ['arms']), limb('leg', [(-0.14, 0, 0.56), (-0.34, 0.08, 0.36), (-0.62, 0.22, 0.36)], ['legs'], tilt=1.45), limb('leg', [(0.14, 0, 0.56), (0.36, -0.22, 0.42), (0.4, -0.2, 0.14)], ['legs'])], stiff=0.3)
rig('30', both('arm', [(0.74, 0, 1.1), (1.0, -0.06, 0.84), (0.95, -0.16, 0.56)], ['arms']) + legs(0.3, 0.42))

def curve(pts, n=33):
    """The limb's middle line: a bow through shoulder, elbow and hand (the same one as in limbs.ts)."""
    a, b, c = [np.array(p, float) for p in pts]; k = 2 * b - (a + c) / 2; t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 2 * a + 2 * t * (1 - t) * k + t * t * c
def along(P, pts):
    """How far along its curve each point is (0..1), and how far off."""
    c = curve(pts); best = np.full(len(P), 9.0); at = np.zeros(len(P))
    for i, (a, b) in enumerate(zip(c[:-1], c[1:])):
        ab = b - a; t = np.clip((P - a) @ ab / (ab @ ab + 1e-12), 0, 1); d = np.linalg.norm(P - a - ab * t[:, None], axis=1); m = d < best; best = np.where(m, d, best); at = np.where(m, (i + t) / (len(c) - 1), at)
    return at, best

FISH = ('body', 'rim', 'shine', 'legs', 'boots', 'egg', 'egg-crack', 'bubbles')   # the bowl; all the rest of hatch-21 is the fish in it
def weigh(id, parts):
    """Bones for every point of every part: `p['bones']` = (first, second, share of the second). Gives back the rig as the game reads it."""
    r = R[id]; body = np.vstack([p['V'] for p in parts if p['name'] in ('body', 'head', 'cream')]); lo, hi = float(body[:, 2].min()), float(body[:, 2].max()); H = hi - lo
    c0, c1 = r['chest'] or (lo + 0.1 * H, lo + 0.5 * H); h0, h1 = r['head'] or (max(c1, lo + 0.52 * H), lo + 0.84 * H); first = 3; at = []
    for l in r['limbs']: at.append(first); first += l['n']
    loose0 = first; bones = [[] for _ in range(loose0 + len(r['loose']))]
    for p in parts:
        V, n = p['V'], len(p['V']); z = V[:, 2]; wc = sstep(c0, c1, z); wh = r['headw'](V) if r['headw'] else sstep(h0, h1, z)
        a = np.where(wh > 0, 1.0, 0.0); b = np.where(wh > 0, 2.0, 1.0); w = np.where(wh > 0, wh, wc)
        if r['headw'] and r['chest'] and r['chest'][0] < -5: a = np.zeros(n); b = np.full(n, 2.0); w = wh
        if p['name'] in r['low']: a, b, w = np.zeros(n), np.zeros(n), np.zeros(n)
        mine = [(i, l) for i, l in enumerate(r['limbs']) if p['name'] in l['parts'] + l['tips']]
        if mine:
            s = [along(V, l['pts']) for _, l in mine]
            # (a hand or a foot goes with the limb whose end is nearest)
            d = np.array([np.linalg.norm(V - np.array(l['pts'][2]), axis=1) if p['name'] in l['tips'] else q[1] for (_, l), q in zip(mine, s)]); near = np.argmin(d, 0)
            for k, (i, l) in enumerate(mine):
                m = near == k; t = np.ones(n) if p['name'] in l['tips'] else s[k][0]
                if l['kind'] == 'leg' and id != 'hatch-23': t = np.where(np.linalg.norm(V - np.array(l['pts'][2]), axis=1) < 0.16 if l['tilt'] else z < l['pts'][2][2] + 0.03, 1.0, t)
                u = t * (l['n'] - 1); j = np.minimum(np.floor(u), l['n'] - 2); a = np.where(m, at[i] + j, a); b = np.where(m, at[i] + j + 1, b); f = u - j; w = np.where(m, f * f * (3 - 2 * f), w)
        for k, q in enumerate(r['loose']):
            if (p['name'] in q['parts']) if q['parts'] else (p['name'] not in FISH):
                s = q['w'](V) if q['w'] else np.ones(n); main = np.where(w > 0.5, b, a); m = s > 0; a = np.where(m, main, a); b = np.where(m, loose0 + k, b); w = np.where(m, s, w)
        w8 = np.round(np.clip(w, 0, 1) * 255); p['bones'] = np.column_stack([a, b, w8, np.zeros(n)])
        for i in range(len(bones)):
            m = ((a == i) & (w8 < 128)) | ((b == i) & (w8 >= 128))
            if m.any(): bones[i].append(V[m])
    # what can touch the ground: the outermost points of every bone, downwards and to the sides
    i = np.arange(26) + 0.5; ph = np.pi * (1 + 5 ** 0.5) * i; cz = 1 - 2 * i / 26; D = np.column_stack([np.sqrt(1 - cz * cz) * np.cos(ph), np.sqrt(1 - cz * cz) * np.sin(ph), cz]); low = []
    kinds = {loose0 + k: q['kind'] for k, q in enumerate(r['loose'])}
    for k, vs in enumerate(bones):
        if not vs or kinds.get(k) in ('hoop', 'puff', 'cape', 'fish'): continue
        W = np.vstack(vs)
        for v in sorted(set(int(x) for x in np.argmax(W @ D.T, 0))): low.append([k] + flip(W[v]))
    f = body if id != 'hatch-15' else np.vstack([body] + [p['V'] for p in parts if p['name'] == 'ring'])
    girth = []
    for k in range(12):
        z = 2.6 * (k + 0.5) / 12; m = np.abs(f[:, 2] - z) < 0.14; girth.append([round(float(np.abs(f[m, 0]).max()), 3), round(float(np.clip(-f[m, 1], 0, None).max()), 3)] if m.any() else [0, 0])
    mid = lambda k: [round(float((k[0] + k[1]) / 2), 3)]
    neck = h0 + (h1 - h0) * 0.4 if not r['headw'] else (1.42 if id == 'hatch-10' else 0.75)
    return dict(hips=round(lo + 0.1 * H, 3), chest=round(max(lo, c0 + (c1 - c0) * 0.4), 3), head=round(float(neck), 3), stiff=r['stiff'], limbs=[dict(k=l['kind'], n=l['n'], p=[flip(q) for q in l['pts']], **({'tilt': l['tilt']} if l['tilt'] else {})) for l in r['limbs']], loose=[dict(k=q['kind'], p=flip(q['at'])) for q in r['loose']], low=low, girth=girth)
def flip(v): return [round(float(v[0]), 3), round(float(v[2]), 3), round(float(-v[1]), 3)]
