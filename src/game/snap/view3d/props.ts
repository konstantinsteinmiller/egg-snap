// The stage elements that stand up from the board, and the marks they wear.
// Shapes are built once per stage from the mechanic's own params (what blocks a
// piece is exactly what is drawn); each frame only moves them.
import { BufferGeometry, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, Vector3, type ShaderMaterial } from 'three'
import { ARM_THICKNESS, armLead } from '../mechanics/arm'
import { BUMPER_RADIUS, BUMPER_SQUASH_S } from '../mechanics/bumpers'
import { CRATE_BURST_S, CRATE_HP } from '../mechanics/crates'
import { CONVEYOR_WIDTH } from '../mechanics/conveyor'
import { CARD_K, wayOff, type GoalParams, type GoalState } from '../mechanics/goal'
import { ICE_GROW_S, turnsToRegrow, type IceWallState } from '../mechanics/iceWall'
import { MAGNET_CORE, MAGNET_FIELD, flipsNext, polarityOf } from '../mechanics/magnets'
import { GATE_HALF, GATE_SLIDE_S, PLATE_RADIUS } from '../mechanics/plates'
import { PORTAL_RADIUS } from '../mechanics/portals'
import { kingOf, turnsToSpawn } from '../mechanics/spawner'
import { RING_FALL_S, ringRects, turnsToFall, voidRects, type VoidRect, type VoidState } from '../mechanics/voids'
import { birdAt, targetOf, type PigeonState } from '../mechanics/pigeon'
import { WALL_THICKNESS } from '../mechanics/walls'
import { FRAME_UNITS } from '../physics'
import type { World } from '../sim/world'
import type { Atlas } from './atlas'
import { Kit, mergeToy, shade } from './kit'
import { MOVING } from './light'
import { COLOR, M, type Marks } from './marks'
import { bar, cog, COGS, friedEgg, golfFlag, MILL, millKits, NECK, netted, panHandle, pigeonKits, placeKit, WING, worthTwo } from './places'
import { SLAB } from './slab'
import { FRAME_UP, liveMechanics, type LiveMechanic } from './table'
import { toyMaterial } from './toy'

export interface Frame {
  /** Marks on the floor, and over everything. */
  floor: Marks; over: Marks; atlas: Atlas
  /** Render clock and sim clock (s). */
  now: number; sim: number
  /** Board units → world; a board angle as the marks take it. */
  X: (u: number, v: number) => number; Z: (u: number, v: number) => number; A: (a: number) => number
  calm: boolean
  /** On the table, seen from the camera: to its right, and towards it (unit). */
  rx: number; rz: number; tx: number; tz: number
}
type Update = (m: LiveMechanic, f: Frame) => void
interface Build { root: Group; U: number; still: Kit; mesh: (k: Kit, x: number, z: number, y?: number) => Mesh }

const WOOD = '#b9793a', WOOD_HI = '#e2ab66', STEEL = '#8d98a3', BRASS = '#e8b13a', SETS = ['#ffbf2e', '#35d3ea'] as const
const FLAVOUR = ['#f0578f', '#7fcf3a', '#ff9a2a', '#9a63ee'] as const
/** One colour per pair, as the swirls are painted: teal, orange (then the teal one tinted violet). */
const PORTAL = [['portal-a', '#5fcfbe', '#ffffff'], ['portal-b', '#f08a4a', '#ffffff'], ['portal-a', '#b58ae0', '#e8a8ff']] as const
const EL = (n: string): string => `images/snap/el/${n}.webp`
const grain = (a: string, b: string) => (x: number, y: number, z: number): string => (Math.sin(x * 9 + Math.sin(z * 14) * 1.5 + y * 5) > 0.55 ? b : a)
const pop = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2)
const list = <T>(m: LiveMechanic, k: string): T[] => (m.params[k] ?? []) as T[]

/** A bead's paintings: lit, and out (else the lit one, darkened). */
type Bead = readonly [on: string, off?: string]
export const BEAD = { frost: [EL('fx/frost-pip')], gummy: [EL('spawn-pip-on'), EL('spawn-pip-off')] } as const satisfies Record<string, Bead>
/** A row of beads over a spot, `left` of `total` turns to go: they fill turn by
 *  turn, or (`down`) go out one by one. */
export const pips = (f: Frame, x: number, y: number, z: number, left: number, total: number, color: string, down = false, bead: Bead | null = null): void => {
  const n = Math.min(6, total), due = left <= 1
  for (let i = 0; i < n; i++) { const on = down ? i < left : i < n - left; const s = due && !f.calm ? 1 + 0.12 * Math.sin(f.now * 7) : 1; const o = (i - (n - 1) / 2) * 0.225, X = x + o * f.rx, Z = z + o * f.rz, lit = on || (due && !down)
    if (bead && f.over.art(f.atlas.get(lit ? bead[0] : bead[1] ?? bead[0]), X, y, Z, 0.105 * s, 0, 1, true, lit || bead[1] ? '#ffffff' : '#7d6a5c')) continue
    f.over.add(M.pip, X, y, Z, 0.072 * s, 0.072 * s, 0, due ? COLOR.ember : color, 1, lit ? 1 : 0, 0, 0, 0, true)
  }
}
/** Painted arrows running along a lane. `run`: how far on, board units. */
const arrows = (f: Frame, path: string, x: number, z: number, hw: number, rot: number, run: number, gap: number, size: number, alpha = 1): void => {
  const uv = f.atlas.get(path), n = Math.max(1, Math.floor((hw * 2) / gap)), L = n * gap; if (!uv) return
  for (let i = 0; i < n; i++) { const d = ((i * gap + run) % L + L) % L - L / 2, a = Math.min(1, (L / 2 - Math.abs(d)) / (gap * 0.45)); f.floor.art(uv, x + Math.cos(rot) * d, 0.016, z + Math.sin(rot) * d, size, rot, a * alpha) }
}
const burst = (f: Frame, path: string, x: number, z: number, k: number, n: number, reach: number, size: number): void => {
  const uv = f.atlas.get(path); if (k <= 0 || k >= 1) return
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + i * 1.7, d = reach * (1 - (1 - k) ** 2) * (0.6 + 0.4 * Math.sin(i * 5.1)); f.over.sprite(uv, x + Math.cos(a) * d, 0.2 + Math.max(0, 1.5 * k * (1 - k) * (1.2 + Math.sin(i * 3.3))), z + Math.sin(a) * d, size, size, a + k * 5, 1 - k * k) }
}

