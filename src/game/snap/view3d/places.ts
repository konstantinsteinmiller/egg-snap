// What stands on and round the board of a place (roadmap "Places and formations", owner 28 Dec 2026): the bars at its
// edge, a slice of toast, the gutters beside the lane, the goals of the rink, the pan's handle, the pigeon. All out of
// the kit's own shapes. What blocks a piece is exactly the bar that is drawn: `bar` gets the segment's own length.
import { CatmullRomCurve3, ExtrudeGeometry, Matrix4, Shape, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import type { PlaceId } from '../stages/types'
import { WALL_THICKNESS } from '../mechanics/walls'
import { Kit } from './kit'
import { SLAB } from './slab'

const T = WALL_THICKNESS, { PI, sin, round, max } = Math
const tube = (pts: number[][], r: number, seg = 24): TubeGeometry => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(p[0], p[1], p[2]))), seg, r, 8)
const lying: [number, number, number] = [0, 0, PI / 2]

/** The bars, each `L` long from end to end (its round ends reach T/2 further), along x round the origin, foot on 0. */
const BARS: Readonly<Record<string, (k: Kit, L: number) => void>> = {
  // a garden fence of toy pickets
  fence: (k, L) => {
    const W = L + T, n = max(3, round(W / 0.27)); for (const y of [0.16, 0.36]) k.box(W - 0.06, 0.06, 0.08, 0.02, '#e9d8b4', { at: [0, y, 0], gloss: 0.4 })
    for (let i = 0; i < n; i++) { const x = (i + 0.5 - n / 2) * (W / n), c = i % 2 ? '#fff4dc' : '#e2563c', s = new Shape(); s.moveTo(-0.09, 0); s.lineTo(0.09, 0); s.lineTo(0.09, 0.42); s.lineTo(0, 0.54); s.lineTo(-0.09, 0.42); s.closePath(); k.add(new ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2 }), c, { at: [x, 0, -0.045], gloss: 0.5, foot: 0.6 }) }
  },
  // the blown-up bumper children get on a bowling lane
  bumper: (k, L) => {
    const n = max(2, round(L / 0.5)); k.turned([[0, -L / 2 - T / 2], [T * 0.34, -L / 2 - T * 0.4], [T / 2, -L / 2], [T / 2, L / 2], [T * 0.34, L / 2 + T * 0.4], [0, L / 2 + T / 2]], '#e2452e', { at: [0, 0.2, 0], turn: lying, gloss: 0.9, foot: 0.6 }, 20)
    for (let i = 0; i < n; i++) k.torus(T / 2 - 0.012, 0.035, '#ffd23f', { at: [(i + 0.5 - n / 2) * (L / n), 0.2, 0], turn: [0, PI / 2, 0], gloss: 0.9, foot: 0.7 })
    for (const s of [-1, 1]) k.box(0.1, 0.1, T * 0.9, 0.03, '#7c2418', { at: [s * L * 0.4, 0.045, 0], gloss: 0.5 })
  },
  // two slices, leaning on nothing but their crust
  toast: (k, L) => {
    const W = L + T, n = max(1, round(W / 0.95)), w = W / n
    const slice = (g: number, y0: number): Shape => { const a = w / 2 - 0.01 - g, h = 0.62 - g, s = new Shape(); s.moveTo(-a + 0.05, y0); s.lineTo(a - 0.05, y0); s.quadraticCurveTo(a, y0, a, y0 + 0.06); s.lineTo(a - 0.03, 0.36); s.bezierCurveTo(a + 0.05, 0.44, a + 0.02, h, a - 0.16, h); s.lineTo(-a + 0.16, h); s.bezierCurveTo(-a - 0.02, h, -a - 0.05, 0.44, -a + 0.03, 0.36); s.lineTo(-a, y0 + 0.06); s.quadraticCurveTo(-a, y0, -a + 0.05, y0); return s }
    for (let i = 0; i < n; i++) { const x = (i + 0.5 - n / 2) * w; k.add(new ExtrudeGeometry(slice(0.02, 0), { depth: T * 0.7, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 8 }), '#a8612a', { at: [x, 0, -T * 0.35], gloss: 0.15, foot: 0.6 }).add(new ExtrudeGeometry(slice(0.085, 0.07), { depth: T + 0.02, bevelEnabled: false, curveSegments: 8 }), (px, py) => (sin(px * 41) * sin(py * 37 + px * 11) > 0.5 ? '#d99a4c' : '#f0c27c'), { at: [x, 0, -T / 2 - 0.01], gloss: 0.08, foot: 0.8 }) }
  },
  // a rolling pin, laid across the edge
  pin: (k, L) => {
    const b = L / 2 - 0.2, r = T / 2; k.turned([[0, -b], [r * 0.9, -b], [r, -b + 0.05], [r, b - 0.05], [r * 0.9, b], [0, b]], (x, y, z) => (sin(z * 60 + sin(x * 3) * 2 + y * 40) > 0.7 ? '#cf9350' : '#e3b173'), { at: [0, r + 0.09, 0], turn: lying, gloss: 0.5, foot: 0.55 }, 24)
    for (const s of [-1, 1]) k.turned([[0, 0], [0.05, 0], [0.05, 0.06], [0.085, 0.12], [0.085, 0.24], [0.05, 0.32], [0, 0.33]], '#c2432f', { at: [s * (b - 0.01), r + 0.09, 0], turn: [0, 0, -s * PI / 2], gloss: 0.8, foot: 0.7 }, 16).box(0.09, 0.13, T * 0.8, 0.02, '#8a5a2c', { at: [s * b * 0.6, 0.05, 0] })
  },
  // the rink's boards: white, a yellow kick strip, a blue cap; low, so that nothing hides behind them
  boards: (k, L) => {
    const W = L + T, n = max(1, round(W / 1.2)); k.box(W, 0.3, T * 0.8, 0.04, '#f7fbff', { at: [0, 0.15, 0], gloss: 0.8, foot: 0.75 }).box(W + 0.01, 0.085, T * 0.86, 0.02, '#ffc93c', { at: [0, 0.05, 0], gloss: 0.7, foot: 0.8 }).box(W + 0.02, 0.07, T, 0.03, '#3478c4', { at: [0, 0.325, 0], gloss: 0.8, foot: 0.9 })
    for (let i = 1; i < n; i++) k.box(0.03, 0.18, T * 0.84, 0, '#b9cbd8', { at: [(i - n / 2) * (W / n), 0.19, 0], gloss: 0.4 })
  },
  // a park bench's armrest: iron scrolls, a wooden top
  iron: (k, L) => {
    const W = L + T, n = max(2, round(W / 0.75)), IRON = '#2f3a40'
    k.box(W, 0.08, T * 0.95, 0.035, (x, y, z) => (sin(z * 50 + sin(x * 4) * 2 + y) > 0.6 ? '#8f5f34' : '#a87440'), { at: [0, 0.42, 0], gloss: 0.5, foot: 0.9 }).box(W - 0.05, 0.05, 0.08, 0.02, IRON, { at: [0, 0.05, 0], gloss: 0.5 })
    for (let i = 0; i <= n; i++) k.box(0.055, 0.38, 0.09, 0.02, IRON, { at: [(i / n - 0.5) * (W - 0.12), 0.2, 0], gloss: 0.5 })
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (W - 0.12), q = (W / n) * 0.2; for (const s of [-1, 1]) k.torus(q, 0.022, IRON, { at: [x + s * q * 0.95, 0.225, 0], gloss: 0.6 }) }
  },
  // the workshop's crash barrier
  steel: (k, L) => {
    const W = L + T, n = max(2, round(W / 0.8)), m = max(2, round(W / 0.3)); for (let i = 0; i < n; i++) k.box(0.087, 0.36, T * 0.6, 0.02, '#5c6670', { at: [((i + 0.5) / n - 0.5) * W + 0.011, 0.18, 0], gloss: 0.6, metal: 0.5 })
    k.box(W, 0.13, T * 0.92, 0.05, '#aab4bd', { at: [0, 0.37, 0], gloss: 0.85, metal: 0.7, foot: 0.8 }); k.box(W - 0.02, 0.1, T * 0.72, 0, '#ffc21c', { at: [0, 0.2, 0], gloss: 0.7, foot: 0.7 }); for (let i = 1; i < m; i += 2) k.box(W / m, 0.124, T * 0.84, 0, '#2c2f34', { at: [(i + 0.5 - m / 2) * (W / m), 0.2, 0], gloss: 0.7, foot: 0.7 })
  },
  // the kerb of a mini golf course: a squared beam on blocks, a bolt here and there
  timber: (k, L) => {
    const W = L + T, n = max(2, round(W / 0.8)); k.box(W, 0.26, T * 0.88, 0.05, (x, y, z) => (sin(z * 46 + sin(x * 5) * 2.2 + y * 30) > 0.62 ? '#b57a3c' : '#cf9350'), { at: [0, 0.2, 0], gloss: 0.4, foot: 0.6 })
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * W; k.box(0.2, 0.09, T, 0.02, '#7d4f26', { at: [x, 0.045, 0], gloss: 0.3 }).turned([[0.05, 0], [0.045, 0.02], [0, 0.03]], '#e8b13a', { at: [x, 0.328, 0], metal: 0.7, gloss: 0.9, foot: 1 }, 12) }
  },
  // the advertising boards beside a pitch
  hoarding: (k, L) => {
    const W = L + T, n = max(2, round(W / 0.62)), w = W / n, C = ['#d9453c', '#f7f4ea', '#2f6fc0', '#ffc93c']
    k.box(W, 0.06, T * 0.6, 0.02, '#4a545e', { at: [0, 0.03, 0], gloss: 0.5 }).box(W, 0.05, T, 0.02, '#eef2f4', { at: [0, 0.385, 0], gloss: 0.7, foot: 0.9 })
    for (let i = 0; i < n; i++) { const x = (i + 0.5 - n / 2) * w, c = C[i % 4]!, d = C[(i + 2) % 4]!; k.box(w - 0.02, 0.3, T * 0.7, 0.015, c, { at: [x, 0.21, 0], gloss: 0.6, foot: 0.75 }); for (const s of [-1, 1]) k.turned([[0.085, 0], [0.085, 0.014], [0, 0.016]], d, { at: [x, 0.21, s * T * 0.35], turn: [s * PI / 2, 0, 0], gloss: 0.6, foot: 1 }, 16) }
  },
  // the bar one lays on the belt behind one's shopping
  divider: (k, L) => {
    const W = L + T, prism = (w: number, g: number, c: string, x: number): void => { const h = T / 2 + g, s = new Shape(); s.moveTo(-h, 0); s.lineTo(h, 0); s.lineTo(h * 0.22, 0.34 + g); s.lineTo(-h * 0.22, 0.34 + g); s.closePath(); k.add(new ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), c, { at: [x - w / 2, 0, 0], turn: [0, PI / 2, 0], gloss: 0.75, foot: 0.65 }) }
    prism(W - 0.03, -0.02, '#2f9e57', 0); prism(W * 0.62, -0.006, '#fdf8ec', 0); for (const s of [-1, 1]) prism(0.09, 0, '#1f6f3c', s * (W / 2 - 0.045)); for (const s of [-1, 0, 1]) prism(W * 0.12, 0.008, s ? '#ffc93c' : '#d9453c', s * W * 0.19)
  }
}
export const BAR_KINDS = Object.freeze(Object.keys(BARS))
/** One bar from (ax, ay) to (bx, by), board units, standing `y` over the squares. False: no such look. */
export const bar = (k: Kit, look: string | undefined, [ax, ay, bx, by]: readonly number[], U: number, y = 0): boolean => {
  const b = look ? BARS[look] : undefined; if (!b) return false
  const was = k.frame; k.frame = new Matrix4().makeRotationY(-Math.atan2(by! - ay!, bx! - ax!)).setPosition((ax! + bx!) / 2 - U / 2, y, (ay! + by!) / 2 - U / 2)
  b(k, Math.hypot(bx! - ax!, by! - ay!)); k.frame = was; return true
}

