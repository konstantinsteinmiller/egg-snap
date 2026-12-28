// The models of the helpers in setupMoves.ts (stages 1 and 5-30), out of the kit's own shapes. Each builder gives the
// parts in the order its `parts()` moves them; what an egg has of its own is built for the usual size and scaled there.
import { BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { crateSize, curtainSize, DECK, extent, FLOES, FOLDS, MIRROR_H, mirrorSize, onTrolley, quilt, RINGS, shards, type MoveKind, type Spot } from '../setupMoves'
import { Kit, shade, type PartLook } from './kit'
import { pigeonKits, pigeonWhole } from './places'

type P2 = [number, number]
type V3 = [number, number, number]
const { PI, sin, cos } = Math
const GOLD = '#e8b13a', STEEL = '#8d98a3', INK = '#2c2430', CREAM = '#f6ead2', RED = '#d8392d'
const polar = (n: number, f: (a: number, i: number) => void): void => { for (let i = 0; i < n; i++) f((i / n) * PI * 2, i) }
/** A flat shape with round corners. */
export const poly = (pts: P2[], r: number): Shape => {
  const s = new Shape(), n = pts.length
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i]!, [px, py] = pts[(i + n - 1) % n]!, [qx, qy] = pts[(i + 1) % n]!, a = Math.hypot(px - x, py - y), b = Math.hypot(qx - x, qy - y), ra = Math.min(r, a / 2), rb = Math.min(r, b / 2)
    if (i) s.lineTo(x + ((px - x) * ra) / a, y + ((py - y) * ra) / a); else s.moveTo(x + ((px - x) * ra) / a, y + ((py - y) * ra) / a)
    s.quadraticCurveTo(x, y, x + ((qx - x) * rb) / b, y + ((qy - y) * rb) / b)
  }
  s.closePath(); return s
}
/** Lies on the ground: corners (x, z), from `y` up `h`. */
const flat = (k: Kit, s: Shape, h: number, y: number, c: string, look: PartLook = {}, bevel = 0.03): Kit => k.add(new ExtrudeGeometry(s, { depth: Math.max(0.005, h - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 3 }), c, { ...look, at: [0, y + bevel, 0], turn: [-PI / 2, 0, 0] })
/** Stands upright: corners (x, y), `d` thick, its middle at z. */
const upright = (k: Kit, s: Shape, d: number, z: number, c: string, look: PartLook = {}, bevel = 0.02): Kit => k.add(new ExtrudeGeometry(s, { depth: Math.max(0.005, d - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 3 }), c, { ...look, at: [look.at?.[0] ?? 0, look.at?.[1] ?? 0, z - d / 2 + bevel] })
const ball = (k: Kit, r: number, c: string, at: V3, scale: V3 = [1, 1, 1], look: PartLook = {}, n = 16): Kit => k.add(new SphereGeometry(r, n, Math.max(6, Math.round(n * 0.7))), c, { gloss: 0.5, ...look, at, scale })
const rod = (k: Kit, r: number, h: number, c: string, at: V3, turn: V3 = [0, 0, 0], look: PartLook = {}, n = 12): Kit => k.add(new CylinderGeometry(r, r, h, n), c, { gloss: 0.5, ...look, at, turn })
const pill = (k: Kit, r: number, len: number, c: string, at: V3, turn: V3 = [0, 0, 0], look: PartLook = {}): Kit => k.add(new CapsuleGeometry(r, len, 3, 8), c, { gloss: 0.5, ...look, at, turn })
/** A star of five points, standing. */
const star = (R: number, r = R * 0.45): Shape => poly(Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? r : R, a = (i / 10) * PI * 2; return [sin(a) * q, cos(a) * q] as P2 }), R * 0.08)
/** The striped arm a machine hangs on: from (x, y, z) out of the picture on the right. */
const arm = (k: Kit, x: number, y: number, z: number, a = RED, b = '#f8ecd2'): void => { for (let i = 0; i < 20; i++) k.box(0.77, 0.28, 0.36, 0, i % 2 ? a : b, { at: [x + i * 0.77, y, z], gloss: 0.5, foot: 0.7 }) }
/** A skin over (u, v) in 0..1; `inside`: seen from the other side. */
const sheet = (f: (u: number, v: number) => V3, nu: number, nv: number, inside = false): BufferGeometry => {
  const g = new BufferGeometry(), p: number[] = [], idx: number[] = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv))
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (inside) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d) }
  g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
const kits = (n: number, f: (i: number) => void): void => { for (let i = 0; i < n; i++) f(i) }
/** One model for everybody, or one of a few in turn. */
const turns = <T>(list: readonly T[], line: readonly Spot[]): T[] => line.map((_, i) => list[i % list.length]!)

