// The children's room round the table: a very simple toy-box model, seen when the
// player walks round or tips the view. It is part of the table's one mesh (kind 3:
// its own cheap light in toy.ts, no shadows). Few faces, big shapes, soft colours:
// it must read as a room at a glance and never compete with the board. It is only looked at while the table turns:
// every thing is a few plain shapes (at most 1,000 triangles, most under 150), what no camera can ever see of it is
// left out (`onlySeen`), and every thing is a part of its own, so that table.ts draws only those in view.
//
// The camera looks down, so what counts is low: a desktop sees from the floor up to
// about 4 units over the board, a tall phone up to about 20. The camera never
// leaves `CAMERA_ROOM`, and nothing taller than the table stands inside it.
import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, ExtrudeGeometry, Matrix4, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three'
import { Kit, shade, type PartLook } from './kit'

/** Half the room, its floor and its ceiling (units, the squares at 0). */
export const ROOM_X = 34, ROOM_Z = 32, FLOOR = -7, CEILING = 26
/** The camera's farthest spot from the middle, seen from above (largest board, flattest view, tall phone). */
export const CAMERA_ROOM = 20
/** The window the sun comes in by, on the wall at -x: middle along z, half width, lower and upper edge. */
export const SUN_WINDOW = { z: 4, half: 6.5, lo: -0.6, hi: 10.4 }

export interface RoomLook { wall: string; stripe: string; panel: string; trim: string; floor: string; rug: [string, string, string]; cloth: string; sky: [string, string]; hill: string; /** night: a moon in the window */ night?: boolean; /** light */ lo: string; haze: string; beam: string }
export const ROOMS: Record<number, RoomLook> = {
  1: { wall: '#eec98c', stripe: '#f4d8a4', panel: '#fbeccd', trim: '#fff6e2', floor: '#b87a45', rug: ['#3f7fb8', '#f6e6c4', '#d8573f'], cloth: '#d8573f', sky: ['#6fbdf0', '#d8f1ff'], hill: '#7dbb59', lo: '#7d5650', haze: '#d9a873', beam: '#ffd793' },
  2: { wall: '#5d8288', stripe: '#698f94', panel: '#8d6b4a', trim: '#b08a5e', floor: '#6f523b', rug: ['#c9793a', '#e9d3a4', '#3f7377'], cloth: '#c9793a', sky: ['#5a5f9c', '#f3a56b'], hill: '#4b5a5c', lo: '#4c4450', haze: '#6a5a4c', beam: '#ff9d52' },
  3: { wall: '#9fc8e2', stripe: '#b0d5ec', panel: '#eef7fd', trim: '#ffffff', floor: '#9c8a7c', rug: ['#4f8fc4', '#f5fbff', '#d86a72'], cloth: '#5a94c8', sky: ['#a9d4ee', '#f1f9ff'], hill: '#f3faff', lo: '#5a6f8e', haze: '#a9c6da', beam: '#e6f4ff' },
  4: { wall: '#f7b3c6', stripe: '#fcc8d6', panel: '#fff0e0', trim: '#fffaf2', floor: '#cf9468', rug: ['#7fcdb4', '#fff3df', '#ee7fa0'], cloth: '#7fcdb4', sky: ['#8fd3f4', '#ffe9f2'], hill: '#8ed39a', lo: '#8b5470', haze: '#eeb0b6', beam: '#ffe6bd' },
  5: { wall: '#7fc4c2', stripe: '#90d0cd', panel: '#def3ee', trim: '#f6fffb', floor: '#74918e', rug: ['#2f7f86', '#d9f3ea', '#f0b04a'], cloth: '#f0b04a', sky: ['#63c3e0', '#dcfaf2'], hill: '#58b088', lo: '#3f6470', haze: '#78b0b0', beam: '#dcffe9' },
  6: { wall: '#83394a', stripe: '#914455', panel: '#6b3b28', trim: '#c79645', floor: '#64371f', rug: ['#2b6a4b', '#e6c87e', '#a8323a'], cloth: '#2b6a4b', sky: ['#1f2a5c', '#6a5a9c'], hill: '#2a3352', night: true, lo: '#4a2c3a', haze: '#5e3230', beam: '#ffb765' }
}
const RED = '#d8402f', BLUE = '#3f86c9', YELLOW = '#f4c430', GREEN = '#5aa845', CREAM = '#fff1d8', VIOLET = '#8d63c9', TEAL = '#3fa39a', WOOD = '#c98f52', DARK = '#3a2c2a', TOYS = [RED, BLUE, YELLOW, GREEN, VIOLET, TEAL]

