// Small solid things on the 3D table, one instanced draw per kind while there is any of it: the bits that fly about (smoke
// balls, crumbs of shell, stars, sweat, notes) and everything a pull shows (toy arrow, beads, rings). All of them are
// lit and shadowed like the pieces. What is a sign wears an ink line, so it reads on a pale board and on a dark one.
import { BufferGeometry, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Euler, ExtrudeGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3, type Scene, type ShaderMaterial } from 'three'
import { Kit, mergeToy } from './kit'
import { MOVING } from './light'
import { rgb } from './marks'
import { toyMaterial } from './toy'

export type Toy = 'puff' | 'crumb' | 'star' | 'flame' | 'drop' | 'note' | 'bead' | 'cell' | 'arc' | 'chip' | 'head' | 'cone' | 'cross' | 'rod' | 'tick' | 'hoop'
const W = '#ffffff'
const outline = (pts: [number, number][], r: number): Shape => {
  const s = new Shape(), n = pts.length
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i]!, [px, py] = pts[(i + n - 1) % n]!, [qx, qy] = pts[(i + 1) % n]!, a = Math.hypot(px - x, py - y), b = Math.hypot(qx - x, qy - y)
    if (i) s.lineTo(x + ((px - x) * r) / a, y + ((py - y) * r) / a); else s.moveTo(x + ((px - x) * r) / a, y + ((py - y) * r) / a)
    s.quadraticCurveTo(x, y, x + ((qx - x) * r) / b, y + ((qy - y) * r) / b)
  }
  s.closePath(); return s
}
/** A flat outline (x along, y across) as a plate lying on the table, its middle at height 0. */
const plate = (pts: [number, number][], r: number, h: number, bevel = 0.03): BufferGeometry => new ExtrudeGeometry(outline(pts, r), { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 5 }).translate(0, 0, -h / 2).rotateX(-Math.PI / 2)
const BUILD: Record<Toy, (k: Kit) => void> = {
  puff: (k) => { k.add(new SphereGeometry(0.72, 18, 14), W, { gloss: 0.08, foot: 0.7 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.add(new SphereGeometry(0.42, 14, 10), W, { at: [Math.cos(a) * 0.55, 0.16 * Math.sin(i * 2.6), Math.sin(a) * 0.55], gloss: 0.08, foot: 0.7 }) } k.add(new SphereGeometry(0.4, 14, 10), W, { at: [0.08, 0.55, 0], gloss: 0.08 }) },
  crumb: (k) => { k.add(new ExtrudeGeometry(outline([[-0.9, -0.55], [0.2, -0.9], [0.95, -0.1], [0.35, 0.3], [0.5, 0.85], [-0.5, 0.6]], 0.06), { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }), W, { gloss: 0.4, foot: 0.8 }) },
  star: (k) => { k.add(plate(Array.from({ length: 10 }, (_, i): [number, number] => { const r = i % 2 ? 0.46 : 1, a = (i * Math.PI) / 5; return [Math.cos(a) * r, Math.sin(a) * r] }), 0.08, 0.16, 0.09).rotateX(Math.PI / 2), W, { gloss: 0.75, foot: 0.9 }) }, // (upright: its face to the viewer)
  flame: (k) => { k.add(plate(Array.from({ length: 16 }, (_, i): [number, number] => { const r = i % 2 ? 0.5 : i % 4 ? 0.8 : 1, a = (i * Math.PI) / 8; return [Math.cos(a) * r, Math.sin(a) * r] }), 0.03, 0.2, 0.1).rotateX(Math.PI / 2), W, { gloss: 1.95, foot: 1 }) },
  drop: (k) => { k.turned([[0, -0.72], [0.36, -0.62], [0.56, -0.36], [0.6, -0.08], [0.46, 0.28], [0.22, 0.68], [0.06, 1.02], [0, 1.1]], W, { gloss: 1, foot: 0.75 }, 20) },
  note: (k) => { const o = { gloss: 0.7, foot: 0.7 }; for (const s of [-1, 1]) k.add(new SphereGeometry(0.3, 16, 12), W, { ...o, at: [s * 0.45, -0.6 + s * 0.08, 0], scale: [1.15, 0.85, 0.7], turn: [0, 0, 0.35] }).add(new CylinderGeometry(0.07, 0.07, 1.2, 10), W, { ...o, at: [s * 0.45 + 0.26, 0.04 + s * 0.08, 0] }); k.box(1.02, 0.26, 0.16, 0.05, W, { ...o, at: [0.26, 0.62, 0], turn: [0, 0, 0.16] }) },
  bead: (k) => { k.add(new SphereGeometry(1, 18, 14), W, { gloss: 1.45, foot: 0.7 }) },
  cell: (k) => { k.box(0.1, 0.14, 0.13, 0.035, W, { gloss: 1.45, foot: 0.75 }) },
  // a third of a ring (radius 1) that turns: thicker in its middle, an arrow head at its end
  arc: (k) => { k.add(new TorusGeometry(1, 0.05, 10, 26, 1.25).rotateX(-Math.PI / 2), W, { gloss: 1.45, foot: 0.8 }).add(new ConeGeometry(0.13, 0.27, 14), W, { at: [Math.cos(1.33), 0, -Math.sin(1.33)], turn: [-Math.PI / 2, 0, -1.33 + 0.02], gloss: 1.45, foot: 0.8 }).add(new SphereGeometry(0.05, 10, 8), W, { at: [1, 0, 0], gloss: 1.45 }) },
  // one length of the arrow's shaft, pointed at both ends so that the next one fits into it
  chip: (k) => { k.add(plate([[-0.42, -0.5], [0.3, -0.5], [0.55, 0], [0.3, 0.5], [-0.42, 0.5], [-0.17, 0]], 0.06, 0.42, 0.06), W, { gloss: 1.45, foot: 0.72 }) },
  head: (k) => { k.add(plate([[-0.42, -0.95], [0.95, 0], [-0.42, 0.95], [-0.12, 0]], 0.13, 0.42, 0.07), W, { gloss: 1.45, foot: 0.72 }) },
  cone: (k) => { k.add(new ConeGeometry(0.62, 1.15, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI), W, { gloss: 1.45, foot: 0.85 }) },
  cross: (k) => { for (const s of [-1, 1]) k.box(2, 0.52, 0.46, 0.12, W, { turn: [0, 0, (s * Math.PI) / 4], gloss: 1.45, foot: 0.8 }) },
  rod: (k) => { k.add(new CylinderGeometry(0.5, 0.5, 1, 14).rotateZ(Math.PI / 2), W, { gloss: 1.45, foot: 0.7 }) },
  hoop: (k) => { k.add(new TorusGeometry(1, 0.036, 10, 56).rotateX(-Math.PI / 2), W, { gloss: 1.45, foot: 0.8 }) },
  tick: (k) => { k.add(plate([[-0.5, -0.42], [0.62, 0], [-0.5, 0.42]], 0.08, 0.26, 0.05), W, { gloss: 1.45, foot: 0.8 }) }
}
/** Signs: they wear ink, and glow a little (gloss over 1), so a shadow does not hide their colour. Those in front win against the pieces they reach across. */
const SIGNS: ReadonlySet<Toy> = new Set<Toy>(['bead', 'cell', 'arc', 'chip', 'head', 'cone', 'cross', 'rod', 'tick', 'hoop']), FRONT: ReadonlySet<Toy> = new Set<Toy>(['chip', 'head', 'cone', 'cross'])
/** The same shape once more, turned inside out: the shader blows it up a little and fills it with ink. */
const inked = (g: BufferGeometry): BufferGeometry => {
  const hull = g.clone(), ix = hull.index!, a = ix.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]!; a[i] = a[i + 1]!; a[i + 1] = t }
  return mergeToy([g, hull], true)
}
const CAP: Partial<Record<Toy, number>> = { cell: 220, bead: 160, puff: 120, crumb: 120, star: 110, flame: 80, tick: 200 }
const E = new Euler(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), M = new Matrix4()