// ── What a single egg gets ──
const pad = (c: string, dot: string): Kit => { // a patch, stuffed and buttoned
  const k = new Kit(); k.box(0.575, 0.1, 0.52, 0.045, c, { gloss: 0.12, foot: 0.75 }); ball(k, 0.25, c, [0, 0.035, 0], [1, 0.22, 0.9], { gloss: 0.12, foot: 0.9 }, 10); ball(k, 0.035, dot, [0, 0.09, 0], [1, 0.6, 1], { gloss: 0.6 }, 6)
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(0.06, 0.012, 0.016, 0, CREAM, { at: [(i - 1.5) * 0.13, 0.056, s * 0.225], gloss: 0.1 })
  return k
}
const wood = (x: number, y: number, z: number): string => (sin(x * 9 + sin(z * 14) * 1.5 + y * 5) > 0.55 ? '#b0763f' : '#c98d4f')
const plank = (s: number): Kit => { // half of it; the broken end has teeth
  const k = new Kit(); k.box(1.72, 0.11, 0.74, 0.03, wood, { at: [s * 0.09, 0, 0], gloss: 0.3, foot: 0.6 })
  kits(5, (i) => { const L = 0.12 + 0.13 * ((i * 0.618) % 1); k.add(new CylinderGeometry(0.005, 0.07, L, 5), '#e6bd84', { at: [-s * (0.77 + L / 2), 0, (i - 2) * 0.14], turn: [0, 0, s * PI / 2], scale: [0.6, 1, 1], gloss: 0.1 }) })
  for (const z of [-0.24, 0.24]) k.add(new CylinderGeometry(0.035, 0.035, 0.03, 8), STEEL, { at: [s * 0.8, 0.065, z], metal: 0.6, gloss: 0.7 })
  return k
}
const slats = (k: Kit, w: number, h: number, at: (u: number, v: number, d: number) => V3, size: (w: number, h: number, d: number) => V3): void => { // a panel of a crate: boards on a dark back, battens round it, one across
  const b = (cw: number, ch: number, cd: number, u: number, v: number, d: number, c: string): void => { const [x, y, z] = size(cw, ch, cd); k.box(x, y, z, 0.012, c, { at: at(u, v, d), gloss: 0.22, foot: 0.65 }) }
  b(w - 0.06, h - 0.06, 0.02, 0, h / 2, 0, '#5d3a1f'); const n = Math.max(3, Math.round(h / 0.24)); kits(n, (i) => b(w - 0.02, h / n - 0.03, 0.045, 0, (h * (i + 0.5)) / n, 0.028, i % 2 ? '#c08a4d' : '#cf9a5a'))
  for (const s of [-1, 1]) b(0.13, h, 0.05, s * (w / 2 - 0.065), h / 2, 0.068, '#9a6532')
  const m = Math.round(w / 1.6); for (let i = 1; i < m; i++) b(0.11, h - 0.02, 0.05, -w / 2 + (w * i) / m, h / 2, 0.068, '#9a6532')
}
const wing = (): Kit => { // a goose's, spread along +x
  const k = new Kit(); ball(k, 0.2, '#fbf6ea', [0.2, 0, 0], [1.25, 0.28, 0.75], { gloss: 0.2, foot: 0.75 })
  kits(5, (i) => pill(k, 0.062, 0.3 - i * 0.025, i > 2 ? '#8f9aa3' : '#f4ecdc', [0.34 + i * 0.07, -0.01 - i * 0.004, 0.1 - i * 0.055], [0, -0.5 - i * 0.02 + (i - 2) * 0.24, PI / 2], { gloss: 0.15, foot: 0.8, scale: [0.42, 1, 1] })); return k
}
const batWing = (): Kit => {
  const k = new Kit(), s = new Shape(); s.moveTo(0, 0.12); s.quadraticCurveTo(0.3, 0.34, 0.74, 0.2); s.quadraticCurveTo(0.62, 0.06, 0.6, -0.12); s.quadraticCurveTo(0.5, -0.02, 0.4, -0.2); s.quadraticCurveTo(0.3, -0.06, 0.17, -0.2); s.quadraticCurveTo(0.12, -0.08, 0, -0.1); s.closePath()
  flat(k, s, 0.035, 0, '#51386f', { gloss: 0.35, foot: 0.85 }, 0.01)
  for (const [x, z, L, a] of [[0.36, -0.26, 0.72, -0.12], [0.5, -0.05, 0.36, 1.2], [0.36, -0.02, 0.36, 1.7]] as const) pill(k, 0.022, L, '#2e1d44', [x, 0.03, z], [0, a, PI / 2], { gloss: 0.5 })
  ball(k, 0.04, '#e9d9b0', [0.74, 0.04, -0.2], [1, 1, 1], { gloss: 0.6 }, 8); return k
}
const hole = (): Kit => { // a round hole with a steel rim, screwed on
  const k = new Kit(); k.add(new CylinderGeometry(0.47, 0.47, 0.016, 32), '#0d0812', { at: [0, 0.008, 0], gloss: 0, foot: 1 })
  k.turned([[0.6, 0], [0.585, 0.045], [0.49, 0.06], [0.455, 0.045], [0.45, 0]], '#97a3af', { metal: 0.6, gloss: 0.75 }, 32)
  polar(6, (a) => { const x = cos(a) * 0.52, z = sin(a) * 0.52; k.add(new CylinderGeometry(0.035, 0.035, 0.03, 8), GOLD, { at: [x, 0.06, z], metal: 0.7, gloss: 0.8 }).box(0.055, 0.008, 0.012, 0, INK, { at: [x, 0.078, z], turn: [0, a * 2.3, 0] }) }); return k
}
const jaw = (): Kit => { // one finger of the gripper, its joint at the origin
  const k = new Kit(); rod(k, 0.09, 0.2, STEEL, [0, 0, 0], [PI / 2, 0, 0], { metal: 0.6, gloss: 0.75 }); k.box(0.6, 0.12, 0.17, 0.04, '#e39a2f', { at: [0.24, -0.2, 0], turn: [0, 0, -0.75], gloss: 0.55, foot: 0.7 })
  rod(k, 0.075, 0.21, STEEL, [0.46, -0.42, 0], [PI / 2, 0, 0], { metal: 0.6, gloss: 0.75 }); k.box(0.11, 0.55, 0.17, 0.04, '#e39a2f', { at: [0.48, -0.68, 0], turn: [0, 0, -0.06], gloss: 0.55, foot: 0.7 }); k.box(0.13, 0.17, 0.2, 0.05, INK, { at: [0.42, -0.96, 0], turn: [0, 0, -0.5], gloss: 0.3 }); return k
}
const stone = (c: string): Kit => {
  const k = new Kit(), granite = (x: number, y: number, z: number): string => (sin(x * 61 + sin(z * 47) * 3) * sin(y * 71 + x * 33) > 0.45 ? '#6f7780' : '#8c959e')
  k.turned([[0, 0], [0.34, 0], [0.45, 0.06], [0.5, 0.16], [0.45, 0.27], [0.36, 0.33], [0, 0.34]], granite, { gloss: 0.7, foot: 0.55 }, 30).turned([[0.36, 0.33], [0.36, 0.38], [0.33, 0.415], [0, 0.42]], c, { gloss: 0.8, foot: 0.8 }, 30)
  k.torus(0.11, 0.035, c, { at: [0.36, 0.38, 0], turn: [0, 0, -0.5], gloss: 0.8 }, PI); return k
}
const half = (kind: 'snow' | 'gum', q: number, c: string): Kit => {
  const k = new Kit(), g = new SphereGeometry(0.56, 14, 16, q > 0 ? PI / 2 : -PI / 2, PI), p = g.attributes.position!
  if (kind === 'snow') { for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.abs(x) < 0.02 ? 1 : 1 + 0.05 * sin(x * 11 + 1) * sin(y * 13) * sin(z * 12 + 2); p.setXYZ(i, x * n, y * n, z * n) } g.computeVertexNormals() }
  k.add(g, kind === 'snow' ? (_x, y, z) => (sin(y * 17 + z * 9) > 0.86 ? '#d5e4f2' : '#f6faff') : (_x, y, z) => (Math.abs(sin(Math.atan2(y, z) * 3 + 1)) > 0.93 ? shade(c, 1.45) : c), { gloss: kind === 'snow' ? 0.12 : 0.95, foot: 0.6 })
  k.add(new CircleGeometry(0.55, 24), kind === 'snow' ? '#e3edf7' : shade(c, 1.4), { turn: [0, (-q * PI) / 2, 0], gloss: 0.2, foot: 0.85 }); return k
}
const cup = (top: boolean, c: string): Kit => {
  const k = new Kit(); k.add(new SphereGeometry(0.56, 22, 10, 0, PI * 2, top ? 0 : PI / 2, PI / 2), c, { gloss: 0.95, foot: top ? 0.8 : 0.6 }).turned(top ? [[0.55, -0.015], [0.59, 0], [0.59, 0.06], [0.55, 0.075]] : [[0.55, -0.075], [0.585, -0.06], [0.585, -0.02], [0.55, -0.005]], top ? shade(c, 0.8) : '#d9d2c4', { gloss: 0.8 }, 28)
  k.add(new CircleGeometry(0.54, 24), top ? shade(c, 0.6) : '#bfb7a8', { at: [0, top ? 0.004 : -0.004, 0], turn: [top ? PI / 2 : -PI / 2, 0, 0], gloss: 0.3, foot: 0.7 }); if (top) upright(k, star(0.13), 0.05, 0.53, '#fff6dc', { at: [0, 0.2, 0], gloss: 0.7 }, 0.012); return k
}
const cloche = (): Kit => {
  const k = new Kit(); k.turned([[0.6, 0], [0.62, 0.03], [0.58, 0.07], [0.555, 0.09], [0.55, 0.42], [0.47, 0.76], [0.3, 0.98], [0.1, 1.06], [0, 1.07]], '#c9d2dc', { metal: 0.95, gloss: 0.95, foot: 0.75 }, 34).turned([[0.565, 0.1], [0.585, 0.115], [0.565, 0.13]], GOLD, { metal: 0.8, gloss: 0.9 }, 34)
  k.turned([[0.09, 1.05], [0.05, 1.1], [0.05, 1.13], [0.1, 1.18], [0.09, 1.25], [0, 1.28]], GOLD, { metal: 0.8, gloss: 0.9 }, 16).turned([[0, 0.02], [0.57, 0.02]], '#59636d', { gloss: 0.3 }, 24); return k
}
const balloon = (c: string): Kit => {
  const k = new Kit(); rod(k, 0.011, 0.44, CREAM, [0, 0.21, 0], [0, 0, 0], {}, 6); k.turned([[0, 0.4], [0.06, 0.41], [0.02, 0.45], [0.12, 0.52], [0.25, 0.68], [0.31, 0.86], [0.27, 1.04], [0.15, 1.16], [0, 1.19]], c, { gloss: 0.98, foot: 0.65 }, 24); ball(k, 0.05, '#ffffff', [-0.13, 1.0, 0.2], [0.8, 1.5, 0.5], { gloss: 0.9 }, 10); return k
}
const jackBox = (c: string, d: string): Kit => {
  const k = new Kit(), w = 0.78, h = 0.6; for (const [x, z, a] of [[0, w / 2, 0], [0, -w / 2, PI], [w / 2, 0, PI / 2], [-w / 2, 0, -PI / 2]] as const) { k.box(w - 0.02, h, 0.05, 0, c, { at: [x, h / 2, z], turn: [0, a, 0], gloss: 0.6, foot: 0.6 }); if (z > 0.1) upright(k, star(0.2), 0.05, z + 0.035, d, { at: [0, h * 0.48, 0], gloss: 0.7 }, 0.015) }
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.1, h + 0.04, 0.1, 0, GOLD, { at: [(x * w) / 2, h / 2 + 0.01, (z * w) / 2], metal: 0.6, gloss: 0.8 })
  k.box(w - 0.06, 0.04, w - 0.06, 0, '#3a2230', { at: [0, 0.03, 0], gloss: 0.1 }); rod(k, 0.03, 0.2, STEEL, [w / 2 + 0.12, 0.3, 0], [0, 0, PI / 2], { metal: 0.6, gloss: 0.8 }); rod(k, 0.03, 0.18, STEEL, [w / 2 + 0.2, 0.38, 0], [0, 0, 0], { metal: 0.6, gloss: 0.8 }); ball(k, 0.055, d, [w / 2 + 0.2, 0.49, 0], [1, 1, 1], { gloss: 0.8 }, 10); return k
}
const jackLid = (c: string): Kit => { const k = new Kit(); k.box(0.86, 0.07, 0.86, 0.03, c, { gloss: 0.6, foot: 0.8 }); ball(k, 0.09, GOLD, [0, 0.06, 0], [1, 0.7, 1], { metal: 0.6, gloss: 0.8 }, 12); return k }
const spring = (): Kit => { const n = 3.5, pts = Array.from({ length: 36 }, (_, i) => { const u = i / 35, a = u * n * PI * 2; return new Vector3(cos(a) * 0.22, u * 0.52, sin(a) * 0.22) }), k = new Kit(); k.add(new TubeGeometry(new CatmullRomCurve3(pts), 42, 0.036, 5), '#c3ccd6', { metal: 0.85, gloss: 0.9, foot: 0.7 }).turned([[0, 0.5], [0.27, 0.5], [0.27, 0.55], [0, 0.56]], RED, { gloss: 0.7 }, 20); return k }
const COFFIN: P2[] = [[-0.3, 0], [0.3, 0], [0.46, 0.72], [0.4, 0.98], [0.24, 1.26], [-0.24, 1.26], [-0.4, 0.98], [-0.46, 0.72]]
const tomb = (): Kit => {
  const k = new Kit(); upright(k, poly(COFFIN, 0.08), 0.6, -0.04, '#c9973e', { metal: 0.35, gloss: 0.6, foot: 0.55 }); upright(k, poly(COFFIN.map(([x, y]) => [x * 0.84, 0.07 + y * 0.9] as P2), 0.07), 0.03, 0.28, '#24172a', { gloss: 0.05, foot: 0.7 }, 0.006)
  for (const y of [0.25, 0.55, 0.85]) upright(k, poly(COFFIN.map(([x, q]) => [x * 1.05, q] as P2).map(([x, q]) => [x, Math.max(y, Math.min(y + 0.09, q))] as P2).filter((p, i, a) => i === a.findIndex((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) < 0.01)), 0.005), 0.5, -0.07, '#2f6f9a', { gloss: 0.6 }, 0)
  return k
}
const tombLid = (): Kit => { // its foot at the origin; it falls onto its face
  const k = new Kit(); upright(k, poly(COFFIN, 0.08), 0.1, 0, '#dba848', { metal: 0.35, gloss: 0.65, foot: 0.6 })
  upright(k, poly([[-0.3, 0.72], [0.3, 0.72], [0.34, 1.0], [0.2, 1.2], [-0.2, 1.2], [-0.34, 1.0]], 0.09), 0.07, 0.075, '#2f6f9a', { gloss: 0.6 }); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box(0.05, 0.3, 0.03, 0, GOLD, { at: [s * (0.2 + i * 0.045), 0.86 + i * 0.02, 0.115], turn: [0, 0, -s * 0.15], metal: 0.5, gloss: 0.7 })
  ball(k, 0.185, '#f0c26a', [0, 0.95, 0.1], [0.92, 1.12, 0.55], { metal: 0.3, gloss: 0.6 }, 12); ball(k, 0.03, '#d99a35', [0, 0.92, 0.205], [0.8, 1.2, 0.8], { gloss: 0.5 }, 6); ball(k, 0.05, RED, [0, 1.17, 0.12], [0.8, 1, 0.6], { gloss: 0.9 }, 8)
  for (const s of [-1, 1]) { k.box(0.085, 0.022, 0.02, 0, INK, { at: [s * 0.075, 0.975, 0.19], turn: [0, s * 0.35, -s * 0.12], gloss: 0.6 }); k.box(0.1, 0.018, 0.02, 0, '#2f6f9a', { at: [s * 0.078, 1.025, 0.18], turn: [0, s * 0.35, -s * 0.15], gloss: 0.6 }); pill(k, 0.055, 0.26, '#2f6f9a', [s * 0.1, 0.56, 0.08], [0, 0, s * 1.15], { gloss: 0.6 }) } ball(k, 0.07, GOLD, [0, 0.62, 0.1], [1.2, 0.8, 0.6], { metal: 0.5, gloss: 0.8 }, 8)
  pill(k, 0.03, 0.13, '#2f6f9a', [0, 0.76, 0.13], [0, 0, 0], { gloss: 0.6 }); for (const y of [0.12, 0.25, 0.38]) k.box(0.5 + y * 0.35, 0.06, 0.04, 0, y === 0.25 ? RED : '#2f6f9a', { at: [0, y, 0.06], gloss: 0.6 }); return k
}
const glove = (): Kit => { // from above, fingers and thumb round the cap
  const k = new Kit(), W = '#fbf8f1'; ball(k, 0.27, W, [0, 0.36, 0], [1.05, 0.72, 0.95], { gloss: 0.25, foot: 0.75 })
  for (const [a, L, r] of [[-0.55, 0.26, 0.072], [-0.12, 0.3, 0.076], [0.32, 0.28, 0.074], [0.75, 0.22, 0.066], [2.7, 0.2, 0.084]] as const) { const x = sin(a), z = cos(a); pill(k, r, L * 0.55, W, [x * 0.27, 0.24, z * 0.27], [z * -0.5, 0, x * 0.5], { gloss: 0.25, foot: 0.8 }); pill(k, r * 0.95, L * 0.55, W, [x * 0.33, 0.05, z * 0.33], [z * 0.22, 0, -x * 0.22], { gloss: 0.25, foot: 0.8 }) }
  for (const x of [-0.08, 0, 0.08]) pill(k, 0.014, 0.14, '#cfc7b8', [x, 0.545, 0.03], [PI / 2, 0, 0], { gloss: 0.1 })
  k.turned([[0.19, 0.5], [0.25, 0.54], [0.26, 0.62], [0.2, 0.65]], W, { gloss: 0.3 }, 20).turned([[0.2, 0.63], [0.23, 0.66], [0.25, 1.1], [0, 1.12]], '#2a2433', { gloss: 0.4, foot: 0.8 }, 20); ball(k, 0.035, GOLD, [0.1, 0.72, 0.2], [1, 1, 1], { metal: 0.7, gloss: 0.9 }, 8); return k
}

