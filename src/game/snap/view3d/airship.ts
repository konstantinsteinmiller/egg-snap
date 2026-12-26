// The Air Strike's toy airship, its bomb, and where it will drop.
import { Group, Mesh, SphereGeometry, type ShaderMaterial } from 'three'
import { AIRSTRIKE_BLAST, AIRSTRIKE_MARGIN, laneY, strikeBombFall, strikeX, strikeY } from '../sim/airstrike'
import type { BoardScene } from '../render/boardRenderer'
import { Kit } from './kit'
import { MOVING } from './light'
import { COLOR, M } from './marks'
import type { Frame } from './props'
import { toyMaterial } from './toy'

const LIFT = 1.25
export class Airship {
  readonly group = new Group()
  private ship = new Group(); private prop: Mesh; private bomb: Mesh; private mat: ShaderMaterial = toyMaterial()
  /** Where the pilot sits (world), while it flies. */
  pilot: { x: number; y: number; z: number; r: number } | null = null
  constructor() {
    const k = new Kit(), N = 9, L = 0.76, R = 0.33, rad = (x: number): number => R * Math.sqrt(Math.max(0, 1 - (x / L) ** 2)), along: [number, number, number] = [0, 0, -Math.PI / 2]
    // the hull: striped bands, each its own piece, so the stripes stay crisp
    for (let i = 0; i < N; i++) { const x0 = -L + (2 * L * i) / N, x1 = x0 + (2 * L) / N; k.turned(Array.from({ length: 6 }, (_, j): [number, number] => { const x = x0 + ((x1 - x0) * j) / 5; return [rad(x), x] }), i % 2 ? '#fff1d2' : '#d8442e', { at: [0, 0.34, 0], turn: along, gloss: 0.6, foot: 0.62 }, 36) }
    for (const x of [-0.25, 0.25]) k.torus(rad(x) + 0.006, 0.014, '#e8b13a', { at: [x, 0.34, 0], turn: [0, Math.PI / 2, 0], gloss: 0.8, metal: 0.7 })
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.box(0.28, 0.24, 0.035, 0.015, '#b5342a', { at: [-0.68, 0.34 + Math.cos(a) * 0.2, Math.sin(a) * 0.2], turn: [a, 0, 0], gloss: 0.5 })
    // the cockpit rides on top: seen from the player's seat a gondola would hide under the hull
    k.turned([[0.12, 0], [0.2, 0.03], [0.225, 0.13], [0.2, 0.15], [0.17, 0.13], [0, 0.08]], '#a2662e', { at: [0.04, 0.6, 0.03], scale: [1.2, 1, 1], gloss: 0.4 }).torus(0.212, 0.022, '#e8b13a', { at: [0.04, 0.745, 0.03], turn: [Math.PI / 2, 0, 0], scale: [1.2, 1, 1], gloss: 0.8, metal: 0.7 })
    const mesh = (kit: Kit): Mesh => { const m = new Mesh(kit.build(), this.mat); m.frustumCulled = false; m.layers.enable(MOVING); return m }
    const p = new Kit(); p.box(0.02, 0.36, 0.06, 0.008, '#fff1d2', { gloss: 0.6 }).box(0.02, 0.06, 0.36, 0.008, '#fff1d2', { gloss: 0.6 }).turned([[0, -0.03], [0.035, 0], [0, 0.05]], '#e8b13a', { turn: [0, 0, Math.PI / 2], gloss: 0.8 })
    this.prop = mesh(p); this.prop.position.set(-0.84, 0.34, 0); this.ship.add(mesh(k), this.prop)
    const b = new Kit(); b.add(new SphereGeometry(0.13, 20, 14), '#33303a', { gloss: 0.95, foot: 0.8 }).turned([[0, 0.1], [0.05, 0.1], [0.045, 0.17], [0, 0.17]], '#e8b13a', { gloss: 0.8, metal: 0.7, foot: 1 }, 14); this.bomb = mesh(b)
    this.group.add(this.ship, this.bomb); this.ship.visible = this.bomb.visible = false
  }
  update(s: BoardScene, f: Frame, flip: boolean): void {
    this.pilot = null; this.ship.visible = this.bomb.visible = false
    const U = s.units, st = s.strike, w = s.world
    let x: number, y: number, dir: 1 | -1, tilt: number
    if (st && w) { x = strikeX(st); y = strikeY(st, U); dir = st.path.dir; tilt = st.path.tilt }
    else if (s.flyby !== null && s.flyby !== undefined) { const L = Math.max(AIRSTRIKE_MARGIN, s.airMargin?.left ?? 0), R = Math.max(AIRSTRIKE_MARGIN, s.airMargin?.right ?? 0), lane = s.flybyLane ?? { y: U * 0.3, tilt: 0 }; x = -L + (U + L + R) * s.flyby; y = laneY(lane, x, U); dir = 1; tilt = lane.tilt }
    else return
    const over = x > 0 && x < U, X = f.X(x, y), Z = f.Z(x, y), bob = f.calm ? 0 : Math.sin(f.now * 3.1) * 0.05, d = flip ? -dir : dir
    this.ship.visible = true; this.ship.position.set(X, LIFT + bob, Z); this.ship.rotation.set(0, d > 0 ? 0 : Math.PI, Math.sin(f.now * 2.3) * 0.03 - (over ? Math.atan(tilt) * 0.4 : 0)); this.prop.rotation.x = f.now * 30
    this.pilot = { x: X + 0.04 * d, y: LIFT + bob + 0.6, z: Z + 0.03, r: 0.17 }
    if (over) f.floor.add(M.shadow, X, 0.014, Z, 0.72, 0.32, 0, '#1c0f08', 0.42, 0.35)
    const cloud = f.atlas.get('images/snap/el/fx/cloud.webp')
    for (let i = 0; i < 4; i++) { const u = (f.now * 1.6 + i / 4) % 1; f.over.sprite(cloud, X - d * (0.85 + u * 0.8), LIFT + 0.32 + 0.1 * Math.sin(i * 4 + u * 3), Z, 0.1 + u * 0.12, 0.07 + u * 0.08, 0, 0.75 * (1 - u)) }
    if (!st || !w) return
    if (!st.drop) { // the spot under the bay, and the piece it takes by itself at the latest
      const t = w.pucks.find((p) => p.id === st.path.autoId && p.alive && !p.falling)
      if (t) { f.floor.add(M.reticle, f.X(t.x, t.y), 0.03, f.Z(t.x, t.y), t.radius * 1.72, 0, 0, COLOR.amber, 1); f.over.add(M.point, f.X(t.x, t.y), t.radius * 3.5 + 0.06 + (f.calm ? 0 : 0.05 * Math.sin(f.now * 6)), f.Z(t.x, t.y), 0.13, 0, 0, COLOR.amber, 1, 0, 0, 0, 0, true) }
      if (over) f.floor.add(M.danger, X, 0.022, Z, AIRSTRIKE_BLAST, 0, 0, COLOR.bomb, 1, 0.35 + (f.calm ? 0 : 0.12 * Math.sin(f.now * 6)))
    }
    const fall = strikeBombFall(w, st)
    if (st.drop && fall !== null) { const bx = f.X(st.drop.x, st.drop.y), bz = f.Z(st.drop.x, st.drop.y); this.bomb.visible = true; this.bomb.position.set(bx, (LIFT - 0.1) * (1 - fall * fall) + 0.1, bz); this.bomb.rotation.set(fall * 2, 0, fall * 1.4); f.floor.add(M.danger, bx, 0.022, bz, AIRSTRIKE_BLAST, 0, 0, COLOR.ember, 1, fall) }
  }
  dispose(): void { for (const m of [...this.ship.children, this.bomb]) (m as Mesh).geometry.dispose(); this.mat.dispose() }
}