/** A goal with a net on hoops behind the board's far edge: its mouth `2w` wide round `x`, the line at -z, posts `h` high. */
export const netted = (k: Kit, x0: number, w: number, z: number, h: number, POST: string, NET: string): void => {
  for (const s of [-1, 1]) k.turned([[0.075, 0], [0.075, h], [0.05, h + 0.05], [0, h + 0.06]], POST, { at: [x0 + s * w, 0.06, -z], gloss: 0.8, foot: 0.7 }, 14)
  k.add(tube([[x0 - w, h, -z], [x0, h, -z], [x0 + w, h, -z]], 0.06), POST, { gloss: 0.8, foot: 1 }); for (let i = 0; i <= 8; i++) { const x = (i / 8 - 0.5) * 2 * w; k.add(tube([[x0 + x, h, -z], [x0 + x * 0.97, h * 0.72, -z - 0.42], [x0 + x * 0.95, -SLAB + 0.05, -z - 0.7]], 0.016, 8), NET, { gloss: 0.3, foot: 0.8 }) }
  for (const [y, d] of [[0.72, 0.4], [0.36, 0.55], [0, 0.62]] as const) k.add(tube([[x0 - w * 0.96, y, -z - d], [x0, y, -z - d - 0.02], [x0 + w * 0.96, y, -z - d]], 0.016, 8), NET, { gloss: 0.3, foot: 0.8 })
}
/** What a goal is worth: a round sign with "×2" on it, its middle on 0, facing the player (the football pitch). */
export const worthTwo = (): Kit => {
  const k = new Kit(), INK = '#2b1a10', two: number[][] = [[0.02, 0.1, 0.075], [0.06, 0.18, 0.075], [0.15, 0.2, 0.075], [0.22, 0.13, 0.075], [0.19, 0.03, 0.075], [0.03, -0.15, 0.075]]
  k.turned([[0.4, -0.03], [0.4, 0.028], [0, 0.03]], '#fff4dc', { turn: [PI / 2, 0, 0], gloss: 0.7, foot: 1 }, 32).torus(0.4, 0.05, '#e2452e', { gloss: 0.85, foot: 0.85 })
  for (const s of [-1, 1]) k.box(0.24, 0.065, 0.05, 0.015, INK, { at: [-0.16, -0.02, 0.055 + s * 0.005], turn: [0, 0, s * PI / 4], gloss: 0.4, foot: 1 }); k.add(tube(two, 0.035, 28), INK, { gloss: 0.4, foot: 1 }).box(0.24, 0.065, 0.05, 0.015, INK, { at: [0.125, -0.165, 0.07], gloss: 0.4, foot: 1 }); return k
}
/** (On a wide screen the rival sits at the board's left, down to z = 1: nothing of a place stands there.)
 *  The windmill beside the mini golf course: its tower, and the sails about their own hub (they face the player). */