// ── The big ones, cut to the line-up ──
const crate = (line: readonly Spot[]): Kit[] => {
  const { w, d, h } = crateSize(line), lid = new Kit(), n = Math.round(d / 0.32); lid.box(w + 0.02, 0.02, d + 0.02, 0, '#5d3a1f', { at: [0, 0.02, 0] }); kits(n, (i) => lid.box(w + 0.1, 0.05, (d + 0.1) / n - 0.03, 0.012, i % 2 ? '#c08a4d' : '#cf9a5a', { at: [0, 0.055, -(d + 0.1) / 2 + ((d + 0.1) * (i + 0.5)) / n], gloss: 0.22, foot: 0.7 })); for (const s of [-0.9, 0, 0.9]) lid.box(0.14, 0.05, d + 0.12, 0.012, '#9a6532', { at: [(s * w) / 2, 0.1, 0], gloss: 0.22 })
  const face = (z: number): Kit => { const k = new Kit(); slats(k, w, h, (u, v, q) => [u, v, z * q], (a, b, c) => [a, b, c]); if (z > 0) { k.add(new CylinderGeometry(0.3, 0.3, 0.02, 28), CREAM, { at: [0.75, h * 0.52, 0.062], turn: [PI / 2, 0, 0], scale: [0.8, 1, 1], gloss: 0.1, foot: 0.95 }); upright(k, poly([[0, 0.3], [0.24, 0.02], [0.09, 0.02], [0.09, -0.26], [-0.09, -0.26], [-0.09, 0.02], [-0.24, 0.02]], 0.03), 0.02, 0.063, '#8a2f22', { at: [-0.75, h * 0.52, 0], gloss: 0.1 }, 0.004) } return k }
  const side = (s: number): Kit => { const k = new Kit(); slats(k, d - 0.12, h, (u, v, q) => [s * q, v, u], (a, b, c) => [c, b, a]); return k }
  return [lid, face(1), face(-1), side(-1), side(1)]
}
const trolley = (line: readonly Spot[]): Kit[] => {
  const k = new Kit(), b = extent(onTrolley(line)), w = b.w + 0.2, d = b.d + 0.1; k.box(w, 0.1, d, 0.04, '#3f7f8c', { at: [0, 0.245, 0], gloss: 0.6, foot: 0.7 }); const n = Math.round(w / 0.3); kits(n, (i) => k.box(w / n, 0.13, 0.05, 0, i % 2 ? '#2c2430' : '#f1c232', { at: [-w / 2 + (w * (i + 0.5)) / n, 0.235, d / 2 + 0.02], gloss: 0.5 }))
  for (const s of [-1, 0, 1]) for (const z of [-1, 1]) { rod(k, 0.12, 0.09, INK, [s * (w / 2 - 0.3), 0.12, z * (d / 2 - 0.07)], [PI / 2, 0, 0], { gloss: 0.4 }, 18); rod(k, 0.055, 0.11, GOLD, [s * (w / 2 - 0.3), 0.12, z * (d / 2 - 0.07)], [PI / 2, 0, 0], { metal: 0.6, gloss: 0.8 }) }
  for (const z of [-1, 1]) rod(k, 0.035, 0.8, STEEL, [w / 2 + 0.1, 0.62, z * (d / 2 - 0.1)], [0, 0, -0.2], { metal: 0.7, gloss: 0.8 }); rod(k, 0.05, d - 0.05, RED, [w / 2 + 0.18, 1.01, 0], [PI / 2, 0, 0], { gloss: 0.6 }); return [k]
}
const gantry = (line: readonly Spot[]): Kit => {
  const k = new Kit(), b = extent(line), rows = [...new Set(line.map((e) => Math.round(e.z * 5) / 5))]
  for (const z of rows) { const xs = line.filter((e) => Math.abs(e.z - z) < 0.2).map((e) => e.x), a = Math.min(...xs) - 0.3, c = Math.max(...xs) + 0.3; k.box(c - a, 0.16, 0.26, 0.05, '#4c5a66', { at: [(a + c) / 2 - b.cx, 1.66, z - b.cz], gloss: 0.6, foot: 0.7 }) }
  for (const e of line) { rod(k, 0.1, 0.12, GOLD, [e.x - b.cx, 1.54, e.z - b.cz], [0, 0, 0], { metal: 0.7, gloss: 0.8 }); ball(k, 0.045, RED, [e.x - b.cx, 1.75, e.z - b.cz + 0.08], [1, 1, 1], { gloss: 0.9 }, 8) }
  k.box(0.3, 0.2, b.d - 0.4, 0.05, '#e39a2f', { at: [0, 1.84, 0], gloss: 0.6 }); k.box(1.0, 0.34, 0.6, 0.08, '#e39a2f', { at: [0, 1.95, 0], gloss: 0.6 }); arm(k, 0.6, 1.98, 0, '#2c2430', '#f1c232'); return k
}
const floes = (line: readonly Spot[]): Kit[] => {
  const b = extent(line), w = b.w + 0.45, d = b.d + 0.45, cut = Array.from({ length: FLOES + 1 }, (_, i) => { const x = -w / 2 + (w * i) / FLOES, j = i % FLOES ? 0.16 : 0.12; return [[x + j * sin(i * 5.1), -d / 2 + 0.1 * sin(i * 3.3)], [x - j * cos(i * 2.7), -d / 6], [x + j * sin(i * 7.9), d / 6], [x - j * sin(i * 4.3), d / 2 - 0.12 * Math.abs(cos(i * 2.9))]] as P2[] })
  return Array.from({ length: FLOES }, (_, i) => { const k = new Kit(), L = cut[i]!.map(([x, z]) => [x + 0.012, z] as P2), R = cut[i + 1]!.map(([x, z]) => [x - 0.012, z] as P2), pts = [...L, ...[...R].reverse()].map(([x, z]) => [x, -z] as P2).reverse(); flat(k, poly(pts, 0.05), 0.15, 0, '#7fbfe0', { gloss: 0.85, foot: 0.6 }, 0.03); flat(k, poly(pts.map(([x, y]) => [x * 0.985 + (x > 0 ? -0.0 : 0), y * 0.97] as P2), 0.06), 0.1, 0.14, '#eef8ff', { gloss: 0.5, foot: 0.9 }, 0.025); return k })
}
const ship = (line: readonly Spot[]): Kit[] => {
  const k = new Kit(), b = extent(line), L = Math.min(7.9, b.w + 1.5) / 2, B = b.d / 2 + 0.24, N = 12
  const rim = (o: number): P2[] => { const p: P2[] = []; for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const u = i / N, a = s ? 1 - u * 2 : -1 + u * 2, q = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), 7)), 0.6); p.push([a * (L - o), (s ? 1 : -1) * Math.max(0.02, q * (B - o))]) } return p }
  const ring = (o: number, i: number, h: number, y: number, c: string): void => { const s = poly(rim(o), 0.02); s.holes.push(new Path(poly(rim(i), 0.02).getPoints(2).reverse())); flat(k, s, h, y, c, { gloss: 0.35, foot: 0.6 }, 0.015) }
  ring(0.1, 0.22, 0.16, 0, '#6d3f22'); ring(0.05, 0.17, 0.17, 0.155, '#8a5430'); ring(0, 0.13, 0.17, 0.32, '#a56a3c'); ring(-0.04, 0.12, 0.07, 0.485, '#d9a35c'); flat(k, poly(rim(0.16), 0.02), 0.05, DECK - 0.1, '#c08d55', { gloss: 0.2, foot: 0.8 }, 0.01)
  const n = Math.floor((L * 2 - 1.6) / 0.72), C = ['#c8342b', '#e9b53c', '#2f7f92', '#efe3cb']; kits(n, (i) => { const x = (i - (n - 1) / 2) * 0.72, c = C[i % 4]!; k.add(new CylinderGeometry(0.25, 0.27, 0.06, 22), c, { at: [x, 0.33, B + 0.05], turn: [PI / 2, 0, 0], gloss: 0.6, foot: 0.75 }).add(new TorusGeometry(0.25, 0.028, 8, 24), STEEL, { at: [x, 0.33, B + 0.07], metal: 0.6, gloss: 0.8 }); ball(k, 0.07, GOLD, [x, 0.33, B + 0.09], [1, 1, 0.7], { metal: 0.7, gloss: 0.9 }, 12); k.box(0.36, 0.05, 0.03, 0, shade(c, i % 4 === 3 ? 0.55 : 1.5), { at: [x, 0.33, B + 0.083], turn: [0, 0, 0.8], gloss: 0.5 }) })
  const neck = new CatmullRomCurve3([[-L + 0.3, 0.25, 0], [-L - 0.05, 0.6, 0], [-L - 0.02, 1.0, 0], [-L - 0.22, 1.3, 0], [-L - 0.42, 1.28, 0]].map((p) => new Vector3(...(p as V3)))), D = '#a8412f'
  k.add(new TubeGeometry(neck, 20, 0.13, 10), D, { gloss: 0.5, foot: 0.7 }); ball(k, 0.2, D, [-L - 0.42, 1.32, 0], [1.2, 0.9, 0.9], { gloss: 0.5 }); ball(k, 0.13, shade(D, 1.2), [-L - 0.64, 1.25, 0], [1.2, 0.75, 0.95], { gloss: 0.5 })
  for (const s of [-1, 1]) { ball(k, 0.06, '#fff4d0', [-L - 0.46, 1.42, s * 0.14], [1, 1, 0.8], { gloss: 0.8 }, 10); ball(k, 0.03, INK, [-L - 0.5, 1.43, s * 0.18], [1, 1, 0.6], { gloss: 0.8 }, 8); k.add(new CylinderGeometry(0.005, 0.05, 0.24, 8), GOLD, { at: [-L - 0.3, 1.52, s * 0.1], turn: [s * 0.3, 0, -0.5], metal: 0.5, gloss: 0.7 }) }
  kits(4, (i) => k.add(new CylinderGeometry(0.004, 0.06, 0.16, 6), GOLD, { at: [[-L + 0.14, -L + 0.11, -L + 0.04, -L - 0.14][i]!, [0.62, 0.85, 1.12, 1.44][i]!, 0], turn: [0, 0, [-1.2, -1.45, -1.2, -0.5][i]!], gloss: 0.6 }))
  const tail = new CatmullRomCurve3([[L - 0.3, 0.25, 0], [L + 0.04, 0.6, 0], [L + 0.06, 0.95, 0], [L - 0.14, 1.12, 0], [L - 0.27, 0.98, 0], [L - 0.17, 0.88, 0]].map((p) => new Vector3(...(p as V3)))); k.add(new TubeGeometry(tail, 24, 0.09, 9), D, { gloss: 0.5, foot: 0.7 }); return [k]
}
const mould = (line: readonly Spot[]): Kit[] => {
  const k = new Kit(), b = extent(line), big = line.find((e) => e.r > 0.5), hx = (big?.x ?? b.cx) - b.cx, hz = (big?.z ?? b.cz) - b.cz, H = 1.2, hr = big ? big.r + 0.1 : 0.4, prof: P2[] = [[1, 0], [1.0, 0.1], [0.97, 0.5], [0.9, 0.82], [0.76, 1.0], [0.58, 1.0], [0.38, 0.92], [0.2, 0.68], [0.06, 0.55], [0, 0.35]]
  const at = (o: number) => (u: number, v: number): V3 => { const a = u * PI * 2, i = v * (prof.length - 1), j = Math.min(prof.length - 2, Math.floor(i)), f = i - j, q = prof[j]![0] + (prof[j + 1]![0] - prof[j]![0]) * f, y = prof[j]![1] + (prof[j + 1]![1] - prof[j]![1]) * f, flute = 1 + 0.05 * (Math.abs(cos(a * 9)) * 2 - 1) * Math.min(1, y * 3), ex = Math.sign(cos(a)) * Math.pow(Math.abs(cos(a)), 0.7) * (b.w / 2 + 0.22 - o) * flute, ez = Math.sign(sin(a)) * Math.pow(Math.abs(sin(a)), 0.7) * (b.d / 2 + 0.2 - o) * flute; return [(hx + cos(a) * hr) * (1 - q) + ex * q, y * H - o * 0.6, (hz + sin(a) * hr) * (1 - q) + ez * q] }
  k.add(sheet(at(0), 144, 18), '#f0925c', { metal: 0.8, gloss: 0.9, foot: 0.75 }).add(sheet(at(0.05), 60, 10, true), '#8a4a2c', { metal: 0.4, gloss: 0.5, foot: 0.6 })
  const lip = (u: number, v: number): V3 => { const p = at(-0.07)(u, 0.02), q = v * PI * 2; return [p[0] * (1 + 0.012 * cos(q)), 0.05 + 0.05 * sin(q), p[2] * (1 + 0.035 * cos(q))] }; k.add(sheet(lip, 96, 6, true), '#ffb07a', { metal: 0.8, gloss: 0.9 }); return [k]
}
const magnet = (): Kit[] => {
  const k = new Kit(), R = 0.62, r = 0.23, y = 2.55
  k.add(new TorusGeometry(R, r, 14, 18, PI / 2), RED, { at: [0, y, 0], gloss: 0.75, foot: 0.75 }).add(new TorusGeometry(R, r, 14, 18, PI / 2), '#2f6fc4', { at: [0, y, 0], turn: [0, 0, PI / 2], gloss: 0.75, foot: 0.75 })
  for (const s of [-1, 1]) { rod(k, r, 0.42, s > 0 ? RED : '#2f6fc4', [s * R, y - 0.21, 0], [0, 0, 0], { gloss: 0.75, foot: 0.8 }, 18); rod(k, r * 1.02, 0.24, '#dfe5ea', [s * R, y - 0.53, 0], [0, 0, 0], { metal: 0.8, gloss: 0.9 }, 18); for (const d of [-1, 0, 1]) { const h = new Shape(); h.moveTo(0, 0); h.lineTo(0.05, 0.1); h.lineTo(0.015, 0.09); h.lineTo(0.05, 0.22); h.lineTo(-0.05, 0.08); h.lineTo(-0.01, 0.09); h.closePath(); upright(k, h, 0.03, 0.1, '#ffd94a', { at: [s * R + d * 0.17, y - 0.92, 0], gloss: 0.6, foot: 1 }, 0.004) } }
  rod(k, 0.13, 0.34, STEEL, [0, y + R + r + 0.08, 0], [0, 0, 0], { metal: 0.7, gloss: 0.8 }); arm(k, 0.1, y + R + r + 0.3, 0); return [k]
}
const portal = (): Kit[] => {
  const r = new Kit(), s = new Kit(); r.torus(0.86, 0.12, '#8b4fd0', { gloss: 0.9, foot: 0.8 }).torus(0.86, 0.05, '#7ff0e4', { at: [0, 0, 0.1], gloss: 0.9, foot: 1 }).add(new CircleGeometry(0.8, 36), '#2a1050', { gloss: 0.2, foot: 1 }); polar(10, (a, i) => ball(r, 0.055, i % 2 ? '#ffd94a' : '#7ff0e4', [cos(a) * 0.98, sin(a) * 0.98, 0.03], [1, 1, 1], { gloss: 0.9 }, 8))
  for (const [n, c, z, w] of [[4, '#6a37b8', 0.03, 1], [4, '#5fd9d6', 0.06, 0.6]] as const) kits(n, (j) => { const p = new Shape(), a0 = (j / n) * PI * 2 + z * 9, pt = (u: number, e: number): P2 => { const q = u * 0.76, a = a0 + u * 2.6 + e * w * 0.42 * (1 - u * 0.4); return [cos(a) * q, sin(a) * q] }; p.moveTo(0, 0); for (let i = 1; i <= 14; i++) p.lineTo(...pt(i / 14, -0.5 * sin((i / 14) * PI))); for (let i = 14; i > 0; i--) p.lineTo(...pt(i / 14, 0.5 * sin((i / 14) * PI))); p.closePath(); upright(s, p, 0.02, z, c, { gloss: 0.7, foot: 1 }, 0) })
  return [r, s]
}
const hat = (): Kit[] => { // its opening up (+y); the move lays it on its side
  const k = new Kit(), C = '#4b3190'; k.turned([[0, -0.72], [0.6, -0.72], [0.66, -0.66], [0.62, 0.0], [0.68, 0.45], [0.75, 0.53], [1.02, 0.6], [1.1, 0.68], [1.03, 0.7], [0.72, 0.62], [0.6, 0.5]], C, { gloss: 0.4, foot: 0.7 }, 36).turned([[0.59, 0.52], [0.56, 0.1], [0, 0.05]], '#150b2c', { gloss: 0, foot: 1 }, 30)
  k.turned([[0.635, 0.15], [0.67, 0.17], [0.69, 0.38], [0.665, 0.4]], GOLD, { metal: 0.7, gloss: 0.85 }, 36); for (const [a, y, r] of [[0.2, -0.2, 0.15], [1.4, -0.42, 0.1], [2.4, -0.12, 0.13], [-0.9, -0.4, 0.12], [-1.9, -0.18, 0.1], [3.6, -0.45, 0.12]] as const) { k.add(new ExtrudeGeometry(star(r), { depth: 0.03, bevelEnabled: false }), '#ffdf6b', { at: [sin(a) * 0.63, y, cos(a) * 0.63], turn: [0, a, 0], gloss: 0.7, foot: 1 }) } return [k]
}
const ufo = (): Kit[] => {
  const k = new Kit(), r = new Kit(); k.turned([[0, -0.26], [0.42, -0.26], [0.5, -0.2], [0.95, -0.1], [1.3, 0.02], [1.33, 0.07], [1.28, 0.12], [0.8, 0.27], [0.56, 0.32], [0.5, 0.3]], '#aeb9c9', { metal: 0.8, gloss: 0.9, foot: 0.7 }, 40).turned([[0.55, 0.3], [0.52, 0.5], [0.38, 0.7], [0.18, 0.8], [0, 0.82]], '#9fe9f2', { gloss: 0.98, foot: 0.85 }, 28)
  ball(k, 0.14, '#6fcf5a', [0, 0.44, 0.44], [1, 1.1, 0.5], { gloss: 0.6 }); for (const s of [-1, 1]) ball(k, 0.045, INK, [s * 0.055, 0.47, 0.51], [0.9, 1.4, 0.5], { gloss: 0.9 }, 8); polar(12, (a, i) => ball(k, 0.085, ['#ffd94a', '#ff7a5a', '#7ff0e4'][i % 3]!, [cos(a) * 1.12, 0.17, sin(a) * 1.12], [1, 0.8, 1], { gloss: 0.95, foot: 1 }, 10)); k.turned([[0, -0.3], [0.36, -0.3], [0.42, -0.25]], '#d6fff3', { gloss: 0.5, foot: 1 }, 24)
  r.add(new TorusGeometry(0.62, 0.045, 8, 32), '#8df5d2', { turn: [PI / 2, 0, 0], gloss: 0.7, foot: 1 }); return [k, r, r, r, r]
}
const curtain = (line: readonly Spot[]): Kit[] => {
  const { w } = curtainSize(line), f = new Kit(), cell = w / FOLDS, H = 1.5; for (const s of [-1, 1]) { rod(f, 0.06, 1.78, GOLD, [s * (w / 2 + 0.14), 0.89, 0], [0, 0, 0], { metal: 0.7, gloss: 0.85 }, 14); f.turned([[0.24, 0], [0.24, 0.05], [0.1, 0.12], [0.06, 0.2]], GOLD, { at: [s * (w / 2 + 0.14), 0, 0], metal: 0.7, gloss: 0.85 }, 18); ball(f, 0.11, GOLD, [s * (w / 2 + 0.14), 1.86, 0], [1, 1, 1], { metal: 0.7, gloss: 0.9 }) } rod(f, 0.045, w + 0.4, GOLD, [0, 1.66, 0], [0, 0, PI / 2], { metal: 0.7, gloss: 0.85 })
  const fold = (c: string): Kit => { const k = new Kit(); k.add(new CylinderGeometry(cell * 0.52, cell * 0.6, H, 14, 3), c, { at: [0, 0.07 + H / 2, 0], scale: [1, 1, 0.62], gloss: 0.35, foot: 0.5 }).add(new CylinderGeometry(cell * 0.62, cell * 0.64, 0.09, 14), GOLD, { at: [0, 0.12, 0], scale: [1, 1, 0.66], metal: 0.5, gloss: 0.7 }).torus(0.07, 0.018, GOLD, { at: [0, 1.65, 0], turn: [0, PI / 2, 0], metal: 0.7, gloss: 0.8 }); return k }
  const a = fold('#b5202c'), b = fold('#9c1826'); return [f, ...Array.from({ length: FOLDS }, (_, i) => (i % 2 ? a : b))]
}
const mirror = (line: readonly Spot[]): Kit[] => {
  const { w } = mirrorSize(line), f = new Kit(), g = { metal: 0.7, gloss: 0.85, foot: 0.7 }; f.box(w + 0.32, 0.15, 0.2, 0.05, GOLD, { at: [0, 0.075, 0], ...g }).box(w + 0.32, 0.16, 0.2, 0.05, GOLD, { at: [0, 0.22 + MIRROR_H, 0], ...g }); for (const s of [-1, 1]) { f.box(0.16, MIRROR_H + 0.1, 0.18, 0.05, GOLD, { at: [s * (w / 2 + 0.08), 0.14 + MIRROR_H / 2, 0], ...g }); ball(f, 0.14, GOLD, [s * (w / 2 + 0.08), 0.42 + MIRROR_H, 0], [1, 1, 1], g); ball(f, 0.13, '#c8342b', [s * (w / 2 + 0.08), 0.14 + MIRROR_H / 2, 0.1], [0.7, 1, 0.5], { gloss: 0.95 }); f.box(0.14, 0.09, 0.62, 0.04, GOLD, { at: [s * (w / 2 - 0.3), 0.045, 0], ...g }) }
  kits(5, (i) => ball(f, 0.13 - Math.abs(i - 2) * 0.022, i === 2 ? '#c8342b' : GOLD, [(i - 2) * 0.2, 0.36 + MIRROR_H - Math.abs(i - 2) * 0.03, 0], [1, 1.2, 0.7], i === 2 ? { gloss: 0.95 } : g, 12))
  return [f, ...shards(w).map((q, i) => { const k = new Kit(); upright(k, poly(q.pts, 0.001), 0.05, 0, '#c6e4f2', { gloss: 0.98, foot: 1 }, 0); const h = new Shape(); h.moveTo(-0.12, -0.16); h.lineTo(-0.04, -0.16); h.lineTo(0.14, 0.16); h.lineTo(0.06, 0.16); h.closePath(); upright(k, h, 0.012, 0.03, '#ffffff', { gloss: 0.5, foot: 1 }, 0); return k })]
}
const whirl = (): Kit[] => Array.from({ length: RINGS }, (_, i) => { const k = new Kit(), c = ['#ffffff', '#cfe9fb', '#e8f5ff'][i % 3]!, n = 26, g = new TubeGeometry(new CatmullRomCurve3(Array.from({ length: n }, (_, j) => { const a = (j / (n - 1)) * 5.1; return new Vector3(cos(a), 0.12 * sin(a * 2 + i), sin(a)) })), 40, 0.1, 8); const p = g.attributes.position!; for (let v = 0; v < p.count; v++) { const u = Math.floor(v / 9) / 40, t = Math.sqrt(Math.max(0, sin(u * PI))), a = u * 5.1, x = cos(a), y = 0.12 * sin(a * 2 + i), z = sin(a); p.setXYZ(v, x + (p.getX(v) - x) * t, y + (p.getY(v) - y) * t, z + (p.getZ(v) - z) * t) } k.add(g, c, { gloss: 0.4, foot: 0.85 }); polar(5, (a, j) => ball(k, 0.05, '#ffffff', [cos(a + i) * 1.2, 0.1 * sin(j * 3), sin(a + i) * 1.2], [1, 1, 1], { gloss: 0.3 }, 8)); return k })
const BRIGHT = ['#e8574a', '#f1b83a', '#4aa7c9', '#7fbf5a'] as const, CANDY = ['#f0629a', '#ffb03a', '#6fc9b8', '#b27be0', '#f25c54'] as const