type At = [number, number, number]
/** The builder: every thing stands in its own frame, x across, y up from the floor, z towards the one who looks at it. */
class Set3 {
  constructor(readonly k: Kit) {}
  /** Against a wall: which way it faces, how far the wall is. */
  wall(turn: number, far: number): this { this.k.frame = new Matrix4().makeRotationY(turn).multiply(new Matrix4().makeTranslation(0, FLOOR, -far)); return this }
  /** On the floor. */
  stand(x: number, z: number, turn = 0, s = 1, y = 0): this { this.k.frame = new Matrix4().makeTranslation(x, FLOOR + y, z).multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeScale(s, s, s)); return this }
  /** A new part: seen or not seen as a whole. */
  part(): this { this.k.part(); return this }
  /** `at` is the middle of the foot. */
  box(size: At, c: string, at: At, o: PartLook = {}): this { this.k.add(new BoxGeometry(...size), c, { foot: 0.72, ...o, at: [at[0], at[1] + size[1] / 2, at[2]] }); return this }
  /** `at` is the middle. */
  ball(size: At, c: string, at: At, o: PartLook = {}): this { const big = Math.max(...size), n = big > 1.6 ? 9 : big > 0.7 ? 7 : big > 0.3 ? 5 : 4; this.k.add(new SphereGeometry(1, n, Math.ceil(n * 0.6)), c, { foot: 0.6, ...o, at, scale: size }); return this }
  turned(cut: [number, number][], c: string, at: At, o: PartLook = {}, seg = 8): this { this.k.turned(cut, c, { foot: 0.7, ...o, at }, seg); return this }
  ring(R: number, r: number, c: string, at: At, o: PartLook = {}, arc = Math.PI * 2): this { this.k.add(new TorusGeometry(R, r, 3 + (r < 0.3 ? 0 : 1), 9, arc), c, { foot: 0.7, ...o, at }); return this }
  /** A flat sign cut from `points`, `thick` deep (a thin one shows only its face). */
  cut(points: [number, number][], thick: number, c: string, at: At, o: PartLook = {}): this { const s = new Shape(points.map(([x, y]) => new Vector2(x, y))); this.k.add(thick > 0.2 ? new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }) : new ShapeGeometry(s).translate(0, 0, thick), c, { foot: 0.9, ...o, at }); return this }
}
const starOf = (r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * 0.5 : r; return [Math.cos(a) * q, Math.sin(a) * q] })
const oval = (rx: number, ry: number, n = 10): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, y = Math.sin(a); return [Math.cos(a) * rx * (1 - 0.13 * y), y * ry] }) // an egg

const LIT: PartLook = { gloss: 2, foot: 1 }
const windowOf = (s: Set3, l: RoomLook, x: number, half: number, lo: number, hi: number): void => {
  const w = half * 2, h = hi - lo, k = s.k, y0 = FLOOR + lo, from = [l.sky[1], shade(l.sky[1], 0.96), l.sky[0], l.sky[0]]
  k.add(new PlaneGeometry(w, h, 1, 3), (_x, y) => from[Math.max(0, Math.min(3, Math.round(((y - y0) / h) * 3)))]!, { ...LIT, at: [x, lo + h / 2, 0.1] })
  const clip = (cx: number, r: number, top: number, c: string, z: number): void => { // a hill: an arch standing on the sill, inside the frame
    const pts: [number, number][] = [[Math.max(-half, cx - r), 0]]; for (let i = 0; i <= 6; i++) { const q = Math.max(-half, cx - r) + ((Math.min(half, cx + r) - Math.max(-half, cx - r)) * i) / 6; pts.push([q, 0.02 + top * Math.sqrt(Math.max(0, 1 - ((q - cx) / r) ** 2))]) } pts.push([Math.min(half, cx + r), 0])
    k.add(new ShapeGeometry(new Shape(pts.reverse().map(([a, b]) => new Vector2(a, b)))), c, { ...LIT, at: [x, lo, z] })
  }
  clip(-half * 0.45, half * 0.95, h * 0.34, shade(l.hill, 0.9), 0.16); clip(half * 0.55, half * 0.9, h * 0.25, l.hill, 0.22)
  const moon = l.night ? '#fff0c0' : '#ffe27a'; s.cut(oval(1.15, 1.15), 0.02, moon, [x + half * 0.5, lo + h * 0.74, 0.16], LIT)
  if (l.night) for (const [a, b] of [[-0.6, 0.8], [-0.2, 0.62], [0.12, 0.88], [-0.8, 0.55]] as const) s.cut(starOf(0.4), 0.02, '#fff0c0', [x + half * a, lo + h * b, 0.16], LIT)
  else for (const [a, b, r] of [[-0.52, 0.7, 1], [-0.32, 0.74, 1.3], [-0.12, 0.69, 0.9]] as const) k.add(new ShapeGeometry(new Shape(oval(1.5 * r, 0.62 * r).map(([p, q]) => new Vector2(p, q)))), '#ffffff', { ...LIT, at: [x + half * a, lo + h * b, 0.16 + r * 0.05] })
  const T = l.trim; s.box([w + 1.2, 0.6, 0.7], T, [x, hi, 0.35]).box([0.6, h, 0.7], T, [x - half - 0.3, lo, 0.35]).box([0.6, h, 0.7], T, [x + half + 0.3, lo, 0.35]).box([w + 2, 0.5, 1.3], T, [x, lo - 0.5, 0.65])
  s.box([0.36, h, 0.4], T, [x, lo, 0.45]).box([w, 0.36, 0.34], T, [x, lo + h * 0.56, 0.45])
  // curtains: a rail and three soft folds a side
  s.box([w + 6, 0.35, 0.35], WOOD, [x, hi + 1.1, 1.05])
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) s.turned([[0.72, 0], [0.64, h + 1.6]], i % 2 ? shade(l.cloth, 1.18) : l.cloth, [x + e * (half + 0.5 + i * 1), lo - 0.5, 1.05], { foot: 0.6, gloss: 0.1 }, 6)
}