export const MILL = { x: 5.8, z: 0.5, hub: 1.5, out: 0.5 } as const
export const millKits = (): [Kit, Kit] => {
  const t = new Kit(), s = new Kit(), RED = '#d9453c', y = -SLAB; t.turned([[0, 0], [0.66, 0], [0.66, 0.12], [0.58, 0.16]], '#8b949c', { at: [0, y, 0], gloss: 0.3 }, 8).turned([[0.56, 0.16], [0.4, 1.62]], '#fdf6e4', { at: [0, y, 0], gloss: 0.4, foot: 0.7 }, 8).turned([[0.52, 1.6], [0.5, 1.68], [0.24, 2.08], [0, 2.22]], RED, { at: [0, y, 0], gloss: 0.6, foot: 0.7 }, 8)
  t.box(0.3, 0.5, 0.1, 0.04, '#7a4a22', { at: [0, y + 0.41, 0.49], gloss: 0.4 }).box(0.2, 0.2, 0.08, 0.03, '#3b6f8a', { at: [0, y + 1.1, 0.42], gloss: 0.9 }).turned([[0.07, 0], [0.07, 0.28], [0, 0.29]], '#6a4526', { at: [0, MILL.hub, 0.24], turn: [PI / 2, 0, 0] }, 12)
  s.turned([[0.11, -0.05], [0.11, 0.05], [0, 0.09]], '#e8b13a', { turn: [PI / 2, 0, 0], metal: 0.6, gloss: 0.9 }, 16); for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, c = Math.cos(a), q = sin(a); s.box(0.86, 0.05, 0.05, 0.015, '#7a4a22', { at: [c * 0.48, q * 0.48, 0], turn: [0, 0, a], gloss: 0.4 }).box(0.6, 0.2, 0.03, 0.01, i % 2 ? RED : '#fdf6e4', { at: [c * 0.6 - q * 0.13, q * 0.6 + c * 0.13, 0.005], turn: [0, 0, a], gloss: 0.5, foot: 0.85 }) }
  return [t, s]
}
/** The flag of a mini golf hole, its foot on 0. */
export const golfFlag = (c: string): Kit => { const s = new Shape(); s.moveTo(0, 0); s.lineTo(0.42, -0.14); s.lineTo(0, -0.28); s.closePath(); return new Kit().turned([[0.028, 0], [0.028, 1.12], [0.045, 1.14], [0.03, 1.19], [0, 1.2]], '#fdfaf0', { gloss: 0.7, foot: 0.7 }, 10).add(new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), c, { at: [0.02, 1.1, -0.015], gloss: 0.5, foot: 0.8 }) }
/** Two cog wheels beside Clank's board, each about its own axle; the arm drives them. The wheel at (x, z) with `n` teeth, `r` to the middle of a tooth. */
export const COGS = [{ x: -5.72, z: 2.75, r: 0.84, n: 14, c: '#c9a13a' }, { x: -5.5, z: 1.5, r: 0.42, n: 7, c: '#8d98a3' }] as const
export const cog = ({ r, n, c }: (typeof COGS)[number]): Kit => {
  const k = new Kit(), y = -SLAB; k.turned([[0, 0.06], [r - 0.07, 0.06], [r - 0.07, 0.3], [r - 0.2, 0.34], [r * 0.45, 0.28], [0.14, 0.28], [0.14, 0.44], [0, 0.46]], c, { at: [0, y, 0], metal: 0.6, gloss: 0.8, foot: 0.6 }, 28)
  for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; k.box(0.16, 0.2, 0.15, 0.03, c, { at: [Math.cos(a) * r, y + 0.19, sin(a) * r], turn: [0, -a, 0], metal: 0.6, gloss: 0.8, foot: 0.7 }) }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; k.turned([[0.055 + r * 0.03, 0], [0.05 + r * 0.03, 0.02], [0, 0.03]], '#3b444d', { at: [Math.cos(a) * r * 0.62, y + 0.3, sin(a) * r * 0.62], gloss: 0.5 }, 10) } return k
}