// ── The places: hen, ball return, toaster, ice machine (each from the right, its face that way it goes: -x) ──
const hen = (): Kit[] => {
  const b = new Kit(), W = '#fbf4e4', LO = '#e9d9ba'; ball(b, 0.56, W, [0, 0.86, 0], [1.12, 0.86, 0.92], { gloss: 0.25, foot: 0.65 }, 24); ball(b, 0.34, W, [-0.42, 1.12, 0], [0.8, 1, 0.8], { gloss: 0.25, foot: 0.8 })
  kits(5, (i) => pill(b, 0.075, 0.42, i % 2 ? LO : W, [0.6 + 0.05 * (2 - Math.abs(i - 2)), 1.16, (i - 2) * 0.12], [(i - 2) * 0.22, 0, -0.75], { gloss: 0.2, foot: 0.7 })); kits(9, (i) => ball(b, 0.12, i % 2 ? LO : W, [-0.1 + (i % 3) * 0.24, 0.6 + 0.02 * (i % 2), ((i - 4) / 4) * 0.4], [1.2, 0.6, 1], { gloss: 0.2 }, 8))
  const w = new Kit(); ball(w, 0.3, LO, [0, -0.06, 0], [1.25, 0.8, 0.3], { gloss: 0.2, foot: 0.7 }); kits(3, (i) => pill(w, 0.07, 0.22, W, [0.24 + i * 0.05, -0.02 - i * 0.11, 0], [0, 0, PI / 2 - 0.25], { gloss: 0.2, scale: [1, 1, 0.5] }))
  const l = new Kit(); rod(l, 0.035, 0.36, '#f0a53a', [0, -0.18, 0], [0, 0, 0], {}, 8); for (const [x, z] of [[-0.13, 0], [-0.1, 0.09], [-0.1, -0.09], [0.08, 0]] as const) pill(l, 0.026, 0.13, '#f0a53a', [x, -0.37, z], [0, -Math.atan2(z, x), PI / 2])
  const h = new Kit(); ball(h, 0.25, W, [0, 0.42, 0], [1, 1.05, 0.95], { gloss: 0.3, foot: 0.8 }, 20); ball(h, 0.2, W, [0.06, 0.16, 0], [0.95, 1.2, 0.95], { gloss: 0.25, foot: 0.8 }); h.turned([[0.075, 0], [0.05, 0.12], [0, 0.2]], '#f6a52a', { at: [-0.22, 0.42, 0], turn: [0, 0, PI / 2 + 0.1], gloss: 0.6 }, 12)
  kits(3, (i) => ball(h, 0.09, RED, [-0.1 + i * 0.1, 0.68 - Math.abs(i - 1) * 0.04, 0], [0.9, 1.25, 0.5], { gloss: 0.6 }, 12)); ball(h, 0.07, RED, [-0.2, 0.27, 0], [0.7, 1.3, 0.6], { gloss: 0.6 }, 10); for (const s of [-1, 1]) ball(h, 0.045, INK, [-0.15, 0.48, s * 0.165], [0.8, 1.2, 0.7], { gloss: 0.95, foot: 1 }, 10); return [b, w, w, l, l, h]
}
const ballReturn = (): Kit[] => {
  const k = new Kit(), r = new Kit(), TEAL = '#1f7480'; k.box(1.7, 0.14, 1.5, 0.06, '#3a2a22', { at: [0.1, 0.07, 0], gloss: 0.4 }).box(1.35, 1.05, 1.4, 0.26, TEAL, { at: [0.25, 0.6, 0], gloss: 0.8, foot: 0.6 }).box(1.4, 0.12, 1.44, 0.05, CREAM, { at: [0.25, 0.86, 0], gloss: 0.6 })
  k.add(new CircleGeometry(0.44, 32), '#140d14', { at: [-0.436, 0.56, 0], turn: [0, -PI / 2, 0], gloss: 0, foot: 1 }).torus(0.45, 0.07, GOLD, { at: [-0.44, 0.56, 0], turn: [0, PI / 2, 0], metal: 0.7, gloss: 0.85 }); flat(k, poly([[-0.98, -0.42], [-0.4, -0.5], [-0.4, 0.5], [-0.98, 0.42]], 0.08), 0.08, 0.13, '#8d98a3', { metal: 0.5, gloss: 0.8 })
  for (const s of [-1, 1]) upright(k, star(0.24), 0.05, s * 0.725, '#ffd94a', { at: [0.3, 0.5, 0], gloss: 0.7, foot: 1 }, 0.012); kits(3, (i) => ball(k, 0.2, ['#e2452e', '#3478c4', '#7a4fb0'][i]!, [0.62, 1.2, (i - 1) * 0.4], [1, 1, 1], { gloss: 0.98, foot: 0.6 }))
  rod(r, 0.1, 1.1, '#aab4bd', [0, 0, 0], [PI / 2, 0, 0], { metal: 0.6, gloss: 0.8 }); kits(4, (i) => r.box(0.215, 0.03, 0.9, 0.01, '#5c6670', { turn: [0, 0, (i * PI) / 4], gloss: 0.6 })); return [k, r]
}
const toaster = (): Kit[] => {
  const k = new Kit(), C = '#e2563c', v = new Kit(), t = new Kit(), s = new Shape(); k.box(2.1, 1.05, 1.15, 0.3, C, { at: [0, 0.66, 0], gloss: 0.92, foot: 0.55 }).box(2.16, 0.14, 1.2, 0.06, '#dfe5ea', { at: [0, 0.24, 0], metal: 0.8, gloss: 0.9 }).box(1.7, 0.05, 0.86, 0.02, '#dfe5ea', { at: [0, 1.185, 0], metal: 0.8, gloss: 0.9, foot: 1 })
  for (const z of [-0.2, 0.2]) k.box(1.4, 0.02, 0.2, 0, '#1a100c', { at: [0, 1.216, z], gloss: 0, foot: 1 }); for (const x of [-0.8, 0.8]) for (const z of [-0.42, 0.42]) rod(k, 0.11, 0.16, INK, [x, 0.08, z], [0, 0, 0], {}, 14); k.box(0.02, 0.62, 0.09, 0, INK, { at: [1.055, 0.72, 0], gloss: 0.1 })
  for (const z of [-1, 1]) { ball(k, 0.1, INK, [-0.3, 0.74, z * 0.57], [0.9, 1.3, 0.3], { gloss: 0.95 }, 14); ball(k, 0.1, INK, [0.3, 0.74, z * 0.57], [0.9, 1.3, 0.3], { gloss: 0.95 }, 14); k.torus(0.2, 0.035, INK, { at: [0, 0.6, z * 0.58], turn: [0, 0, PI], gloss: 0.6 }, PI) }
  v.box(0.24, 0.12, 0.42, 0.05, INK, { gloss: 0.7 }); s.moveTo(-0.38, 0); s.lineTo(0.38, 0); s.lineTo(0.36, 0.4); s.bezierCurveTo(0.48, 0.5, 0.42, 0.7, 0.24, 0.7); s.lineTo(-0.24, 0.7); s.bezierCurveTo(-0.42, 0.7, -0.48, 0.5, -0.36, 0.4); s.closePath(); upright(t, s, 0.12, 0, '#a8612a', { gloss: 0.15 }); t.box(0.6, 0.42, 0.135, 0.02, '#eebd74', { at: [0, 0.3, 0], gloss: 0.08, foot: 0.8 }); return [k, v, t, t]
}
const zamboni = (): Kit[] => {
  const k = new Kit(), w = new Kit(), l = new Kit(), B = '#3478c4', W = '#f7fbff'; k.box(2.3, 0.5, 1.2, 0.1, B, { at: [0, 0.52, 0], gloss: 0.8, foot: 0.6 }).box(1.35, 0.66, 1.16, 0.14, W, { at: [-0.42, 0.98, 0], gloss: 0.8, foot: 0.75 }).box(1.37, 0.12, 1.18, 0.03, '#e2452e', { at: [-0.42, 0.88, 0], gloss: 0.7 }).box(0.55, 0.3, 0.8, 0.08, INK, { at: [0.62, 0.86, 0], gloss: 0.4 }).box(0.14, 0.44, 0.76, 0.06, INK, { at: [0.92, 1.08, 0], gloss: 0.4 })
  k.box(0.46, 0.34, 1.36, 0.06, '#8d98a3', { at: [1.22, 0.22, 0], metal: 0.6, gloss: 0.8 }).box(0.1, 0.1, 1.42, 0.04, '#bfe6f7', { at: [1.44, 0.07, 0], gloss: 0.95, foot: 1 }).torus(0.16, 0.03, INK, { at: [0.3, 1.16, 0], turn: [0, PI / 2, 0.4], gloss: 0.5 }); rod(k, 0.03, 0.3, STEEL, [0.62, 1.36, 0], [0, 0, 0], { metal: 0.6 }); for (const s of [-1, 1]) ball(k, 0.1, '#fff2b0', [-1.13, 0.62, s * 0.4], [0.5, 1, 1], { gloss: 0.95, foot: 1 }, 12)
  w.add(new CylinderGeometry(0.27, 0.27, 0.2, 20), INK, { turn: [PI / 2, 0, 0], gloss: 0.3 }).add(new CylinderGeometry(0.13, 0.13, 0.215, 14), '#dfe5ea', { turn: [PI / 2, 0, 0], metal: 0.6, gloss: 0.8 }).box(0.2, 0.05, 0.22, 0, '#8d98a3', { gloss: 0.6 }); ball(l, 0.12, '#ff9a2a', [0, 0.04, 0], [1, 1, 1], { gloss: 0.98, foot: 1 }); l.box(0.02, 0.14, 0.2, 0, '#fff2b0', { at: [0.1, 0.05, 0], gloss: 0.9, foot: 1 }); return [k, w, w, w, w, l]
}