const BUILD: Record<string, (m: LiveMechanic, b: Build) => Update | null> = {
  walls(m, b) {
    const T = (m.params.thickness as number | undefined) ?? WALL_THICKNESS, segs = list<number[]>(m, 'segments')
    for (const [ax, ay, bx, by] of segs) {
      if (bar(b.still, m.params.look as string | undefined, [ax!, ay!, bx!, by!], b.U)) continue
      const L = Math.hypot(bx! - ax!, by! - ay!), t = -Math.atan2(by! - ay!, bx! - ax!), at = (y: number): [number, number, number] => [(ax! + bx!) / 2 - b.U / 2, y, (ay! + by!) / 2 - b.U / 2]
      b.still.box(L, 0.36, T * 0.86, 0.07, grain(WOOD, shade(WOOD, 0.86)), { at: at(0.18), turn: [0, t, 0], gloss: 0.4 }).box(L + 0.02, 0.07, T, 0.03, WOOD_HI, { at: at(0.375), turn: [0, t, 0], gloss: 0.5, foot: 0.9 })
      for (const [x, y] of [[ax!, ay!], [bx!, by!]] as const) b.still.turned([[0, 0], [T / 2, 0], [T / 2, 0.42], [T * 0.4, 0.47], [0, 0.48]], shade(WOOD, 0.8), { at: [x - b.U / 2, 0, y - b.U / 2], gloss: 0.4 }).turned([[0, 0.47], [0.07, 0.47], [0.055, 0.52], [0, 0.54]], BRASS, { at: [x - b.U / 2, 0, y - b.U / 2], gloss: 0.8, metal: 0.8, foot: 1 }, 14)
    }
    return (_m, f) => { for (const [ax, ay, bx, by] of segs) { const x = (ax! + bx!) / 2, y = (ay! + by!) / 2; f.floor.add(M.boxShadow, f.X(x, y) + 0.09, 0.012, f.Z(x, y) + 0.07, Math.hypot(bx! - ax!, by! - ay!) / 2 + 0.26, T / 2 + 0.16, f.A(Math.atan2(by! - ay!, bx! - ax!)), '#1c0f08', 0.42, 0.14, 0.1) } }
  },
  bumpers(m, b) {
    const R = (m.params.radius as number | undefined) ?? BUMPER_RADIUS, posts = list<number[]>(m, 'posts')
    const tops = posts.map(([x, y]) => b.mesh(new Kit().turned([[0, 0], [R * 0.92, 0], [R * 0.95, 0.08], [R * 0.7, 0.12], [R * 0.64, 0.26]], '#6a4526', { gloss: 0.4 }).turned([[R * 0.6, 0.2], [R * 0.97, 0.21], [R, 0.24], [R, 0.29]], BRASS, { gloss: 0.8, metal: 0.6, foot: 0.75 }, 36).turned([[R, 0.29], [R * 0.985, 0.34], [R * 0.92, 0.4], [R * 0.8, 0.45], [R * 0.66, 0.485]], '#e2452e', { gloss: 0.9, foot: 0.85 }, 36).turned([[R * 0.66, 0.485], [R * 0.62, 0.505], [R * 0.4, 0.53], [0, 0.54]], '#fff4dc', { gloss: 0.7, foot: 0.95 }, 36), x! - b.U / 2, y! - b.U / 2))
    return (mm, f) => posts.forEach(([x, y], i) => {
      const k = (f.sim - ((mm.state as { hitAt: number[] }).hitAt[i] ?? -9)) / BUMPER_SQUASH_S, q = k >= 0 && k < 1.6 ? Math.sin(k * 7) * Math.exp(-k * 2.2) * 0.3 : 0
      tops[i]!.scale.set(1 + q * 0.7, 1 - q, 1 + q * 0.7); f.floor.add(M.shadow, f.X(x!, y!) + 0.08, 0.012, f.Z(x!, y!) + 0.08, R * 1.5, R * 1.35, 0, '#1c0f08', 0.5, 0.45)
      if (k >= 0 && k < 1.3) f.floor.art(f.atlas.get(EL('fx/hit-bump')), f.X(x!, y!), 0.02, f.Z(x!, y!), R * (1.35 + k * 1.1), i, 1 - k / 1.3)
    })
  },
  // rails stand on the frame, at the board's edge, or on the squares where the edge is a gutter
  rails(m, b) {
    const segs = list<number[]>(m, 'segments'), foot = (q: number[]): number => ([q[0]!, q[1]!].some((v, i) => q[i] === q[i + 2] && (v < 0 || v > b.U)) ? FRAME_UP - 0.03 : 0)
    for (const q of segs) bar(b.still, (m.params.look as string | undefined) ?? 'steel', q, b.U, foot(q))
    return (_m, f) => { for (const q of segs) { const [ax, ay, bx, by] = q as [number, number, number, number], x = (ax + bx) / 2, y = (ay + by) / 2, h = foot(q); f.floor.add(M.boxShadow, f.X(x, y) + 0.07, h ? FRAME_UP + 0.012 : 0.012, f.Z(x, y) + 0.05, Math.hypot(bx - ax, by - ay) / 2 + 0.22, 0.24, f.A(Math.atan2(by - ay, bx - ax)), '#1c0f08', 0.36, 0.13, 0.1) } }
  },
  // the goal of the pitch: a net behind the mouth, "×2" over it; whoever is sent off sees the red card
  goal(m, b) {
    const { from, to } = m.params as unknown as GoalParams, x = (from + to) / 2 - b.U / 2, z = b.U / 2 + 0.17, H = 0.9; netted(b.still, x, (to - from) / 2 - 0.1, z, H, '#f7fbff', '#e8eef2'); b.still.box(0.06, 0.3, 0.06, 0.01, '#e8eef2', { at: [x, H + 0.18, -z], gloss: 0.6 })
    const sign = b.mesh(worthTwo(), x, -z, H + 0.7), cards = [0, 1].map(() => b.mesh(new Kit().box(0.34, 0.48, 0.04, 0.03, '#e02b20', { gloss: 0.7, foot: 0.95 }).box(0.3, 0.44, 0.05, 0.02, '#ff4a3a', { gloss: 0.7, foot: 0.95 }), 0, 0))
    return (mm, f) => {
      const s = mm.state as GoalState, t = f.sim - s.scoredAt, k = t >= 0 && t < 1.2 ? Math.exp(-t * 3) * Math.abs(Math.sin(t * 9)) : 0, off = mm.world.pucks.filter((p) => p.sentOff && p.falling && p.fallT < CARD_K)
      sign.scale.setScalar(1 + 0.6 * k); sign.position.y = H + 0.7 + 0.3 * k; sign.rotation.y = f.calm ? 0 : 0.12 * Math.sin(f.now * 1.3)
      if (t >= 0 && t < 0.8) burst(f, 'images/snap/el/fx/bubble.webp', f.X(from + (to - from) / 2, 0), f.Z(0, -0.5), t / 0.8, 10, 1.1, 0.1)
      cards.forEach((c, i) => { const p = off[i]; c.visible = !!p; if (!p) return; const u = pop(Math.min(1, p.fallT / 0.14)); c.position.set(p.x - b.U / 2 + 0.1, wayOff(p, b.U).h + p.radius * TALL_EGG + 0.42, p.y - b.U / 2 + 0.1); c.rotation.z = f.calm ? 0 : 0.14 * Math.sin(p.fallT * 30); c.scale.setScalar(Math.max(0.01, u)) })
    }
  },
  // a mini golf hole: its flag, lifted out of the way of whatever rolls there; and the windmill, once
  // a frying pan: its handle, oil that bubbles, and the egg it got
  holes(m, b) {
    if (m.params.look === 'cup') {
      const cups = list<[number, number, number]>(m, 'holes'), LOW = -0.24, up = cups.map(() => 0), flags = cups.map(([x, y], i) => b.mesh(golfFlag(['#e2452e', '#ffc93c', '#3478c4', '#f0578f'][i % 4]!), x - b.U / 2, y - b.U / 2, LOW))
      let sails: Mesh | null = null; if (m.world.place === 'golf') { const [t, s] = millKits(); b.mesh(t, MILL.x, MILL.z); sails = b.mesh(s, MILL.x, MILL.z + MILL.out + 0.05, MILL.hub) }
      return (mm, f) => { cups.forEach(([x, y, r], i) => {
        const near = mm.world.pucks.some((p) => p.alive && (p.holed ? p.falling : Math.hypot(p.vx, p.vy) > 0.4) && Math.hypot(p.x - x, p.y - y) < r + 1.1); up[i]! += ((near ? 1 : 0) - up[i]!) * (near ? 0.3 : 0.08)
        const g = flags[i]!; g.position.y = LOW + 1.25 * up[i]!; g.rotation.y = f.calm ? 0.15 : 0.15 + 0.16 * Math.sin(f.now * 2.1 + i * 2); g.rotation.z = f.calm ? 0 : 0.02 * Math.sin(f.now * 2.7 + i)
        f.floor.add(M.shadow, f.X(x, y) + 0.32, 0.012, f.Z(x, y) + r + 0.16, 0.26, 0.12, 0, '#0c2a26', 0.35 * (1 - 0.6 * up[i]!), 0.5)
      }); if (sails) sails.rotation.z = f.calm ? 0.4 : -f.now * 0.9 }
    }
    if (m.params.look !== 'pan') return null
    const pans = list<[number, number, number]>(m, 'holes'), done = pans.map(([x, y, r]) => { panHandle(b.still, x - b.U / 2, y - b.U / 2, r); return b.mesh(friedEgg(r * 0.9), x - b.U / 2, y - b.U / 2, -SLAB + 0.17) }), hot = pans.map(() => -9); let of: World | null = null
    return (mm, f) => {
      if (of !== mm.world) { of = mm.world; hot.fill(-9) }
      pans.forEach(([x, y, r], i) => {
        if (mm.world.pucks.some((p) => p.falling && p.holed && p.fallT > 0.45 && Math.hypot(p.x - x, p.y - y) < r + 0.3) && f.sim - hot[i]! > 1) hot[i] = f.sim
        const t = f.sim - hot[i]!, egg = done[i]!, X = f.X(x, y), Z = f.Z(x, y); egg.visible = hot[i]! > -9; const k = Math.min(1, t / 0.25); egg.scale.set(0.3 + 0.7 * k, 1 + 0.5 * Math.sin(k * 3.1), 0.3 + 0.7 * k)
        for (let j = 0; j < 6; j++) { const u = f.calm ? 0.5 : (f.now * (t < 2 ? 2.2 : 0.8) + j * 0.31) % 1, a = j * 2.4 + Math.floor(f.now * 0.8 + j * 0.31) * 1.7, q = r * (0.72 + 0.14 * Math.sin(j * 5)); f.floor.add(M.dot, X + Math.cos(a) * q, -SLAB + 0.18, Z + Math.sin(a) * q, 0.03 + 0.05 * u, 0, 0, '#ffe9a8', 0.75 * (1 - u)) }
        if (t < 1.6 && !f.calm) burst(f, 'images/snap/el/fx/bubble.webp', X, Z, t / 1.6, 7, r, 0.08)
      })
    }
  },
  // the pigeon (mechanics/pigeon.ts says where it is), the mark round the egg it has its eye on, the turns that are left
  pigeon(m, b) {
    const [body, left, right, head] = pigeonKits().map((k) => b.mesh(k, 0, 0)) as [Mesh, Mesh, Mesh, Mesh], n = (m.params.every as number | undefined) ?? 3, at = new Matrix4(), part = new Matrix4(), SIZE = 1.15
    return (mm, f) => {
      const s = mm.state as PigeonState, d = birdAt(mm.world, s), q = targetOf(mm.world, s), t = f.now, bob = d.flap || f.calm ? 0 : Math.max(0, Math.sin(t * 5.2)) ** 6
      const x = d.x - b.U / 2, z = d.y - b.U / 2, peck = !q || d.flap || f.calm ? 0 : Math.max(0, Math.sin(t * 1.7)) ** 10
      at.makeRotationY(d.face > 0 ? 0 : Math.PI).setPosition(x, d.h, z); at.scale(new Vector3(SIZE, SIZE, SIZE))
      const put = (o: Mesh, px: number, py: number, pz: number, rx: number, rz: number): void => { o.visible = !d.gone; part.makeRotationFromEuler(new Euler(rx, 0, rz)).setPosition(px, py, pz).premultiply(at).decompose(o.position, o.quaternion, o.scale) }
      put(body, 0, 0, 0, 0, d.flap ? 0.2 : 0); for (const [o, k] of [[left, -1], [right, 1]] as const) put(o, WING.x, WING.y, WING.z * k, d.flap ? k * (0.5 + 1.1 * d.flap) : -k * 0.12, 0)
      put(head, NECK.x + 0.05 * bob, NECK.y - 0.1 * peck, 0, 0, -0.9 * peck)
      if (d.gone) return
      const X = f.X(d.x, d.y), Z = f.Z(d.x, d.y), low = d.x > -0.33 ? 0.013 : -SLAB + 0.006; f.floor.add(M.shadow, X + 0.08, low, Z + 0.06, 0.36, 0.24, 0, '#1c0f08', 0.42 * Math.max(0.15, 1 - d.h * 0.5), 0.35)
      const due = n - s.turns
      if (q) f.floor.add(M.danger, f.X(q.x, q.y), 0.03, f.Z(q.x, q.y), q.radius * 1.65, 0, f.calm ? 0 : t * 0.5, COLOR.amber, 1, 0.5, 0, 0, 0)
      if (!d.flap || q) pips(f, X, d.h + 1.02, Z, due, n, COLOR.amber)
    }
  },
  gum(m, b) {
    const drops = list<[number, number, number]>(m, 'drops')
    const jelly = drops.map(([x, y, r], i) => b.mesh(new Kit().turned([[0, 0], [r * 1.03, 0], [r * 1.05, 0.04], [r * 0.98, 0.085], [r * 0.8, 0.11], [r * 0.4, 0.12], [0, 0.12]], (px, py, pz) => (Math.sin(px * 31) * Math.sin(pz * 29) > 0.72 && py > 0.05 ? '#ffffff' : FLAVOUR[i % 4]!), { gloss: 0.95, foot: 0.72 }), x - b.U / 2, y - b.U / 2))
    return (mm, f) => drops.forEach(([x, y, r], i) => { const s = f.sim - ((mm.state as { hitAt: number[] }).hitAt[i] ?? -9), w = s >= 0 && s < 0.8 ? Math.sin(s * 26) * Math.exp(-s * 5) * 0.12 : 0; jelly[i]!.scale.set(1 + w, 1 - w * 3, 1 - w); f.floor.add(M.shadow, f.X(x, y) + 0.04, 0.012, f.Z(x, y) + 0.05, r * 1.22, r * 1.2, 0, '#1c0f08', 0.4, 0.75) })
  },
  conveyor(m, b) {
    const W = (m.params.width as number | undefined) ?? CONVEYOR_WIDTH, belts = list<number[]>(m, 'belts')
    for (const [ax, ay, bx, by] of belts) { const L = Math.hypot(bx! - ax!, by! - ay!), a = Math.atan2(by! - ay!, bx! - ax!); for (const s of [-1, 1]) b.still.box(L, 0.09, 0.08, 0.03, STEEL, { at: [(ax! + bx!) / 2 - b.U / 2 - Math.sin(a) * s * W * 0.5, 0.035, (ay! + by!) / 2 - b.U / 2 + Math.cos(a) * s * W * 0.5], turn: [0, -a, 0], gloss: 0.8, metal: 0.7, foot: 0.8 }) }
    return (mm, f) => { const run = (mm.state as { travel: number }).travel; for (const [ax, ay, bx, by] of belts) { const x = (ax! + bx!) / 2, y = (ay! + by!) / 2; arrows(f, EL('fx/belt-arrow'), f.X(x, y), f.Z(x, y), Math.hypot(bx! - ax!, by! - ay!) / 2 - 0.05, f.A(Math.atan2(by! - ay!, bx! - ax!)), run, 0.6, W * 0.3) } }
  },
  wind(m, b) {
    const lanes = list<number[]>(m, 'lanes'); void b
    return (_m, f) => lanes.forEach(([cx, cy, w, h, fx, fy], i) => {
      const along = Math.abs(fx!) >= Math.abs(fy!), hw = (along ? w! : h!) / 2 - 0.06, hh = (along ? h! : w!) / 2 - 0.06
      arrows(f, EL('fx/soda-arrow'), f.X(cx!, cy!), f.Z(cx!, cy!), hw, f.A(Math.atan2(fy!, fx!)), f.calm ? 0 : f.now * 0.7, 0.8, Math.min(hh * 0.6, 0.3), 0.92)
      const uv = f.atlas.get('images/snap/el/fx/bubble.webp'); if (!f.calm) for (let k = 0; k < 5; k++) { const u = (f.now * 0.35 + k / 5 + i * 0.13) % 1, s = (Math.sin(k * 4.7 + i) * 0.8) * hh, L = (u * 2 - 1) * hw, n = Math.hypot(fx!, fy!) || 1, px = cx! + (fx! / n) * L - (fy! / n) * s, py = cy! + (fy! / n) * L + (fx! / n) * s; f.floor.sprite(uv, f.X(px, py), 0.12 + 0.1 * Math.sin(u * 9 + k), f.Z(px, py), 0.09, 0.09, 0, Math.sin(u * 3.14)) }
    })
  },
  plates(m, b) {
    const R = (m.params.radius as number | undefined) ?? PLATE_RADIUS, plates = list<number[]>(m, 'plates'), gates = list<[number, number, number, number, 0 | 1]>(m, 'gates')
    const pads = plates.map(([x, y]) => b.mesh(new Kit().turned([[0, 0], [R * 0.66, 0], [R * 0.66, 0.05], [R * 0.58, 0.08], [0, 0.085]], '#3a424c', { gloss: 0.7, metal: 0.4 }), x! - b.U / 2, y! - b.U / 2))
    const bars = gates.map(([ax, ay, bx, by, set]) => {
      const L = Math.hypot(bx - ax, by - ay), k = new Kit(), n = Math.max(2, Math.round(L / 0.26)); k.box(L + GATE_HALF * 1.2, 0.36, GATE_HALF * 1.7, 0.06, STEEL, { at: [0, 0.18, 0], gloss: 0.7, metal: 0.5 }).box(L + GATE_HALF * 1.2 + 0.02, 0.1, GATE_HALF * 2, 0.04, SETS[set], { at: [0, 0.345, 0], gloss: 0.8, foot: 0.9 })
      for (let i = 0; i < n; i++) k.box(0.08, 0.2, GATE_HALF * 1.74, 0, SETS[set], { at: [(i + 0.5 - n / 2) * (L / n), 0.16, 0], turn: [0, 0, 0.5], gloss: 0.6 })
      const g = b.mesh(k, (ax + bx) / 2 - b.U / 2, (ay + by) / 2 - b.U / 2); g.rotation.y = -Math.atan2(by - ay, bx - ax); return g
    })
    return (mm, f) => {
      const s = mm.state as { phase: 0 | 1; raised: boolean[]; movedAt: number[]; on: number[][]; flippedAt: number }, fl = (f.sim - s.flippedAt) / 0.4
      plates.forEach(([x, y], i) => { const down = s.on[i]?.length ? 0.55 : 0; pads[i]!.scale.y += (1 - down - pads[i]!.scale.y) * 0.35; const px = f.X(x!, y!), pz = f.Z(x!, y!), h = 0.09 * pads[i]!.scale.y + 0.012; f.floor.add(M.dot, px, h, pz, R * 0.36, 0, 0, SETS[s.phase]); if (fl >= 0 && fl < 1) f.floor.add(M.ring, px, 0.02, pz, R * (1 + fl * 1.5), 0, 0, SETS[s.phase], 1 - fl, 1) })
      gates.forEach(([ax, ay, bx, by, set], i) => {
        const t = Math.min(1, Math.max(0, (f.sim - s.movedAt[i]!) / GATE_SLIDE_S)), up = s.raised[i] ? pop(t) : 1 - t, x = (ax + bx) / 2, y = (ay + by) / 2, L = Math.hypot(bx - ax, by - ay) / 2, rot = f.A(Math.atan2(by - ay, bx - ax))
        bars[i]!.position.y = -0.425 * (1 - up); bars[i]!.visible = up > 0.02
        f.floor.add(M.bar, f.X(x, y), 0.01, f.Z(x, y), L + GATE_HALF, GATE_HALF * 0.75, rot, '#241810', 0.95); f.floor.add(M.bar, f.X(x, y), 0.016, f.Z(x, y), L, 0.035, rot, SETS[set], 1 - up)
        if (up > 0.1) f.floor.add(M.boxShadow, f.X(x, y) + 0.08, 0.012, f.Z(x, y) + 0.07, L + 0.24, 0.27, rot, '#1c0f08', 0.42 * up, 0.13, 0.1)
      })
    }
  },
  arm(m, b) {
    const [px, py] = m.params.pivot as [number, number], reach = m.params.reach as number, T = (m.params.thickness as number | undefined) ?? ARM_THICKNESS, single = !!m.params.single, L = single ? reach : reach * 2, k = new Kit()
    const bands = Math.max(3, Math.round(L / 0.36)) | 1; for (let i = 0; i < bands; i++) k.box(L / bands, 0.22, T, 0, i % 2 ? '#3a2c22' : '#ffc21c', { at: [(single ? reach / 2 : 0) + (i + 0.5 - bands / 2) * (L / bands), 0.23, 0], gloss: 0.7, foot: 0.7 }); k.turned([[0, 0], [0.34, 0], [0.34, 0.1], [0.24, 0.14], [0.24, 0.38], [0.18, 0.44], [0, 0.46]], STEEL, { gloss: 0.8, metal: 0.7 }).turned([[0, 0.45], [0.1, 0.45], [0.08, 0.52], [0, 0.54]], '#e2452e', { gloss: 0.9, foot: 1 }, 16)
    for (const s of single ? [1] : [-1, 1]) k.turned([[0, 0.08], [T * 0.62, 0.1], [T * 0.66, 0.24], [T * 0.5, 0.38], [0, 0.4]], '#c9a13a', { at: [s * (reach - 0.02), 0, 0], gloss: 0.8, metal: 0.6 }, 18)
    const bar = b.mesh(k, px - b.U / 2, py - b.U / 2), lead = armLead(m.params)
    // its two cog wheels beside the board turn with it, tooth into gap
    const cogs = m.world.place === 'forge' ? COGS.map((c) => b.mesh(cog(c), c.x, c.z)) : [], [c0, c1] = COGS, th = Math.atan2(c1.z - c0.z, c1.x - c0.x)
    return (mm, f) => {
      const s = mm.state as { angle: number }, x = f.X(px, py), z = f.Z(px, py); bar.rotation.y = -s.angle; if (cogs.length) { cogs[0]!.rotation.y = -s.angle; cogs[1]!.rotation.y = -(th + Math.PI + Math.PI / c1.n - (c0.n / c1.n) * (s.angle - th)) }
      f.floor.add(M.boxShadow, x + (single ? Math.cos(f.A(s.angle)) * reach / 2 : 0) + 0.1, 0.012, z + (single ? Math.sin(f.A(s.angle)) * reach / 2 : 0) + 0.09, L / 2 + 0.2, T / 2 + 0.18, f.A(s.angle), '#1c0f08', 0.4, 0.15, 0.1)
      for (const h of single ? [0] : [0, Math.PI]) f.floor.add(M.fan, x, 0.018, z, reach, reach, f.A(s.angle + h), COLOR.ember, 0.9, lead, f.calm ? 0.6 : (f.now * 0.55) % 1, 0.36)
    }
  },
  crates(m, b) {
    const boxes = list<[number, number, number, number]>(m, 'crates'), hp = (m.params.hp as number | undefined) ?? CRATE_HP
    const make = (w: number, d: number, broken: boolean): Kit => {
      const k = new Kit(), H = Math.min(0.62, Math.max(0.42, Math.min(w, d) * 0.72)), n = Math.max(3, Math.round(w / 0.24)); k.box(w * 0.92, H * 0.94, d * 0.92, 0.02, '#7a4a22', { at: [0, H * 0.48, 0], gloss: 0.2 })
      for (let i = 0; i < n; i++) { const x = (i + 0.5 - n / 2) * (w * 0.94 / n), tilt = broken ? Math.sin(i * 7.3) * 0.13 : 0, p = i % 2 ? '#d1965a' : '#c4864a'; if (!(broken && i === 1)) k.box(w * 0.94 / n - 0.018, 0.05, d * 0.96, 0.012, grain(p, shade(p, 0.88)), { at: [x, H, 0], turn: [tilt * 0.6, tilt, tilt * 0.5], gloss: 0.3, foot: 0.85 }); for (const s of [-1, 1]) k.box(w * 0.94 / n - 0.018, H * 0.9, 0.05, 0.012, grain(p, shade(p, 0.88)), { at: [x, H * 0.48, s * (d / 2 - 0.035)], turn: [0, 0, tilt], gloss: 0.3 }) }
      for (const sx of [-1, 1]) { for (const sz of [-1, 1]) k.box(0.1, H + 0.05, 0.1, 0.02, '#a2662e', { at: [sx * (w / 2 - 0.05), H / 2 + 0.02, sz * (d / 2 - 0.05)], gloss: 0.35 }).turned([[0, 0], [0.03, 0], [0.02, 0.02], [0, 0.025]], BRASS, { at: [sx * (w / 2 - 0.05), H + 0.045, sz * (d / 2 - 0.05)], gloss: 0.9, metal: 0.8, foot: 1 }, 8); k.box(0.07, H * 0.9, d * 0.9, 0.015, '#c4864a', { at: [sx * (w / 2 - 0.045), H * 0.48, 0], gloss: 0.3 }) }
      if (!broken) k.box(Math.hypot(w, d) * 0.72, 0.05, 0.1, 0.015, '#a2662e', { at: [0, H + 0.035, 0], turn: [0, Math.atan2(d, w), 0], gloss: 0.35, foot: 0.9 }); return k
    }
    const whole = boxes.map(([x, y, w, h]) => b.mesh(make(w, h, false), x - b.U / 2, y - b.U / 2)), hurt = boxes.map(([x, y, w, h]) => b.mesh(make(w, h, true), x - b.U / 2, y - b.U / 2))
    return (mm, f) => { const s = mm.state as { hp: number[]; hitAt: number[]; brokeAt: number[] }; boxes.forEach(([x, y, w, h], i) => {
      const alive = s.hp[i]! > 0, k = (f.sim - (s.hitAt[i] ?? -9)) / 0.3, j = k >= 0 && k < 1 ? Math.sin(k * 20) * (1 - k) * 0.05 : 0, cracked = s.hp[i]! < hp; whole[i]!.visible = alive && !cracked; hurt[i]!.visible = alive && cracked; for (const g of [whole[i]!, hurt[i]!]) { g.rotation.y = j; g.scale.y = 1 - Math.abs(j) }
      if (alive) f.floor.add(M.boxShadow, f.X(x, y) + 0.1, 0.012, f.Z(x, y) + 0.1, w / 2 + 0.17, h / 2 + 0.17, 0, '#1c0f08', 0.48, 0.16, 0.08); else burst(f, 'images/snap/el/fx/splinter.webp', f.X(x, y), f.Z(x, y), (f.sim - (s.brokeAt[i] ?? -9)) / (CRATE_BURST_S * 1.4), 9, 0.95, 0.15)
    }) }
  },
  iceWall(m, b) {
    const blocks = list<[number, number, number, number]>(m, 'blocks'), ice = blocks.map(([x, y, w, h]) => { const k = new Kit(); k.box(w, 0.5, h, 0.07, (px, py, pz) => (Math.sin(px * 7 + py * 9 + pz * 5) > 0.8 ? '#ffffff' : py > 0.4 ? '#e2f7ff' : '#9fdcf4'), { at: [0, 0.25, 0], gloss: 1, foot: 0.75 }); const n = Math.max(1, Math.round(Math.max(w, h) / 0.4)); for (let i = 0; i < n; i++) { const t = (i + 0.5 - n / 2) * (Math.max(w, h) / n); k.turned([[0, 0.45], [0.11, 0.47], [0.07, 0.6], [0, 0.7 + 0.06 * Math.sin(i * 5)]], '#eafaff', { at: [w > h ? t : Math.sin(i * 3) * 0.05, 0, w > h ? Math.sin(i * 3) * 0.05 : t], gloss: 1, foot: 0.9 }, 6) } return b.mesh(k, x - b.U / 2, y - b.U / 2) })
    return (mm, f) => { const s = mm.state as IceWallState, left = turnsToRegrow(s, mm.params), every = (mm.params.every as number | undefined) ?? 3; blocks.forEach(([x, y, w, h], i) => {
      const alive = s.hp[i]! > 0, grow = Math.min(1, Math.max(0, (f.sim - (s.grewAt[i] ?? -9)) / ICE_GROW_S)); ice[i]!.visible = alive; ice[i]!.scale.y = Math.max(0.02, pop(grow)); const X = f.X(x, y), Z = f.Z(x, y)
      if (alive) f.floor.add(M.boxShadow, X + 0.08, 0.012, Z + 0.08, w / 2 + 0.15, h / 2 + 0.15, 0, '#173a52', 0.4, 0.14, 0.08); else { burst(f, 'images/snap/el/fx/ice-shard.webp', X, Z, (f.sim - (s.brokeAt[i] ?? -9)) / 0.7, 8, 0.8, 0.13); f.floor.add(M.boxDanger, X, 0.016, Z, w / 2, h / 2, 0, COLOR.frost, left <= 1 ? 1 : 0.6, 1 - left / every, 0, 0.08, Math.min(w, h) / 2); pips(f, X, 0.2, Z, left, every, COLOR.frost, false, BEAD.frost) }
    }) }
  },
  magnets(m, b) {
    const posts = list<[number, number, 1 | -1]>(m, 'posts'), field = (m.params.field as number | undefined) ?? MAGNET_FIELD, C = MAGNET_CORE
    // the horseshoe stands on its foot, a little laid back
    const shape = (c: string): Kit => {
      const k = new Kit().turned([[0, 0], [C, 0], [C * 1.02, 0.09], [C * 0.8, 0.14], [0, 0.15]], '#4a525c', { gloss: 0.7, metal: 0.5 }), lean = 0.3, R = 0.2, r = 0.085, up = (h: number): [number, number] => [0.34 + h * Math.cos(lean), -0.02 - h * Math.sin(lean)]
      const [y0, z0] = up(0); k.torus(R, r, c, { at: [0, y0, z0], turn: [-lean, 0, Math.PI], gloss: 0.9, foot: 0.8 }, Math.PI)
      for (const s of [-1, 1]) { k.turned([[0, 0], [r, 0], [r, 0.13], [0, 0.13]], c, { at: [s * R, y0, z0], turn: [-lean, 0, 0], gloss: 0.9, foot: 1 }, 16); const [y1, z1] = up(0.13); k.turned([[0, 0], [r * 1.06, 0], [r * 1.06, 0.12], [r * 0.8, 0.14], [0, 0.14]], '#f4f7fa', { at: [s * R, y1, z1], turn: [-lean, 0, 0], gloss: 0.9, metal: 0.4, foot: 1 }, 16) }
      return k
    }
    const pull = posts.map(([x, y]) => b.mesh(shape('#e2452e'), x - b.U / 2, y - b.U / 2)), push = posts.map(([x, y]) => b.mesh(shape('#2f9ad8'), x - b.U / 2, y - b.U / 2))
    return (mm, f) => { const s = mm.state as { sign: 1 | -1; flippedAt: number; hitAt: number[] }, fl = Math.min(1, (f.sim - s.flippedAt) / 0.45), soon = flipsNext({ state: mm.state, params: mm.params }); posts.forEach(([x, y], i) => {
      const p = polarityOf({ state: mm.state, params: mm.params }, i), a = p > 0, X = f.X(x, y), Z = f.Z(x, y); pull[i]!.visible = a; push[i]!.visible = !a; for (const g of [pull[i]!, push[i]!]) { g.rotation.y = (1 - fl) * Math.PI * 2; g.position.y = Math.sin(fl * Math.PI) * 0.25 * (fl < 1 ? 1 : 0) }
      f.floor.add(M.shadow, X + 0.07, 0.012, Z + 0.07, C * 1.5, C * 1.35, 0, '#1c0f08', 0.5, 0.5); f.floor.add(M.field, X, 0.014, Z, field, field, 0, a ? COLOR.pull : COLOR.push, 0.95, p, C); if (soon) f.over.add(M.pip, X, 0.86, Z, 0.075, 0.075, 0, a ? COLOR.push : COLOR.pull, 1, f.calm ? 1 : 0.5 + 0.5 * Math.sin(f.now * 7), 0, 0, 0, true)
    }) }
  },
  portals(m, b) {
    const R = (m.params.radius as number | undefined) ?? PORTAL_RADIUS, pairs = list<[number, number, number, number]>(m, 'pairs'); pairs.forEach(([ax, ay, bx, by], i) => { for (const [x, y] of [[ax, ay], [bx, by]] as const) { b.still.torus(R * 1.02, 0.06, shade(PORTAL[i % 3]![1], 1.05), { at: [x - b.U / 2, 0.03, y - b.U / 2], turn: [Math.PI / 2, 0, 0], gloss: 0.9, foot: 0.8 }); for (let k = 0; k < 6; k++) b.still.turned([[0, 0], [0.055, 0], [0.05, 0.05], [0, 0.07]], '#fff4dc', { at: [x - b.U / 2 + Math.cos(k * 1.047) * R * 1.02, 0.07, y - b.U / 2 + Math.sin(k * 1.047) * R * 1.02], gloss: 0.9, foot: 1 }, 10) } })
    return (mm, f) => pairs.forEach(([ax, ay, bx, by], i) => ([[ax, ay], [bx, by]] as const).forEach(([x, y], e) => { const [art, , tint] = PORTAL[i % 3]!, X = f.X(x, y), Z = f.Z(x, y), k = (f.sim - ((mm.state as { usedAt: number[] }).usedAt[i * 2 + e] ?? -9)) / 0.5
      f.floor.art(f.atlas.get(EL(art)), X, 0.018, Z, R * 1.06, f.calm ? 0 : f.now * (e ? -1.6 : 1.6), 1, false, tint) // the two mouths turn opposite ways: in and out
      if (k >= 0 && k < 1) f.floor.art(f.atlas.get(EL('fx/portal-flash')), X, 0.03, Z, R * (1.1 + k * 1.2), k * 3, 1 - k) }))
  },
  thinIce(m) {
    const tiles = list<[number, number, number, number]>(m, 'tiles'), max = (m.params.crossings as number | undefined) ?? 2
    return (mm, f) => { const s = mm.state as { crossed: number[]; crackAt: number[]; brokeAt: number[] }; tiles.forEach(([x, y, w, h], i) => { const X = f.X(x, y), Z = f.Z(x, y), left = max - (s.crossed[i] ?? 0); if ((s.brokeAt[i] ?? -1) >= 0) { burst(f, 'images/snap/el/fx/ice-shard.webp', X, Z, (f.sim - s.brokeAt[i]!) / 0.8, 8, 0.8, 0.14); const r = (f.now * 0.4 + i * 0.3) % 1; f.floor.art(f.atlas.get(EL('fx/ripple')), X, 0.012, Z, Math.min(w, h) * (0.14 + r * 0.32), i, (1 - r) * 0.8) } else { if (left <= 1) f.floor.add(M.boxDanger, X, 0.014, Z, w / 2 - 0.03, h / 2 - 0.03, 0, COLOR.ember, 0.75, 0, 0, 0.1, 1); const c = (f.sim - (s.crackAt[i] ?? -9)) / 0.4; if (c >= 0 && c < 1) f.floor.art(f.atlas.get(EL('fx/frost-ring')), X, 0.02, Z, Math.min(w, h) * (0.3 + c * 0.45), i, 1 - c) } }) }
  },
  voids(_m, b) {
    const minus = (a: VoidRect, c: VoidRect): VoidRect[] => { // what is left of `a` beside a hole `c`
      const [x0, y0, x1, y1] = a, l = Math.max(x0, c[0]), r = Math.min(x1, c[2]), t = Math.max(y0, c[1]), d = Math.min(y1, c[3]); if (l >= r || t >= d) return [a]
      return ([[x0, y0, x1, t], [x0, d, x1, y1], [x0, t, l, d], [r, t, x1, d]] as VoidRect[]).filter((q) => q[2] - q[0] > 0.05 && q[3] - q[1] > 0.05)
    }
    return (mm, f) => { const s = mm.state as VoidState, sh = mm.params.shrink as { every: number; steps: number; width: number } | undefined, left = turnsToFall(mm.params, s), U = b.U; if (!sh) return
      if (left !== null) { // the ring that goes next: teeth in, filling turn by turn
        const o = s.ring * sh.width, i = o + sh.width, e = o > 0 ? 0 : FRAME_UNITS, col = left <= 1 ? COLOR.ember : COLOR.amber, a = left <= 1 ? 1 : 0.55
        const gone = voidRects(mm.params, U, s.ring)
        for (const [x0, y0, x1, y1] of gone.reduce((l, v) => l.flatMap((q) => minus(q, v)), [[o - e, o - e, U - o + e, i], [o - e, U - i, U - o + e, U - o + e], [o - e, i, i, U - i], [U - i, i, U - o + e, U - i]] as VoidRect[])) f.floor.add(M.boxDanger, f.X((x0 + x1) / 2, (y0 + y1) / 2), 0.045, f.Z((x0 + x1) / 2, (y0 + y1) / 2), (x1 - x0) / 2 - 0.02, (y1 - y0) / 2 - 0.02, 0, col, a, 1 - left / sh.every, 0, 0.06, Math.min(x1 - x0, y1 - y0) / 2)
        pips(f, 0, 0.14, U / 2 - o + e * 0.45, left, sh.every, COLOR.amber, true)
      }
      const k = s.fellAt >= 0 ? (f.sim - s.fellAt) / RING_FALL_S : 2; if (k < 1) { const uv = f.atlas.get('images/snap/el/w6/tile-crumble.webp'); for (const [x0, y0, x1, y1] of ringRects(U, s.ring * sh.width)) for (let x = Math.max(0, x0) + 0.5; x < Math.min(U, x1); x++) for (let y = Math.max(0, y0) + 0.5; y < Math.min(U, y1); y++) { const j = ((x * 7 + y * 13) % 5) / 5; f.floor.sprite(uv, f.X(x, y), -0.02 - k * k * (1.6 + j), f.Z(x, y), 0.5 * (1 - k * 0.5), 0.5 * (1 - k * 0.5), (j - 0.5) * k * 2, 1 - k, false) } }
    }
  },
  spawner: () => (mm, f) => { const k = kingOf(mm.world); if (!k) return; const every = (mm.params.every as number | undefined) ?? 3; pips(f, f.X(k.x, k.y), k.radius * 3.3, f.Z(k.x, k.y), turnsToSpawn(mm.state as { turns: number; minions: number[] }, mm.params), every, FLAVOUR[1], false, BEAD.gummy) }
}