/** A sitting plush: a bunny or a bear. */
const plush = (s: Set3, c: string, belly: string, bunny: boolean): void => {
  s.ball([1.25, 1.45, 1.1], c, [0, 1.47, 0], { gloss: 0.1 }).ball([0.85, 1, 0.5], belly, [0, 1.35, 0.75], { gloss: 0.1 }).ball([1.12, 1.02, 1], c, [0, 3.45, 0.1], { gloss: 0.1 })
  for (const e of [-1, 1]) {
    s.ball([0.5, 0.42, 0.95], c, [e * 0.95, 0.42, 0.95], { gloss: 0.1 }).ball([0.36, 0.9, 0.4], c, [e * 1.28, 1.75, 0.3], { gloss: 0.1, turn: [0, 0, e * 0.5] }).ball([0.13, 0.17, 0.08], DARK, [e * 0.42, 3.6, 1.04], { gloss: 0.9 })
    if (bunny) s.ball([0.3, 1.1, 0.2], c, [e * 0.5, 5.1, 0], { gloss: 0.1, turn: [0, 0, -e * 0.16] }).ball([0.17, 0.8, 0.1], '#f2a9b4', [e * 0.5, 5.1, 0.16], { gloss: 0.1, turn: [0, 0, -e * 0.16] }); else s.ball([0.42, 0.42, 0.24], c, [e * 0.86, 4.3, 0], { gloss: 0.1 })
  }
  s.ball([0.46, 0.36, 0.3], belly, [0, 3.2, 0.98], { gloss: 0.1 }).ball([0.16, 0.12, 0.1], DARK, [0, 3.35, 1.26], { gloss: 0.8 })
}
const books = (s: Set3, x: number, y: number, z: number, w: number, seed: number): void => { let q = x; for (let i = 0; q < x + w - 0.5; i++) { const n = (seed * 7 + i * 5) % 6, t = 0.42 + ((seed + i * 3) % 4) * 0.1, h = 1.7 + ((seed * 3 + i * 7) % 5) * 0.16; s.box([t, h, 1.5], TOYS[n]!, [q + t / 2, y, z], { gloss: 0.2 }); q += t + 0.05 } } // (their backs and sides are cut by `onlySeen` where nobody looks)
const cube = (s: Set3, k: number, c: string, at: At, turn = 0): void => { s.box([k, k, k], c, at, { turn: [0, turn, 0], gloss: 0.6 }) }
/** Open shelves: `cols` × `rows` boxes of 3 × 2.8. */
const shelf = (s: Set3, x: number, cols: number, rows: number, c: string): void => {
  const W = cols * 3, H = rows * 2.8, d = 2.6
  s.box([W + 0.6, H - 0.1, 0.24], shade(c, 0.72), [x, 0.2, 0.3], { foot: 0.9 })
  for (let i = 0; i <= cols; i++) s.box([0.3, H - 0.05, d], c, [x - W / 2 + i * 3, 0.1, d / 2 + 0.3])
  for (let i = 0; i <= rows; i++) s.box([W + (i === rows ? 1 : 0.2), 0.3, d + (i === rows ? 0.3 : -0.1)], c, [x, i * 2.8 + (i ? 0 : 0.25), d / 2 + 0.3 + (i === rows ? 0.12 : 0)], { foot: 0.95 })
}

