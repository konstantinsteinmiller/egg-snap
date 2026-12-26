"""Models the things on the table (tools/blender/props.py): blender -b --python tools/blender/build_props.py -- --out DIR 1 2 …
Writes DIR/w<n>.egg (same planes as the eggs, no unwrap) and DIR/w<n>.blend."""
import sys, os, json, struct, zlib, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
import egglib as L
import props

args = sys.argv[sys.argv.index('--') + 1:]; out = args[args.index('--out') + 1]; ids = [int(a) for a in args if a.isdigit()] or list(props.WORLDS)
os.makedirs(out, exist_ok=True)
for w in ids:
    t = time.time(); s = props.Set(); props.WORLDS[w](s); s.bake(); n = 0; P, N, Cc, M, F = [], [], [], [], []
    for p in s.parts:
        v = len(p['V']); F.append(p['F'] + n); n += v; P.append(p['V']); N.append(p['N']); Cc.append(np.column_stack([p['col'], p['ao']])); g = 128 + 127 * p['glow'] if p['glow'] else 127 * p['gloss']; M.append(np.tile([g, 255 * p['metal'], 0, 0], (v, 1)))
    P, N, Cc, M, F = [np.vstack(a) for a in (P, N, Cc, M, F)]; P = P[:, [0, 2, 1]] * [1, 1, -1]; N = N[:, [0, 2, 1]] * [1, 1, -1]; k = float(np.abs(P).max())
    if n >= 65536: raise SystemExit('too many vertices')
    raw = b''.join([np.round(P / k * 32767).astype('<i2').T.tobytes(), np.round(N * 127).astype('i1').T.tobytes(), np.round(np.clip(Cc, 0, 1) * 255).astype('u1').T.tobytes(), np.round(np.clip(M, 0, 255)).astype('u1').T.tobytes(), np.full((2, n), 65535, '<u2').tobytes(), F.astype('<u2').tobytes()])
    head = json.dumps(dict(v=n, f=len(F), scale=k, rows=0, brow=0, pivots={}, top=float(P[:, 1].max()), wide=k), separators=(',', ':')).encode(); path = os.path.join(out, 'w%d.egg' % w)
    open(path, 'wb').write(struct.pack('<I', len(head)) + head + zlib.compress(raw, 9))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i, p in enumerate(s.parts):
        me = L.mesh_of(p['V'], p['F']); ob = bpy.data.objects.new('part%03d' % i, me); bpy.context.scene.collection.objects.link(ob); at = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); at.data.foreach_set('color_srgb', np.column_stack([p['col'], np.ones(len(p['V']))]).astype(np.float32).ravel())
        for poly in me.polygons: poly.use_smooth = True
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'w%d.blend' % w), compress=True)
    print('TABLE w%d %6d verts %6d tris %6.1f kB %5.1f s' % (w, n, len(F), os.path.getsize(path) / 1024, time.time() - t), flush=True)