/** What else stands there, for a board of `U`: added to the stage's own still parts. */
const AROUND: Readonly<Partial<Record<PlaceId, (k: Kit, U: number) => void>>> = {
  // the gutters: two dark troughs on the table, just as wide as what the board leaves open
  bowling: (k, U) => { const L = U + 0.64, w = 0.7 + 0.22, y = -SLAB; for (const s of [-1, 1]) { const x = s * (U / 2 + 0.32 - w / 2); k.box(w - 0.04, 0.07, L - 0.03, 0.02, '#3a4048', { at: [x, y + 0.045, 0], gloss: 0.85, metal: 0.3, foot: 1 }).box(0.09, 0.24, L, 0.03, '#8d98a3', { at: [x + s * (w / 2 - 0.045), y + 0.13, 0], gloss: 0.85, metal: 0.6, foot: 0.7 }); for (let i = 0; i < 5; i++) k.box(w - 0.16, 0.022, 0.05, 0, '#59616b', { at: [x - s * 0.04, y + 0.086, (i - 2) * 1.7], gloss: 0.7 }) } },
  // two goals behind their mouths: the rival's with a net on hoops, the player's only posts, or it would hide the goalie
  rink: (k, U) => { const z = U / 2 + 0.17, RED = '#d9453c'; netted(k, 0, 1.3, z, 0.95, RED, '#e8eef2')
    for (const x of [-1.95, 1.95]) k.turned([[0.075, 0], [0.075, 0.34], [0.05, 0.39], [0, 0.4]], RED, { at: [x, 0.06, z], gloss: 0.8, foot: 0.7 }, 14) },
  // two bollards with a rope, a lifebuoy, a tug that waits for its cargo
  harbour: (k) => { const y = -SLAB, ROPE = '#dcb878', RED = '#e2452e'
    for (const z of [1.45, 2.75]) k.turned([[0, 0], [0.3, 0], [0.3, 0.07], [0.18, 0.13], [0.16, 0.42], [0.27, 0.5], [0.26, 0.6], [0.12, 0.66], [0, 0.67]], '#38434d', { at: [-5.35, y, z], gloss: 0.7, metal: 0.4, foot: 0.6 }, 22)
    k.add(tube([[-5.3, y + 0.32, 1.63], [-5.12, y + 0.1, 1.9], [-5.32, y + 0.07, 2.1], [-5.14, y + 0.1, 2.3], [-5.3, y + 0.32, 2.57]], 0.05, 40), ROPE, { gloss: 0.2, foot: 0.7 }); for (const z of [1.45, 2.75]) k.torus(0.2, 0.05, ROPE, { at: [-5.35, y + 0.32, z], turn: [PI / 2, 0, 0], gloss: 0.2 })
    k.torus(0.36, 0.115, '#fdf8ec', { at: [-5.5, y + 0.115, 3.8], turn: [PI / 2, 0, 0], gloss: 0.7, foot: 0.7 }); for (let i = 0; i < 4; i++) k.torus(0.36, 0.126, RED, { at: [-5.5, y + 0.126, 3.8], turn: [PI / 2, 0, (i * PI) / 2 + 0.2], gloss: 0.7, foot: 0.7 }, PI / 5)
    // the tug lies on its keel, bow to the right-hand back
    const was = k.frame; k.frame = new Matrix4().makeRotationY(0.95).setPosition(5.9, y, 1.2); const hull = (g: number): Shape => { const s = new Shape(), a = 0.44 + g, b = 1.05 + g; s.moveTo(-b, -a * 0.8); s.quadraticCurveTo(-b, -a, -b + 0.25, -a); s.lineTo(0.3, -a); s.quadraticCurveTo(b, -a * 0.7, b + 0.12, 0); s.quadraticCurveTo(b, a * 0.7, 0.3, a); s.lineTo(-b + 0.25, a); s.quadraticCurveTo(-b, a, -b, a * 0.8); s.closePath(); return s }
    const layer = (g: number, h: number, at: number, c: string): void => { k.add(new ExtrudeGeometry(hull(g), { depth: h, bevelEnabled: false, curveSegments: 8 }), c, { at: [0, at, 0], turn: [-PI / 2, 0, 0], gloss: 0.7, foot: 0.75 }) }
    layer(-0.1, 0.16, 0, '#8f2f22'); layer(-0.02, 0.26, 0.14, '#2f6fc0'); layer(0.03, 0.07, 0.4, '#fdf8ec'); layer(-0.07, 0.02, 0.47, '#c99a5c')
    k.box(0.72, 0.42, 0.52, 0.06, '#fdf8ec', { at: [-0.2, 0.68, 0], gloss: 0.7 }).box(0.84, 0.07, 0.62, 0.03, RED, { at: [-0.2, 0.92, 0], gloss: 0.7, foot: 0.9 }).turned([[0.14, 0], [0.13, 0.42], [0.16, 0.44], [0.16, 0.5], [0, 0.5]], '#ffc93c', { at: [-0.32, 0.94, 0], gloss: 0.7, foot: 0.7 }, 18).torus(0.138, 0.03, '#2b2f36', { at: [-0.32, 1.26, 0], turn: [PI / 2, 0, 0] })
    for (const s of [-1, 1]) for (const x of [-0.38, -0.08]) k.turned([[0.085, 0], [0.085, 0.02], [0, 0.025]], '#3b6f8a', { at: [x, 0.72, s * 0.258], turn: [s * PI / 2, 0, 0], gloss: 0.95, foot: 1 }, 16); k.box(0.02, 0.16, 0.34, 0, '#3b6f8a', { at: [0.165, 0.74, 0], gloss: 0.95, foot: 1 }); for (const s of [-1, 1]) k.torus(0.13, 0.05, '#2b2f36', { at: [0.25, 0.27, s * 0.5], gloss: 0.3 }); k.frame = was },
  // the till on one side, somebody's basket on the other
  checkout: (k) => { const y = -SLAB, was = k.frame; k.frame = new Matrix4().makeRotationY(-0.32).setPosition(5.95, y, 1.2)
    k.box(1.5, 0.34, 1.2, 0.06, '#3f4a55', { at: [0, 0.17, 0], gloss: 0.6 }).box(1.36, 0.16, 0.03, 0.01, '#6b7782', { at: [0, 0.18, 0.605], gloss: 0.7 }).turned([[0.04, 0], [0.04, 0.03], [0, 0.035]], '#e8b13a', { at: [0, 0.18, 0.622], turn: [PI / 2, 0, 0], metal: 0.7, gloss: 0.9 }, 14).box(1.3, 0.34, 0.95, 0.08, '#e2563c', { at: [0, 0.48, -0.05], gloss: 0.8, foot: 0.7 })
    k.box(1.1, 0.04, 0.6, 0.015, '#fdf8ec', { at: [0, 0.7, 0.05], turn: [0.24, 0, 0], gloss: 0.6 }); for (let i = 0; i < 12; i++) { const u = (i % 4) - 1.5, v = Math.floor(i / 4) - 1; k.box(0.17, 0.07, 0.13, 0.025, i === 11 ? '#2f9e57' : i === 3 ? '#ffc93c' : '#59656f', { at: [u * 0.23, 0.745 - v * 0.043, 0.055 + v * 0.18], turn: [0.24, 0, 0], gloss: 0.7, foot: 0.85 }) }
    k.box(0.12, 0.42, 0.1, 0.03, '#3f4a55', { at: [0, 0.82, -0.4] }).box(0.98, 0.42, 0.12, 0.05, '#3f4a55', { at: [0, 1.14, -0.38], turn: [-0.14, 0, 0], gloss: 0.7 }).box(0.84, 0.28, 0.02, 0.008, '#9ff0b4', { at: [0, 1.15, -0.315], turn: [-0.14, 0, 0], gloss: 0.95, foot: 1 }); for (const [x, w] of [[-0.22, 0.22], [0.05, 0.12], [0.24, 0.16]] as const) k.box(w, 0.09, 0.015, 0, '#1c5a35', { at: [x, 1.15, -0.303], turn: [-0.14, 0, 0], foot: 1 })
    k.box(0.34, 0.34, 0.012, 0, '#ffffff', { at: [0.42, 0.84, -0.19], turn: [-0.3, 0, 0.06], gloss: 0.1, foot: 0.9 }); k.frame = new Matrix4().makeRotationY(0.25).setPosition(-5.6, y, 2.6)
    // the basket: slats all round, a handle laid over
    const B = '#2f6fc0'; k.box(1.3, 0.05, 0.86, 0.02, '#1f4f8c', { at: [0, 0.03, 0], gloss: 0.6 }).box(1.44, 0.08, 0.06, 0.02, B, { at: [0, 0.5, 0.47], gloss: 0.7 }).box(1.44, 0.08, 0.06, 0.02, B, { at: [0, 0.5, -0.47], gloss: 0.7 }); for (const s of [-1, 1]) k.box(0.06, 0.081, 0.89, 0.02, B, { at: [s * 0.692, 0.5, 0], gloss: 0.7 })
    for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) k.box(0.08, 0.46, 0.03, 0.01, B, { at: [(i - 3.5) * 0.175, 0.26, s * 0.445], turn: [s * 0.09, 0, 0], gloss: 0.6 }); for (let i = 0; i < 4; i++) k.box(0.03, 0.46, 0.08, 0.01, B, { at: [s * 0.665, 0.26, (i - 1.5) * 0.2], turn: [0, 0, -s * 0.09], gloss: 0.6 }) }
    k.add(tube([[-0.68, 0.54, 0], [-0.45, 0.95, 0], [0, 1.1, 0], [0.45, 0.95, 0], [0.68, 0.54, 0]], 0.04), '#2b2f36', { gloss: 0.6 })
    k.box(0.32, 0.6, 0.32, 0.02, '#fdfdfb', { at: [-0.38, 0.36, -0.16], gloss: 0.6 }).box(0.345, 0.2, 0.345, 0.02, '#4f9fd8', { at: [-0.38, 0.52, -0.16], gloss: 0.6 }).box(0.3, 0.14, 0.05, 0.01, '#fdfdfb', { at: [-0.38, 0.72, -0.16], gloss: 0.6 })
    for (const [x, z, c] of [[0.02, 0.22, '#d9453c'], [0.32, 0.24, '#7fbf3a'], [-0.28, 0.24, '#d9453c']] as const) k.add(new SphereGeometry(0.17, 16, 12), c, { at: [x, 0.42, z], gloss: 0.85, foot: 0.7 }).turned([[0.015, 0], [0.015, 0.08], [0, 0.085]], '#5a3a1c', { at: [x, 0.57, z] }, 6)
    k.turned([[0, -0.6], [0.07, -0.56], [0.105, -0.4], [0.105, 0.4], [0.07, 0.56], [0, 0.6]], (px, py, pz) => (sin((px + py) * 26 + pz * 4) > 0.55 ? '#f3d29a' : '#c98a42'), { at: [0.2, 0.62, -0.18], turn: [0, 0.18, -PI / 2 + 0.55], gloss: 0.25, foot: 0.8 }, 14); k.frame = was },
  // pipes with a valve on the right; on the left the arm's two cog wheels turn (props.ts)
  forge: (k) => { const y = -SLAB, C = '#b56a3a', S = '#8d98a3', flange = (x: number, h: number, z: number, turn: [number, number, number]): void => { k.turned([[0, -0.05], [0.27, -0.05], [0.27, 0.05], [0, 0.05]], S, { at: [x, h, z], turn, metal: 0.6, gloss: 0.8 }, 20) }
    k.add(tube([[5.5, y + 0.22, -0.4], [5.5, y + 0.22, 0.6], [5.52, y + 0.22, 1.5], [5.75, y + 0.22, 1.95], [6.3, y + 0.22, 2.1], [7.0, y + 0.22, 2.12]], 0.17, 48), C, { metal: 0.5, gloss: 0.8, foot: 0.6 }); for (const z of [-0.4, 0.9]) flange(5.5, y + 0.27, z, [PI / 2, 0, 0]); flange(7.0, y + 0.27, 2.12, [0, 0, PI / 2])
    k.turned([[0.06, 0], [0.06, 0.38], [0, 0.4]], S, { at: [5.5, y + 0.34, 0.25], metal: 0.6, gloss: 0.8 }, 12).torus(0.26, 0.045, '#e2452e', { at: [5.5, y + 0.68, 0.25], turn: [PI / 2, 0, 0], gloss: 0.8, foot: 0.8 }); for (const a of [0.4, 0.4 + PI / 2]) k.box(0.5, 0.045, 0.06, 0.015, '#e2452e', { at: [5.5, y + 0.68 + (a > 1 ? 0.004 : 0), 0.25], turn: [0, a, 0], gloss: 0.8 })
    k.box(0.9, 0.62, 0.62, 0.05, '#5f6b76', { at: [6.5, y + 0.31, 0.35], metal: 0.4, gloss: 0.6 }).turned([[0.2, 0], [0.2, 0.04], [0, 0.05]], '#fdf8ec', { at: [6.5, y + 0.36, 0.66], turn: [PI / 2, 0, 0], gloss: 0.9, foot: 1 }, 24).torus(0.2, 0.035, '#e8b13a', { at: [6.5, y + 0.36, 0.69], metal: 0.7, gloss: 0.9 }).box(0.17, 0.03, 0.02, 0.005, '#d9453c', { at: [6.55, y + 0.4, 0.722], turn: [0, 0, 0.7], foot: 1 })
    for (const x of [-0.3, 0.3]) k.turned([[0.07, 0], [0.07, 0.16], [0.1, 0.18], [0, 0.26]], x < 0 ? '#e2452e' : '#5fc46a', { at: [6.5 + x, y + 0.6, 0.35], gloss: 0.95, foot: 0.9 }, 14) }
}
export const placeKit = (k: Kit, place: PlaceId | undefined, U: number): void => { if (place) AROUND[place]?.(k, U) }

