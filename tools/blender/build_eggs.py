"""Sculpt the eggs in Blender and export them for the game.

    node tools/blender/eggs.mjs [ids…]          build all (or some) eggs, in parallel
    blender -b --python tools/blender/build_eggs.py -- --out DIR id id …

Writes DIR/<id>.egg (geometry), DIR/<id>.png (painted unwrap) and DIR/<id>.blend (one object per part, to look at or edit).
"""
import sys, os, json, struct, zlib, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
import egglib as L
import eggs, hatchlings, hatchrig   # (hatchlings add theirs to eggs.EGGS)

args = sys.argv[sys.argv.index('--') + 1:]
out = args[args.index('--out') + 1]; ids = [a for i, a in enumerate(args) if a in eggs.EGGS] or list(eggs.EGGS)
os.makedirs(out, exist_ok=True)

def split_seam(p):
    """u jumps from 1 to 0 at the back: the triangles over the jump get vertices of their own."""
    V = p['V']; u = (np.arctan2(V[:, 0], -V[:, 1]) + np.pi) / (2 * np.pi); F = p['F'].copy(); extra = []; m = {}
    for t in range(len(F)):
        a = u[F[t]]
        if a.max() - a.min() > 0.5:
            for i in range(3):
                v = F[t, i]
                if u[v] < 0.5:
                    if v not in m: m[v] = len(V) + len(extra); extra.append(v)
                    F[t, i] = m[v]
    ix = np.r_[np.arange(len(V)), np.array(extra, int)]; uu = np.r_[u, u[np.array(extra, int)] + 1 if extra else []]
    return F, ix, uu

def export(e, path):
    rows = max(1, len(e.rows)); P, N, Cc, M, T, F, B = [], [], [], [], [], [], []; n = 0; rig = hatchrig.weigh(e.id, e.parts) if e.id in hatchrig.R else None
    for p in e.parts:
        f, ix = p['F'], np.arange(len(p['V'])); uv = np.full((len(ix), 2), -1.0)
        if p['row'] is not None:
            f, ix, u = split_seam(p); uv = np.column_stack([u, (p['row'] + np.clip(p['V'][ix, 2] / L.TEX_Z, 0.004, 0.996)) / rows])
        V = p['V'][ix]; F.append(f + n); n += len(V); P.append(V); N.append(p['N'][ix]); B.append(p['bones'][ix]) if rig else None; Cc.append(np.column_stack([p['col'][ix], p['ao'][ix]])); T.append(uv)
        g = 128 + 127 * p['glow'] if p['glow'] else 127 * p['gloss']; M.append(np.column_stack([np.full(len(V), g), np.full(len(V), 255 * p['metal']), 255 * p['sway'][ix], np.full(len(V), p['pid'])]))
    P, N, Cc, M, T, F = [np.vstack(a) for a in (P, N, Cc, M, T, F)]
    P = P[:, [0, 2, 1]] * [1, 1, -1]; N = N[:, [0, 2, 1]] * [1, 1, -1]   # Blender's Z up -> three's Y up, looking along +Z
    s = float(np.abs(P).max()); i16 = np.round(P / s * 32767).astype('<i2')
    # planes of like values deflate far better than whole vertices
    uv = np.where(T < 0, 65535, np.round(np.clip(T / [2, 1], 0, 1) * 65000)).astype('<u2')
    order = F.astype('<u2') if n < 65536 else None
    raw = b''.join([i16.T.tobytes(), np.round(N * 127).astype('i1').T.tobytes(), np.round(np.clip(Cc, 0, 1) * 255).astype('u1').T.tobytes(), np.round(np.clip(M, 0, 255)).astype('u1').T.tobytes(), uv.T.tobytes(), order.tobytes()] + ([np.vstack(B).astype('u1').T.tobytes()] if rig else []))   # (a hatchling's bones: first, second, share of the second, nothing)
    piv = {k: [v[0], v[2], -v[1]] for k, v in e.meta['pivots'].items()}
    head = json.dumps(dict(v=n, f=len(F), scale=s, rows=len(e.rows), brow=e.meta['browIdle'], pivots=piv, top=float(P[:, 1].max()), wide=float(np.abs(P[:, 0]).max()), **({'rig': rig} if rig else {})), separators=(',', ':')).encode()
    open(path, 'wb').write(struct.pack('<I', len(head)) + head + zlib.compress(raw, 9)); return n, len(F), os.path.getsize(path)

def save_png(a, path):
    h, w, _ = a.shape; img = bpy.data.images.new('t', w, h, alpha=False); img.colorspace_settings.name = 'sRGB'
    img.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1))], 2).astype(np.float32).ravel()); img.filepath_raw = path; img.file_format = 'PNG'; img.save(); return img

def to_blend(e, path, img):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for p in e.parts:
        me = L.mesh_of(p['V'], p['F']); ob = bpy.data.objects.new(p['name'], me); bpy.context.scene.collection.objects.link(ob)
        for poly in me.polygons: poly.use_smooth = True
        at = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); at.data.foreach_set('color_srgb', np.column_stack([p['col'], np.ones(len(p['V']))]).astype(np.float32).ravel())
        mat = bpy.data.materials.new(p['name']); mat.use_nodes = True; b = next(x for x in mat.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); a = mat.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; mat.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 1 - 0.8 * p['gloss']; b.inputs['Metallic'].default_value = p['metal']; me.materials.append(mat)
        for k in ('gloss', 'metal', 'glow', 'pid'): ob[k] = p[k]
        if p['pid'] in (11, 12, 13, 14): ob.hide_set(True); ob.hide_render = True
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)

for id in ids:
    t = time.time(); e = L.Egg(id)
    try: eggs.EGGS[id](e)
    except Exception as x:
        import traceback; traceback.print_exc(); print('EGG FAIL', id, x); continue
    e.bake_ao(); n, f, size = export(e, os.path.join(out, id + '.egg')); tex = e.texture() if L.LOD >= 1 else None   # (the light model wears the full one's painting)
    if tex is not None: save_png(tex, os.path.join(out, id + '.png'))
    if '--blend' in args: to_blend(e, os.path.join(out, id + '.blend'), None)
    print('EGG %-16s %5d verts %5d tris %6.1f kB %5.1f s' % (id, n, f, size / 1024, time.time() - t), flush=True)