/** All parts of a helper for a line-up. */
export const MODELS: Readonly<Record<MoveKind, (line: readonly Spot[]) => Kit[]>> = {
  hen, balls: ballReturn, toaster, zamboni, pigeons: (line) => { const b = pigeonWhole(), [, l, r] = pigeonKits() as [Kit, Kit, Kit, Kit]; return line.slice(0, 13).flatMap(() => [b, r, l]) },
  quilt: (line) => { const { n, pads } = quilt(line), c = [pad('#c9473c', GOLD), pad('#f1dfb8', RED), pad('#3d8792', GOLD), pad('#e3a63a', CREAM)]; return pads.map((_, j) => c[((j % n) + Math.floor(j / n) * 3) % 4]!) },
  plank: () => [plank(-1), plank(1)], crate, trolley, floe: floes, ship, mould, magnet, portal, hat, ufo, curtain, mirror, whirl,
  holes: (line) => { const k = hole(); return line.map(() => k) }, geese: (line) => { const k = wing(); return line.flatMap(() => [k, k]) }, bats: (line) => { const k = batWing(); return line.flatMap(() => [k, k]) },
  claws: (line) => { const k = jaw(); return [gantry(line), ...line.flatMap(() => [k, k])] }, stones: (line) => turns([stone(RED), stone('#e9b53c'), stone('#2f7f92')], line),
  snow: (line) => { const a = half('snow', -1, ''), b = half('snow', 1, ''); return line.flatMap(() => [a, b]) }, gum: (line) => { const p = CANDY.map((c) => [half('gum', -1, c), half('gum', 1, c)]); return line.flatMap((_, i) => p[i % p.length]!) },
  capsule: (line) => { const low = cup(false, '#f4eee2'), top = BRIGHT.map((c) => cup(true, c)); return line.flatMap((_, i) => [low, top[i % top.length]!]) }, cloche: (line) => { const k = cloche(); return line.map(() => k) }, balloons: (line) => turns(CANDY.map(balloon), line),
  springs: (line) => { const s = spring(); return [...turns([jackBox('#c8342b', '#ffd94a'), jackBox('#2f7f92', '#ffe9a8'), jackBox('#7a4fb0', '#8df5d2')], line), ...turns([jackLid('#e5574a'), jackLid('#49a3b5'), jackLid('#9a70cf')], line), ...line.map(() => s)] },
  coffin: (line) => { const a = tomb(), b = tombLid(); return line.flatMap(() => [a, b]) }, gloves: (line) => { const k = glove(); return line.map(() => k) }
}