/** An egg with what it wears is about this many radii tall. */
const TALL_EGG = 2.6
/** The most parts one stage moves by themselves. */
const BONES = 40
const PLAIN = new MeshBasicMaterial(), GONE = new Matrix4().makeScale(0, 0, 0), TURN = new Matrix4().makeRotationY(Math.PI), RISE = new Matrix4()

export class Props {
  /** The moving parts, each with its own place. Never drawn as they are: `mesh` draws them all at once. */
  readonly group = new Group()
  /** What stands still: the table takes it into its one mesh. */
  readonly still: { geometry: BufferGeometry | null; version: number; pop: number } = { geometry: null, version: 0, pop: 1 }
  private bones = Array.from({ length: BONES }, () => new Matrix4())
  private mat: ShaderMaterial = toyMaterial({ rig: this.bones })
  readonly mesh = new Mesh(new BufferGeometry(), this.mat)
  private live: { m: string; up: Update }[] = []
  private world: World | null = null
  private key = ''; private bornAt = 0
  constructor() { this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 8; this.mesh.layers.enable(MOVING) }
  update(w: World, f: Frame, flip = false): void {
    const l = liveMechanics(w), key = (w.place ?? '') + l.map((m) => m.id).join() + JSON.stringify(l.map((m) => m.params))
    if (w !== this.world && key !== this.key || key !== this.key) { this.bornAt = this.world === w ? f.now : -9; this.build(l, w.units, w.place); this.key = key }
    this.world = w
    const k = Math.max(0.01, pop(Math.min(1, (f.now - this.bornAt) / 0.5))); this.still.pop = k
    if (f.now - this.bornAt < 1.1) { const t = (f.now - this.bornAt) / 1.1, c = w.units / 2; f.floor.add(M.wave, f.X(c, c), 0.03, f.Z(c, c), 0.5 + t * c * 1.3, 0, t, COLOR.gold, 1 - t, 1.4) }
    l.forEach((m, i) => this.live[i]?.up(m, f))
    this.group.children.forEach((o, i) => { const b = this.bones[i]; if (!b) return; if (!o.visible) { b.copy(GONE); return } o.updateMatrix(); b.multiplyMatrices(RISE.makeScale(1, k, 1), o.matrix); if (flip) b.premultiply(TURN) })
  }
  private build(l: LiveMechanic[], U: number, place?: World['place']): void {
    this.clear(); const still = new Kit(); still.pop = true; placeKit(still, place, U)
    const b: Build = { root: this.group, U, still, mesh: (k, x, z, y = 0) => { const o = new Mesh(k.build(), PLAIN); o.position.set(x, y, z); this.group.add(o); return o } }
    this.live = l.map((m) => ({ m: m.id, up: BUILD[m.id]?.(m, b) ?? ((): void => undefined) })); this.still.geometry = still.empty ? null : still.build(); this.still.version++
    const parts = this.group.children.slice(0, BONES).map((o) => (o as Mesh).geometry); this.mesh.visible = parts.length > 0; if (parts.length) { this.mesh.geometry.dispose(); this.mesh.geometry = mergeToy(parts, true) }
  }
  private clear(): void { for (const o of [...this.group.children]) { (o as Mesh).geometry?.dispose(); this.group.remove(o) } this.still.geometry?.dispose(); this.still.geometry = null }
  dispose(): void { this.clear(); this.mesh.geometry.dispose(); this.mat.dispose() }
}
