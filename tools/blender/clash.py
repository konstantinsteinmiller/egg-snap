"""What runs into what on the eggs (nothing is sculpted, a minute at most):

    blender -b --factory-startup --python tools/blender/clash.py -- [ids…] [--pairs]

FACE  an eye, brow or mouth that a part of the costume swallows or hides from straight ahead (share of it).
PAIR  what a rival puts on (extra-*) against its costume (egg-w*): `sunk` is the share of the extra buried in the costume,
      `pierced` the share of a costume part that is inside the extra while the rest looks out. Fits are listed in src/game/snap/looks.ts.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import egglib as L
import eggs, hatchlings
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; ids = [a for a in args if a in eggs.EGGS]

class Dry(L.Egg):
    def __init__(self, id): super().__init__(id); self.f = {}
    def solid(self, name, f, paint, tris=0, h=0, **k): self.f[name] = f
    skin = solid
def dry(id): e = Dry(id); eggs.EGGS[id](e); return e
G = np.stack(np.meshgrid(np.arange(-1.7, 1.7, 0.04), np.arange(-1.7, 1.7, 0.04), np.arange(0.02, 3.2, 0.04), indexing='ij'), -1).reshape(-1, 3)
G = G[np.abs(L.egg(G)) < 0.45]; OUT = L.egg(G) > 0.02
FACE = {1: 'eye', 2: 'eye', 6: 'eye', 7: 'eye', 3: 'brow', 4: 'brow', 10: 'mouth', 11: 'mouth', 13: 'mouth'}
for id in [i for i in eggs.EGGS if i.startswith('egg') and (not ids or i in ids)]:
    e = dry(id); out = {}
    for p in e.parts:
        w = FACE.get(p['pid']); side = 'L' if p['pid'] in (1, 3, 6) else 'R' if p['pid'] in (2, 4, 7) else ''
        if not w or (w == 'brow' and not e.meta['browIdle']): continue
        V = p['V'][L.egg(p['V']) > 0]
        for n, f in e.f.items():
            if n in ('body', 'skin', 'base'): continue
            hid = np.zeros(len(V), bool)
            for t in np.arange(0.0, 0.5, 0.03): hid |= f(V - [0, t, 0]) < -0.004
            if hid.mean() > 0.02: k = (w + side, n); out[k] = max(out.get(k, 0), hid.mean())
    if out: print('FACE %-14s' % id, ', '.join('%s<%s %d%%' % (a, b, 100 * v) for (a, b), v in sorted(out.items(), key=lambda q: -q[1])), flush=True)
if '--pairs' in args:
    skin = lambda f: OUT & (np.abs(f(G)) < 0.022)
    X = {}
    for x in [i for i in eggs.EGGS if i.startswith('extra-')]:
        e = dry(x); fs = list(e.f.values()) or None; D = np.vstack([p['V'][p['V'] @ [0, 0, 1] > -9] for p in e.parts]) if e.parts else None
        F = np.minimum.reduce([f(G) for f in fs]) if fs else np.full(len(G), 9.0); X[x] = (F, OUT & (np.abs(F) < 0.022), D)
    for w in ['egg-w%d' % i for i in range(1, 7)]:
        e = dry(w); parts = {n: f for n, f in e.f.items() if n != 'body'}; val = {n: f(G) for n, f in parts.items()}; allf = np.minimum.reduce(list(val.values()))
        eyes = np.vstack([p['V'] for p in e.parts if p['pid'] in (1, 2)]); mouth = np.vstack([p['V'] for p in e.parts if p['pid'] == 11])
        for x, (F, S, D) in X.items():
            say = []; sunk = (allf[S] < -0.012).mean() if S.any() else 0
            if D is not None: sunk = max(sunk, max((f(D) < -0.004).mean() for f in parts.values()))
            if sunk > 0.02: say.append('sunk %d%%' % (100 * sunk))
            for n, v in val.items():
                s = OUT & (np.abs(v) < 0.022); q = (F[s] < -0.012).mean()
                if 0.01 < q < 0.97: say.append('%s pierced %d%%' % (n, 100 * q))
            f = dry(x).f
            if f:
                for n, V in (('eyes', eyes), ('mouth', mouth)):
                    V = V[L.egg(V) > 0]; q = np.minimum.reduce([g(V) for g in f.values()]); q = (q < -0.004).mean()
                    if q > 0.02: say.append('%s covered %d%%' % (n, 100 * q))
            print('PAIR %s %-14s %s' % (w, x, ', '.join(say) or 'fits'), flush=True)