/** The handle of a pan whose middle is (x, z), radius r: over the frame and out to the right. */
export const panHandle = (k: Kit, x: number, z: number, r: number): void => { k.add(tube([[x + r, 0.03, z], [x + r + 0.3, 0.16, z + 0.02], [x + r + 0.9, 0.24, z + 0.05], [x + r + 1.9, 0.3, z + 0.1]], 0.085), '#2f3238', { gloss: 0.7, foot: 0.7 }).turned([[0, 0], [0.12, 0.03], [0.12, 0.14], [0, 0.17]], '#aab3bc', { at: [x + r + 1.86, 0.3, z + 0.1], turn: [0, 0, -PI / 2], gloss: 0.9, metal: 0.6 }, 16) }
/** What becomes of an egg in there. */
export const friedEgg = (r: number): Kit => new Kit().turned([[0, 0], [r * 0.78, 0], [r * 0.84, 0.02], [r * 0.7, 0.05], [0, 0.06]], '#fffaf0', { scale: [1, 1, 0.86], gloss: 0.8, foot: 0.85 }, 20).turned([[r * 0.34, 0.03], [r * 0.32, 0.11], [r * 0.2, 0.17], [0, 0.19]], '#ffae24', { at: [-r * 0.08, 0, 0.02], gloss: 1, foot: 0.8 }, 18)

