// The helpers that set the table (setup.ts says how they move): models out of the kit's own shapes, the first three
// here, the others in helperModels.ts. One draw call for the one that is there, none when there is none.
import { CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix4, Mesh, Path, Quaternion, Shape, SphereGeometry, Vector2, Vector3, type BufferGeometry, type ShaderMaterial } from 'three'
import { SETUP_Z, type Parts, type Place, type SetupKind, type Spot } from '../setup'
import type { MoveKind } from '../setupMoves'
import { MODELS } from './helperModels'
import { Kit, mergeToy, type PartLook } from './kit'
import { MOVING } from './light'
import { toyMaterial } from './toy'

const PULP = '#b3a88f', PULP_LO = '#8c8371', BRASS = '#e8b13a', STEEL = '#8d98a3'
const lathe = (pts: [number, number][], seg: number): LatheGeometry => new LatheGeometry(pts.map(([a, b]) => new Vector2(Math.max(a, 1e-4), b)), seg)
/** A flat shape with round corners. */
const poly = (pts: [number, number][], r: number): Shape => {
  const s = new Shape(), n = pts.length
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i]!, [px, py] = pts[(i + n - 1) % n]!, [qx, qy] = pts[(i + 1) % n]!, a = Math.hypot(px - x, py - y), b = Math.hypot(qx - x, qy - y)
    if (i) s.lineTo(x + ((px - x) * r) / a, y + ((py - y) * r) / a); else s.moveTo(x + ((px - x) * r) / a, y + ((py - y) * r) / a)
    s.quadraticCurveTo(x, y, x + ((qx - x) * r) / b, y + ((qy - y) * r) / b)
  }
  s.closePath(); return s
}
const slab = (k: Kit, pts: [number, number][], r: number, h: number, y: number, c: string, gloss: number): void => { k.add(new ExtrudeGeometry(poly(pts.map(([x, z]) => [x, -z]), r), { depth: h, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 6 }), c, { at: [0, y, 0], turn: [-Math.PI / 2, 0, 0], gloss, foot: 0.8 }) }

/** Half of the torn egg box, on its edge: a stage's wall (props.ts), `L` long; `side` is the torn end. It stands within the wall's own thickness. */
export const cartonStrip = (k: Kit, L: number, side: number, place: (at: [number, number, number], turn?: [number, number, number]) => PartLook): void => {
  const look = (at: [number, number, number], foot = 0.45, turn?: [number, number, number]): PartLook => ({ ...place(at, turn), gloss: 0.08, foot }), n = Math.max(2, Math.round(L / 0.62))
  k.box(L, 0.5, 0.12, 0.05, PULP, look([0, 0.25, -0.05])).box(L, 0.09, 0.26, 0.04, PULP, look([0, 0.51, 0], 0.9))
  for (let i = 0; i < n; i++) k.add(new SphereGeometry(0.24, 16, 10), PULP, { ...look([(i - (n - 1) / 2) * (L / n), 0.25, 0]), scale: [1, 1, 0.62] })
  for (let i = 0; i < 4; i++) k.box(0.1, 0.11 + 0.05 * (i % 2), 0.07 + i * 0.03, 0, PULP_LO, look([side * (L / 2 + 0.01), 0.1 + i * 0.12, -0.02], 0.5, [0, 0, 0.5 + i]))
}