/** The whole room in one go. */
const buildRoom = (world: number): Kit => {
  const l = ROOMS[world] ?? ROOMS[1]!, k = new Kit(), s = new Set3(k), X = ROOM_X, Z = ROOM_Z, up = [0, 1, 0]; k.kind = 3
  // floor: broad boards, darker under the table; a round rug on it
  for (let i = 0; i < 16; i++) { const z0 = -Z + i * 4, z1 = z0 + 4, c = shade(l.floor, [1, 0.93, 1.05, 0.96][(i * 7) % 4]!); k.face([[-X, FLOOR, z1], [X, FLOOR, z1], [X, FLOOR, z0], [-X, FLOOR, z0]], [up, up, up, up], c, [0.9, 0.9, 0.9, 0.9]); if (i) k.face([[-X, FLOOR + 0.05, z0 + 0.06], [X, FLOOR + 0.05, z0 + 0.06], [X, FLOOR + 0.05, z0 - 0.06], [-X, FLOOR + 0.05, z0 - 0.06]], [up, up, up, up], shade(l.floor, 0.62), [0.9, 0.9, 0.9, 0.9]) }
  const RUG: [number, number, string, number, number][] = [[0, 8, l.rug[1], 0.1, 0.25], [8, 13, l.rug[2], 0.25, 0.62], [13, 14.2, l.rug[1], 0.62, 0.75], [14.2, 18, l.rug[0], 0.75, 1], [18, 19, l.rug[1], 1, 1]], N = 24
  for (const [r0, r1, c, a0, a1] of RUG) for (let i = 0; i < N; i++) { const p = (q: number, r: number): number[] => [Math.cos((q / N) * Math.PI * 2) * r, FLOOR + 0.2, Math.sin((q / N) * Math.PI * 2) * r]; if (r0) k.face([p(i, r0), p(i + 1, r0), p(i + 1, r1), p(i, r1)], [up, up, up, up], c, [a0, a0, a1, a1], 0.05); else k.face([[0, FLOOR + 0.2, 0], p(i, r1), p(i + 1, r1)], [up, up, up], c, [a0, a1, a1], 0.05) }
  s.stand(0, 0).turned([[19, 0], [19, 0.2]], shade(l.rug[1], 0.9), [0, 0, 0], { turn: [0, Math.PI / 2, 0] }, N)
  // four walls: skirting, panelling, striped paper; the ceiling
  for (const [turn, far, half] of [[0, Z, X], [Math.PI / 2, X, Z], [Math.PI, Z, X], [-Math.PI / 2, X, Z]] as const) {
    s.part().wall(turn, far); const H = CEILING - FLOOR, n = half / 2, plate = (x: number, y: number, w: number, h: number, c: string, z = 0): void => { k.add(new PlaneGeometry(w, h), c, { at: [x, y + h / 2, z], foot: 0.86, gloss: 0.1 }) }
    for (let i = 0; i < n; i++) plate(-half + i * 4 + 2, 4.4, 4, H - 4.4, i % 2 ? l.wall : l.stripe)
    plate(0, 0, half * 2, 4.4, l.panel); for (let i = 0; i < n; i++) plate(-half + i * 4 + 2, 1.35, 3.2, 2.5, shade(l.panel, 1.25), 0.1)
    const run = (d: number): number => half * 2 - (half === Z ? d * 2 : 0) // the side walls' mouldings end at the others'
    s.box([run(0.36), 0.95, 0.36], l.trim, [0, 0, 0.18]).box([run(0.5), 0.4, 0.5], l.trim, [0, 4.3, 0.25]).box([run(0.9), 0.9, 0.9], l.trim, [0, H - 0.9, 0.45])
  }
  k.frame = null; k.part(); k.face([[-X, CEILING, -Z], [X, CEILING, -Z], [X, CEILING, Z], [-X, CEILING, Z]], [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]], shade(l.trim, 0.94), [0.9, 0.9, 0.9, 0.9])

  // ── over the opponent (-z): a window, low toy shelves under it, books, a tent ──
  s.part().wall(0, Z); windowOf(s, l, 0, 8, 6.4, 17); s.part(); shelf(s, 0, 6, 1, l.trim)
  for (let i = 0; i < 6; i++) { const x = -7.5 + i * 3; if (i % 3 === 0) s.box([2.2, 1.7, 2], TOYS[i % 6]!, [x, 0.55, 1.7], { gloss: 0.3 }); else if (i % 3 === 1) books(s, x - 1.2, 0.55, 1.6, 2.4, i); else s.ball([0.95, 0.95, 0.95], TOYS[(i + 1) % 6]!, [x, 1.5, 1.8], { gloss: 0.7 }) }
  s.part(); shelf(s, -18, 3, 3, WOOD); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const x = -21 + c * 3, y = r * 2.8 + (r ? 0.3 : 0.55); if ((r + c) % 3 === 2) { cube(s, 1.2, TOYS[(r * 2 + c) % 6]!, [x - 0.5, y, 1.8]); cube(s, 0.9, TOYS[(r + c + 3) % 6]!, [x + 0.7, y, 1.9], 0.4) } else books(s, x - 1.2, y, 1.6, 2.4, r * 3 + c) }
  s.part().stand(-4.6, -Z + 1.8, 0.25, 0.62, 3.1); plush(s, '#f6efe6', '#ffe3dc', true)
  s.part().wall(0, Z); cube(s, 1.5, RED, [2.2, 3.1, 1.8], 0.3); cube(s, 1.3, BLUE, [4, 3.1, 1.7], -0.2); cube(s, 1.2, YELLOW, [3, 4.6, 1.75], 0.7)
  s.turned([[1, 0], [1.05, 0.15], [0.24, 0.4], [0.22, 1]], WOOD, [7, 3.1, 1.7]).ball([1.15, 1.15, 1.15], '#58a9dc', [7, 5.1, 1.7], { gloss: 0.7 }).ring(1.32, 0.08, YELLOW, [7, 5.1, 1.7], { turn: [0, 0, 0.4] })
  s.stand(-18, -Z + 1.8, 0, 1, 8.7).turned([[0.9, 0], [1, 1.5], [0.8, 1.6]], TEAL, [-2.4, 0, 0]).box([2.6, 0.4, 1.7], VIOLET, [1.6, 0, 0]).box([2.3, 0.4, 1.6], YELLOW, [1.5, 0.42, 0], { turn: [0, 0.2, 0] })
  s.part().stand(24, -23, -0.75) // the tent: a striped cone with its door open
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, b = a + Math.PI / 4, p = (q: number, r: number, y: number): number[] => { const v = [Math.sin(q) * r, y, Math.cos(q) * r]; return v }, c = i % 2 ? l.cloth : CREAM, m = (a + b) / 2, f = k.frame!.elements
    const w = (v: number[], d = 1): number[] => [f[0]! * v[0]! + f[4]! * v[1]! + f[8]! * v[2]! + f[12]! * d, f[1]! * v[0]! + f[5]! * v[1]! + f[9]! * v[2]! + f[13]! * d, f[2]! * v[0]! + f[6]! * v[1]! + f[10]! * v[2]! + f[14]! * d], n = w([Math.sin(m) * 0.92, 0.38, Math.cos(m) * 0.92], 0)
    k.face([w(p(a, 5, 0)), w(p(b, 5, 0)), w(p(m, 0.4, 11.5))], [n, n, n], c, [0.7, 0.7, 1], 0.1) }
  s.cut([[-1.35, 0], [1.35, 0], [0, 6.2]], 0.05, DARK, [0, 0, 4.72], { turn: [-0.386, 0, 0] }).box([3, 0.35, 1.4], BLUE, [0, 0, 5.6], { turn: [0, 0.2, 0], gloss: 0.1 }); for (const [a, c] of [[0.24, 0], [-0.2, 0.2], [0.05, -0.24]] as const) s.box([0.2, 2.6, 0.2], WOOD, [a * 2, 11, c * 2], { turn: [c, 0, a] })

  // ── on the right (+x): the bed, pictures over it ──
  s.part().wall(-Math.PI / 2, X); const bed = 2
  s.box([17, 1.3, 8], WOOD, [bed, 1.2, 4.4]).box([16.2, 1.3, 7.4], CREAM, [bed, 2.4, 4.4], { gloss: 0.1 }).box([0.8, 6.4, 8.2], WOOD, [bed - 8.6, 0, 4.4]).box([0.8, 4.4, 8.2], WOOD, [bed + 8.6, 0, 4.4])
  s.box([10.3, 1.5, 7.9], l.rug[0], [bed + 2.7, 2.55, 4.47], { gloss: 0.05 }).box([1.6, 1.56, 8.05], l.rug[1], [bed - 2.6, 2.57, 4.47], { gloss: 0.05 }).box([3, 1.3, 5.4], '#ffffff', [bed - 6.3, 3.6, 4.2], { gloss: 0.05 })
  s.part().stand(X - 4.6, bed + 0.4, -Math.PI / 2, 0.8, 4); plush(s, '#b87b45', '#e8c795', false)
  s.part().wall(-Math.PI / 2, X); const frame = (x: number, y: number, w: number, h: number, c: string): void => { s.box([w, h, 0.4], l.trim, [x, y, 0.22]); k.add(new PlaneGeometry(w - 0.8, h - 0.8), c, { at: [x, y + h / 2, 0.5], foot: 0.95 }) }
  frame(-5, 8, 5, 6, '#a9dcf2'); s.cut(oval(1.5, 1.85), 0.1, CREAM, [-5, 10.9, 0.52]).cut(oval(0.16, 0.22, 8), 0.05, DARK, [-5.5, 11.2, 0.64]).cut(oval(0.16, 0.22, 8), 0.05, DARK, [-4.5, 11.2, 0.64])
  frame(2, 8.6, 5, 4.4, '#ffd9a0'); s.cut(starOf(1.5), 0.1, RED, [2, 10.7, 0.52]); frame(9, 8, 4.4, 5.6, '#cdeac0'); s.cut([[-1.2, -1.2], [1.2, -1.2], [1.2, 0.3], [0, 1.5], [-1.2, 0.3]], 0.1, BLUE, [9, 10.6, 0.52])
  s.part().box([3.4, 3.8, 3.4], l.trim, [-10.6, 0, 2.2]).box([2.6, 0.9, 0.2], WOOD, [-10.6, 2.2, 3.92]) // night table and lamp
  s.turned([[0.9, 0], [0.9, 0.2], [0.24, 0.5], [0.24, 1.5]], WOOD, [-10.6, 3.8, 2.2]).turned([[1.35, 0], [0.8, 1.6], [0, 1.62]], '#ffe6a6', [-10.6, 5.3, 2.2], { gloss: 1.75, foot: 0.95 })

  // ── behind the player (+z): the door, a chest of drawers, a doll's house, a measuring stick ──
  s.part().wall(Math.PI, Z); s.box([8.4, 17, 0.7], l.trim, [-15, 0, 0.4]).box([7, 16, 0.5], l.cloth, [-15, 0, 0.62], { foot: 0.9 }); for (const y of [2, 9]) s.box([5, 5.4, 0.2], shade(l.cloth, 1.2), [-15, y, 0.86], { foot: 0.9 }); s.ball([0.42, 0.42, 0.42], YELLOW, [-12.2, 7.6, 1.2], { gloss: 0.9 })
  s.box([2, 14, 0.24], CREAM, [-8, 2.4, 0.42], { foot: 0.95 }); for (let i = 0; i < 9; i++) s.box([i % 2 ? 0.7 : 1.2, 0.18, 0.12], RED, [-8.5 + (i % 2 ? 0 : 0.25), 3.4 + i * 1.4, 0.58])
  s.part().box([10, 5.8, 3.6], shade(l.trim, 0.97), [3, 0.4, 2.2]); for (const y of [0.9, 3.4]) for (const x of [0.6, 5.4]) s.box([4.4, 2.2, 0.3], TOYS[(y > 2 ? 2 : 0) + (x > 2 ? 1 : 0)]!, [x, y, 4.06], { gloss: 0.4 }).ball([0.24, 0.24, 0.24], CREAM, [x, y + 1.1, 4.32], { gloss: 0.8 })
  s.box([5, 3.6, 2.8], '#ffe0b0', [3, 6.2, 2.2]).cut([[-3.1, 0], [3.1, 0], [0, 2.6]], 3.3, RED, [3, 9.8, 0.55]) // the doll's house
  for (const [x, y] of [[1.6, 7.9], [4.4, 7.9]] as const) s.box([1, 1.1, 0.14], BLUE, [x, y, 3.64]); s.box([1, 1.9, 0.14], WOOD, [3, 6.2, 3.64])
  s.part(); shelf(s, 18, 3, 2, l.trim); for (let c = 0; c < 3; c++) { books(s, 13.8 + c * 3, 3.1, 1.6, 2.4, c + 4); s.box([2.3, 1.7, 2], TOYS[(c * 2 + 1) % 6]!, [15 + c * 3, 0.55, 1.75], { gloss: 0.2 }) }

  // ── on the left (-x): the sunny window, the blackboard, the toy box ──
  s.part().wall(Math.PI / 2, X); windowOf(s, l, -SUN_WINDOW.z, SUN_WINDOW.half, SUN_WINDOW.lo - FLOOR, SUN_WINDOW.hi - FLOOR)
  s.part().box([10, 6.6, 0.4], WOOD, [15, 6, 0.3]).box([9, 5.6, 0.14], '#2f5548', [15, 6.5, 0.48], { gloss: 0.05 }).cut(oval(1.2, 1.5), 0.04, '#e8f2ea', [12.8, 9.2, 0.6]).cut(starOf(1), 0.04, '#ffe58a', [16, 10.4, 0.6]).cut([[-1.4, -0.2], [1.4, -0.2], [1.4, 0.2], [-1.4, 0.2]], 0.04, '#f2a9b4', [16.6, 8, 0.6])
  s.box([9, 0.3, 0.9], WOOD, [15, 5.7, 0.75]); s.part().box([8, 3.6, 4.4], BLUE, [-4, 0, 2.8], { gloss: 0.5 }).box([8.4, 0.6, 4.7], shade(BLUE, 1.25), [-4, 3.6, 2.8], { gloss: 0.5 }).cut(starOf(1.1), 0.12, YELLOW, [-4, 1.9, 5], { gloss: 0.5 })
  s.part().stand(-X + 2.9, 6.6, Math.PI / 2, 0.8, 4.2); plush(s, '#e9a7b6', '#fff0ea', true)

  // ── hung up high: only a tall phone sees them ──
  for (const [turn, far, half] of [[0, Z, 22], [Math.PI, Z, 22]] as const) { s.part().wall(turn, far); for (let i = 0; i < 15; i++) { const t = (i / 14) * 2 - 1; s.cut([[-1.1, 0], [0, -2.2], [1.1, 0]].reverse() as [number, number][], 0.05, TOYS[i % 6]!, [t * half, 24.4 - 2.6 * (1 - t * t), 0.7 + (i % 2) * 0.12]) } }
  s.part().stand(-25, -24, 0.6, 1, 18).ball([2.7, 3, 2.7], RED, [0, 4, 0], { gloss: 0.6 }).turned([[0.7, 0], [0.9, 1], [0.7, 1.02]], WOOD, [0, -1.4, 0]).ring(2.66, 0.2, CREAM, [0, 4, 0], { turn: [Math.PI / 2, 0, 0] })

  // ── on the floor round the rug: a wooden railway with its train, toys in the corners ──
  s.part(); const R = 32, ring = (r0: number, r1: number, y: number, c: string): void => { for (let i = 0; i < R; i++) { const p = (q: number, r: number): number[] => [Math.cos((q / R) * Math.PI * 2) * r, FLOOR + y, Math.sin((q / R) * Math.PI * 2) * r]; k.frame = null; k.face([p(i, r0), p(i + 1, r0), p(i + 1, r1), p(i, r1)], [up, up, up, up], c, [0.9, 0.9, 0.9, 0.9], 0.1) } }
  for (let i = 0; i < R; i++) { const a = (i / R) * Math.PI * 2; s.stand(Math.sin(a) * 22.7, Math.cos(a) * 22.7, a); k.add(new PlaneGeometry(0.6, 2.3), WOOD, { at: [0, 0.12, 0], turn: [-Math.PI / 2, 0, 0] }) }
  ring(21.85, 22.15, 0.2, shade(WOOD, 0.75)); ring(23.25, 23.55, 0.2, shade(WOOD, 0.75))
  const wagon = (a: number, c: string, engine: boolean): void => {
    s.part().stand(Math.sin(a) * 22.7, Math.cos(a) * 22.7, a).box([3.6, 0.5, 1.8], WOOD, [0, 0.7, 0]); for (const x of [-1.1, 1.1]) for (const z of [-0.85, 0.85]) k.add(new CircleGeometry(0.6, 7), YELLOW, { at: [x, 0.62, z * 1.1], turn: [0, z < 0 ? Math.PI : 0, 0] })
    if (engine) s.box([1.5, 2.3, 1.7], c, [-0.95, 1.2, 0]).box([1.9, 0.3, 2.1], YELLOW, [-0.95, 3.5, 0]).turned([[0.78, -1.1], [0.78, 1], [0.5, 1.15], [0, 1.2]], c, [0.75, 2, 0], { turn: [0, 0, -Math.PI / 2] }).turned([[0.24, 0], [0.24, 0.8], [0.42, 1.2], [0.3, 1.22]], YELLOW, [1.2, 2.6, 0])
    else s.box([3.2, 1.3, 1.7], c, [0, 1.2, 0]).ball([0.6, 0.72, 0.6], CREAM, [-0.8, 2.7, 0]).ball([0.6, 0.72, 0.6], shade(c, 1.4), [0.7, 2.7, 0])
  }
  wagon(2.5, RED, true); wagon(2.32, GREEN, false); wagon(2.14, BLUE, false)
  s.part().stand(-24, -14, 0.9); cube(s, 3, RED, [0, 0, 0]); cube(s, 2.8, YELLOW, [3.1, 0, 0.5], 0.3); cube(s, 2.6, BLUE, [1.4, 3, 0.2], 0.5); s.cut([[-1.4, 0], [1.4, 0], [0, 2]], 1.4, GREEN, [1.4, 5.6, -0.5]) // big blocks
  s.part().stand(-24, -21.5, 0.8, 1.25); plush(s, '#c78a50', '#f0d3a2', false) // the big bear
  s.part().stand(26, -9); for (let i = 0; i < 6; i++) k.add(new SphereGeometry(2.3, 2, 6, (i / 6) * Math.PI * 2, Math.PI / 3), i % 2 ? CREAM : [RED, BLUE, YELLOW][i >> 1]!, { at: [0, 2.3, 0], turn: [0.5, 0.4, 0.3], gloss: 0.7, foot: 0.65 }) // a ball
  s.part().stand(25, 17, -0.5).turned([[2.3, 0], [2.3, 0.4], [0.35, 0.5], [0.35, 6]], WOOD, [0, 0, 0]).ball([0.75, 0.75, 0.75], RED, [0, 6.4, 0]); [RED, YELLOW, GREEN, BLUE, VIOLET].forEach((c, i) => s.ring(1.55 - i * 0.2, 0.58, c, [0, 1 + i * 0.98, 0], { turn: [Math.PI / 2, 0, 0], gloss: 0.7 })) // stacking rings
  s.part().stand(-25, 20, 2.1, 1.1) // the rocking horse
  s.ball([2.1, 1.15, 1], CREAM, [0, 4, 0]).ball([0.7, 1.3, 0.6], CREAM, [1.8, 5.4, 0], { turn: [0, 0, -0.5] }).ball([1, 0.6, 0.55], CREAM, [2.7, 6.3, 0], { turn: [0, 0, -0.35] }).box([1.7, 0.4, 2.1], RED, [-0.1, 4.95, 0]).ball([0.35, 1.2, 0.3], RED, [1.35, 5.9, 0], { turn: [0, 0, -0.45] }).ball([0.4, 1.2, 0.4], RED, [-2.3, 3.7, 0], { turn: [0, 0, -0.5] })
  for (const e of [-1, 1]) { for (const x of [-1.3, 1.3]) s.box([0.5, 3, 0.45], CREAM, [x * 1.1, 0.8, e * 0.75], { turn: [0, 0, x * 0.16] }); s.ring(7, 0.24, BLUE, [0, 7.3, e * 0.8], { turn: [0, 0, -Math.PI / 2 - 0.42] }, 0.84); s.ball([0.1, 0.14, 0.08], DARK, [2.75, 6.5, e * 0.5]) }
  s.part().stand(14, 25, -2.6, 1.1).turned([[1.9, 0], [2.4, 1.6], [2.2, 1.7], [1.7, 0.5]], WOOD, [0, 0, 0]); [[-0.9, 0.3, RED], [0.8, 0.5, BLUE], [0, -0.9, YELLOW], [0.1, 0.4, GREEN]].forEach(([x, z, c], i) => s.ball([0.85, 1.05, 0.85], c as string, [x as number, 1.7 + (i === 3 ? 0.9 : 0), z as number], { gloss: 0.7, turn: [0.3 * i, 0, 0.4 - i * 0.2] })) // a nest of eggs
  k.frame = null; return k
}