/** The pigeon, looking to +x, its feet on 0: body, left and right wing (each about its own shoulder), head with neck. */
export const WING = { x: -0.02, y: 0.36, z: 0.15 } as const, NECK = { x: 0.17, y: 0.42 } as const
const plump = (body: Kit): Kit => {
  const G = '#8d9bab', D = '#5d6a7c'; body.add(new SphereGeometry(0.26, 18, 12), (x, y) => (x > 0.12 && y > 0.3 ? '#6b8f8a' : x < -0.14 ? '#7d8b9c' : G), { at: [0, 0.32, 0], scale: [1.22, 0.86, 0.86], turn: [0, 0, 0.24], gloss: 0.4 }).box(0.32, 0.05, 0.2, 0.02, D, { at: [-0.36, 0.22, 0], turn: [0, 0, 0.3], gloss: 0.3 })
  for (const s of [-1, 1]) body.turned([[0.022, 0.02], [0.022, 0.16]], '#e2684a', { at: [0.02, 0, s * 0.08] }, 8).box(0.15, 0.025, 0.09, 0.01, '#e2684a', { at: [0.05, 0.014, s * 0.08] })
  return body
}
const neck = (head: Kit, x = 0, y = 0): Kit => {
  head.add(tube([[-0.05, -0.08, 0], [0.02, 0.06, 0], [0.05, 0.2, 0]], 0.085, 10), (_x, h) => (h > y + 0.08 ? '#5f8f83' : '#8a6fa0'), { at: [x, y, 0], gloss: 0.75 }).add(new SphereGeometry(0.125, 14, 10), '#7f8ea0', { at: [x + 0.07, y + 0.25, 0], gloss: 0.45 }).turned([[0.042, 0], [0.03, 0.08], [0, 0.13]], '#f0a53a', { at: [x + 0.17, y + 0.235, 0], turn: [0, 0, -PI / 2 - 0.2], gloss: 0.6 }, 10)
  for (const s of [-1, 1]) head.add(new SphereGeometry(0.036, 8, 6), '#ff8a2a', { at: [x + 0.115, y + 0.285, s * 0.098], gloss: 0.9, foot: 1 }).add(new SphereGeometry(0.019, 6, 5), '#20140c', { at: [x + 0.128, y + 0.288, s * 0.124], gloss: 1, foot: 1 })
  return head
}
export const pigeonKits = (): Kit[] => {
  const wing = (s: number): Kit => new Kit().add(new SphereGeometry(0.22, 14, 8), (x) => (x < -0.13 ? '#3d4858' : x < -0.04 ? '#a9b5c2' : '#5d6a7c'), { at: [-0.06, 0, s * 0.03], scale: [1.35, 0.72, 0.28], gloss: 0.35 })
  return [plump(new Kit()), wing(-1), wing(1), neck(new Kit())]
}
/** Body and head in one: a flock's (setupMoves.ts). */
export const pigeonWhole = (): Kit => neck(plump(new Kit()), NECK.x, NECK.y)