class Kind {
  readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>; private col: InstancedBufferAttribute; private n = 0
  constructor(toy: Toy, private cap: number, lite: boolean) {
    const k = new Kit(); BUILD[toy](k); const one = k.build(), g = SIGNS.has(toy) ? inked(one) : mergeToy([one], true)
    this.col = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.col.setUsage(DynamicDrawUsage); g.setAttribute('iCol', this.col)
    this.mesh = new InstancedMesh(g, toyMaterial({ tinted: true, lite, front: FRONT.has(toy) ? 1.1 : 0 }), cap); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 11; this.mesh.visible = false; this.mesh.count = 0; this.mesh.layers.enable(MOVING)
  }
  begin(): void { this.n = 0 }
  put(m: Matrix4, c: [number, number, number]): void { if (this.n < this.cap) { this.mesh.setMatrixAt(this.n, m); this.col.setXYZW(this.n++, c[0], c[1], c[2], 1) } }
  end(): void {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (!this.n) return
    const m = this.mesh.instanceMatrix; m.clearUpdateRanges(); m.addUpdateRange(0, this.n * 16); m.needsUpdate = true; this.col.clearUpdateRanges(); this.col.addUpdateRange(0, this.n * 4); this.col.needsUpdate = true
  }
}
export class Toys {
  private kinds = new Map<Toy, Kind>()
  constructor(private scene: Scene, private lite: boolean) {}
  private kind(t: Toy): Kind { let k = this.kinds.get(t); if (!k) { k = new Kind(t, CAP[t] ?? 40, this.lite); this.kinds.set(t, k); this.scene.add(k.mesh) } return k }
  begin(): void { for (const k of this.kinds.values()) k.begin() }
  /** `size` in units, one number or per axis; `yaw` as the table's angles run (from +x towards +z). */
  add(t: Toy, x: number, y: number, z: number, size: number | [number, number, number], color: string, yaw = 0, pitch = 0, roll = 0): void {
    const s = typeof size === 'number' ? S.setScalar(size) : S.set(...size); if (s.x < 0.002 || s.y < 0.002) return
    this.kind(t).put(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, -yaw, roll, 'YXZ')), s), rgb(color))
  }
  end(): void { for (const k of this.kinds.values()) k.end() }
  /** Built and compiled before the first of them is needed. */
  warm(list: readonly Toy[] = Object.keys(BUILD) as Toy[]): void { for (const t of list) { const k = this.kind(t); k.mesh.visible = true } }
  dispose(): void { for (const k of this.kinds.values()) { k.mesh.geometry.dispose(); k.mesh.material.dispose(); k.mesh.dispose() } }
}