/** The highest the camera ever stands over the squares (a tall phone, seen steeply), with room to spare. */
const CAMERA_TOP = 45
/** Leaves out every face that no camera inside `CAMERA_ROOM` could ever look at: backs, undersides, what stands against a wall. */
const onlySeen = (g: BufferGeometry): BufferGeometry => {
  const p = g.attributes.position!.array, ix = g.index!.array, starts = g.userData.parts as number[], keep: number[] = [], parts: number[] = [], n = new Map<number, number>(); let at = 0
  for (let i = 0; i < ix.length; i += 3) {
    if (i === starts[at]) { parts.push(keep.length); at++ }
    const [a, b, c] = [ix[i]! * 3, ix[i + 1]! * 3, ix[i + 2]! * 3] as [number, number, number], ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, best = Math.hypot(nx, nz) * CAMERA_ROOM + Math.max(0, ny * CAMERA_TOP)
    if (best - (nx * p[a]! + ny * p[a + 1]! + nz * p[a + 2]!) > 1e-9) for (const v of [ix[i]!, ix[i + 1]!, ix[i + 2]!]) { if (!n.has(v)) n.set(v, n.size); keep.push(n.get(v)!) }
  }
  const o = new BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes) as [string, BufferAttribute][]) { const S = a.itemSize, src = a.array, out = new (src.constructor as Float32ArrayConstructor)(n.size * S); for (const [from, to] of n) for (let q = 0; q < S; q++) out[to * S + q] = src[from * S + q]!; o.setAttribute(name, new BufferAttribute(out, S, a.normalized)) }
  o.setIndex(keep); o.userData.parts = parts; g.dispose(); return o
}
/** The room as one geometry; `userData.parts`: where in its index each thing begins. */
export const roomGeometry = (world: number): BufferGeometry => onlySeen(buildRoom(world).build())