const BUILD: Record<Exclude<SetupKind, MoveKind>, () => Kit[]> = {
  // a triangle plate, a brass knob over every egg and a cup under it, on a striped arm that comes from the right
  pins: () => {
    const k = new Kit(), T: [number, number][] = [[-2.02, -1.84], [2.02, -1.84], [0, 1.83]], pins = [4, 3, 2, 1].flatMap((n, i) => Array.from({ length: n }, (_, j) => [(j - (n - 1) / 2) * 0.96, -3.2 + i * 0.84 - SETUP_Z.pins] as const)), zoom = (z: number): number => (z + 0.6) * 0.86 - 0.6
    slab(k, T, 0.34, 0.12, 0, '#f3e3c2', 0.4); slab(k, T.map(([x, z]) => [x * 0.88, (z + 0.6) * 0.88 - 0.6]), 0.28, 0.05, 0.16, '#1f7480', 0.55)
    for (const [x, z] of pins) k.turned([[0.2, 0], [0.2, 0.06], [0.13, 0.12], [0, 0.15]], BRASS, { at: [x * 0.86, 0.255, zoom(z)], metal: 0.7, gloss: 0.8 }, 14).add(new CylinderGeometry(0.07, 0.11, 0.24, 10), STEEL, { at: [x, -0.16, z], metal: 0.6, gloss: 0.7 })
    k.turned([[0.3, 0], [0.3, 0.16], [0.17, 0.22], [0.17, 0.8], [0.26, 0.86], [0.26, 1.02], [0, 1.08]], STEEL, { at: [0, 0.2, -0.6], metal: 0.6, gloss: 0.75 }, 20)
    for (let i = 0; i < 22; i++) k.box(0.77, 0.28, 0.36, 0, i % 2 ? '#d8392d' : '#f8ecd2', { at: [0.25 + i * 0.77, 1.07, -0.6], gloss: 0.5, foot: 0.7 })
    return [k]
  },
  // two rows of five cups, opening up, turned about its own middle; then the halves
  box: () => {
    const k = new Kit(), dy = -0.33
    const sh = poly([[-2.55, -1.08], [2.55, -1.08], [2.55, 1.08], [-2.55, 1.08]], 0.18)
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.95, z = (r - 0.5) * 0.9
      k.add(lathe([[0, 0], [0.24, 0], [0.29, 0.03], [0.41, 0.6], [0.43, 0.63]], 18), PULP, { at: [x, dy, z], gloss: 0.08, foot: 0.7 }).add(lathe([[0.42, 0.67], [0.38, 0.58], [0.25, 0.05], [0, 0.04]], 18), PULP_LO, { at: [x, dy, z], gloss: 0.05, foot: 0.45 })
      sh.holes.push(new Path().absarc(x, -z, 0.42, 0, Math.PI * 2, true) as Path)
    }
    k.add(new ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 9 }), PULP, { at: [0, dy + 0.61, 0], turn: [-Math.PI / 2, 0, 0], gloss: 0.08, foot: 0.9 })
    return [k, ...[1, -1].map((side) => { const h = new Kit(); cartonStrip(h, 1.9, side, (at, turn) => ({ at, turn })); return h })]
  },
  // four polished bars round nine pieces, brass at the corners (it lies on its side at stage 4)
  rack: () => {
    const k = new Kit(), X = 1.5, Z = 2.2, wood = (x: number, y: number, z: number): string => (Math.sin(x * 9 + Math.sin(z * 14) * 1.5 + y * 5) > 0.55 ? '#94502a' : '#7a3b1e'), tips: [number, number][] = [[0, -Z], [X, 0], [0, Z], [-X, 0]]
    tips.forEach((a, i) => { const b = tips[(i + 1) % 4]!; k.box(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5, 0.2, 0.05, wood, { at: [(a[0] + b[0]) / 2, 0.25, (a[1] + b[1]) / 2], turn: [0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0], gloss: 0.7, foot: 0.55 }).turned([[0.19, -0.01], [0.19, 0.51], [0.14, 0.57], [0, 0.59]], BRASS, { at: [a[0], 0, a[1]], metal: 0.7, gloss: 0.8 }, 16) })
    return [k]
  }
}

/** As many as the props' rig (props.ts): the same shader then serves both. */
export const BONES = 40
/** So many finished helpers are kept: this stage's and the ones before it. */
const KEEP = 3, GONE = new Matrix4().makeScale(0, 0, 0), P = new Vector3(), Q = new Quaternion(), S = new Vector3(), E = new Euler()
export class Helper {
  private bones = Array.from({ length: BONES }, () => new Matrix4()); private mat: ShaderMaterial = toyMaterial({ rig: this.bones }); private made = new Map<string, BufferGeometry>()
  readonly mesh = new Mesh<BufferGeometry, ShaderMaterial>(undefined, this.mat)
  constructor() { this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 8; this.mesh.layers.enable(MOVING) }
  /** Built once for a line-up, before it is needed: a model takes a few milliseconds. A part used many times is one model. */
  build(kind: SetupKind, line: readonly Spot[]): BufferGeometry {
    const key = kind in MODELS ? kind + line.map((e) => [e.x, e.z, e.r].map((v) => v.toFixed(2))).join() : kind, has = this.made.get(key); if (has) return has
    const kits = kind in MODELS ? MODELS[kind as MoveKind](line) : BUILD[kind as keyof typeof BUILD](), once = new Map<Kit, BufferGeometry>(); for (const k of kits) if (!once.has(k)) once.set(k, k.build())
    if (this.made.size >= KEEP) { const [old, geo] = this.made.entries().next().value!; if (geo !== this.mesh.geometry) { geo.dispose(); this.made.delete(old) } }
    const g = mergeToy(kits.map((k) => once.get(k)!), true); this.made.set(key, g); return g
  }
  show(kind: SetupKind, line: readonly Spot[], parts: Parts): void {
    this.mesh.visible = parts.some((p) => p && p.s > 0.01); if (!this.mesh.visible) return
    this.mesh.geometry = this.build(kind, line)
    for (let i = 0; i < BONES; i++) { const p: Place | null | undefined = parts[i]; if (p) this.bones[i]!.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.rx, p.ry, p.rz)), S.set(p.s * (p.sx ?? 1), p.s * (p.sy ?? 1), p.s)); else this.bones[i]!.copy(GONE) }
  }
  hide(): void { this.mesh.visible = false }
  dispose(): void { for (const g of this.made.values()) g.dispose(); this.mat.dispose() }
}
