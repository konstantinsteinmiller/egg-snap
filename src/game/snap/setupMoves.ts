// The helpers of stages 1 and 5-30 (owner 27 Dec 2026: one for every stage, on every visit and every new round): how
// each brings its line-up and what becomes of the eggs meanwhile. Every stage has its own, made for its name and its
// rival; setup.ts says which, and holds the first three (pins, egg box, rack) with the rules all of them keep.
// They work on any line-up: places and sizes come from the eggs themselves, so remix boards use them too.
// DOM-free and three-free. The models are in view3d/helperModels.ts, part by part in the order `parts` gives.
import type { Place, Shift } from './setup'

/** One egg of the line-up: where it stands (cells from the board's middle) and its radius. */
export interface Spot { x: number; z: number; r: number }
export type MoveKind = 'quilt' | 'plank' | 'crate' | 'holes' | 'geese' | 'trolley' | 'claws' | 'stones' | 'snow' | 'floe' | 'ship' | 'whirl' | 'gum' | 'cloche' | 'portal' | 'balloons' | 'mould' | 'magnet' | 'springs' | 'hat' | 'ufo' | 'capsule' | 'curtain' | 'coffin' | 'bats' | 'mirror' | 'gloves' | 'hen' | 'balls' | 'toaster' | 'zamboni' | 'pigeons'
export type Puff = readonly [x: number, z: number, at: number, size: number]
export type Cue = readonly [name: string, at: number, volume: number, rate?: number]
/** `t`: s since it began; `off`: how far to the right one is out of the picture. */
export interface Ctx { t: number; off: number; line: readonly Spot[]; head: Place | null }
export interface Moves {
  /** What egg `i` does (written into `o`, which says "it just stands"). */
  egg: (c: Ctx, i: number, o: Shift) => void
  parts: (c: Ctx) => (Place | null)[]
  puffs: (line: readonly Spot[]) => Puff[]
  cues: readonly Cue[]
}

/** The landing of the rival, or its thump on the table: everything lets go on it; and when all is over. */
export const T = 0.425, END = 0.85
const { sin, cos, PI, exp, abs, max, min } = Math
const cl = (x: number, a = 0, b = 1): number => max(a, min(b, x)), at = (t: number, a: number, b: number): number => cl((t - a) / (b - a)), mix = (a: number, b: number, k: number): number => a + (b - a) * k
const out = (k: number): number => 1 - (1 - k) ** 3, inn = (k: number): number => k * k, io = (k: number): number => k * k * (3 - 2 * k), arc = (k: number): number => sin(k * PI)
const ring = (t: number, t0: number, damp = 6, w = 26): number => (t < t0 ? 0 : exp(-(t - t0) * damp) * sin((t - t0) * w))
const place = (x: number, y: number, z: number, o: Partial<Place> = {}): Place => ({ x, y, z, rx: 0, ry: 0, rz: 0, s: 1, ...o })
const odd = (i: number): number => (i % 2 ? 1 : -1)
/** The same "dice" for the same egg, every time. */
const dice = (i: number, k = 1): number => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

export interface Extent { x0: number; x1: number; z0: number; z1: number; cx: number; cz: number; w: number; d: number }
/** The room the line-up takes, feet and all. */
export const extent = (line: readonly Spot[]): Extent => {
  const x0 = min(...line.map((e) => e.x - e.r)), x1 = max(...line.map((e) => e.x + e.r)), z0 = min(...line.map((e) => e.z - e.r)), z1 = max(...line.map((e) => e.z + e.r))
  return { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }
}
/** An egg with what it wears on its head is this many radii tall. */
export const TALL = 2.6
/** As big as an egg of the usual size (0.4)? The parts made for one egg are scaled by it. */
const sz = (e: Spot): number => e.r / 0.4

/** It came down at `t0`: flat for a moment, then it wobbles itself upright. */
const land = (o: Shift, t: number, t0: number, i: number, deep = 0.3): void => { if (t < t0) return; o.tall = 1 - deep * exp(-(t - t0) * 14) * cos((t - t0) * 22); o.roll += 0.1 * ring(t, t0, 8, 30) * odd(i); o.scared = t < t0 + 0.18 }
/** Out of the picture on the right (1) → there (0): it comes flying over the board's edge and touches down. */
const way = (c: Ctx, a = 0, b = 0.27): number => (c.off + 3.6) * (1 - out(at(c.t, a, b)))
const height = (t: number, a = 0, b = 0.25): number => 0.5 * (1 - io(at(t, a + (b - a) * 0.35, b)))
/** A whole thing that slid in and slides on out to the left while the eggs are in the air. */
const onward = (c: Ctx, a: number, b: number): number => -(c.off + 7) * inn(at(c.t, a, b))
/** … or back to where it came from. */
const back = (c: Ctx, a: number, b: number): number => (c.off + 5) * inn(at(c.t, a, b))
/** Up from the ground and down again, over `a`..`b`, `h` high. */
const hop = (o: Shift, t: number, a: number, b: number, h: number, i: number): void => { o.y += h * arc(at(t, a, b)); land(o, t, b, i, 0.22) }
/** Clouds at the feet of (at most `n`) eggs. */
const feet = (line: readonly Spot[], when: number, size = 0.35, n = 9): Puff[] => line.slice(0, n).map((e, i) => [e.x, e.z + e.r * 0.5, when + (i % 3) * 0.015, size * sz(e)] as const)
/** They were inside something and come out at `t0`, growing in a blink. */
const outOf = (o: Shift, t: number, t0: number, i: number, h = 0.35, dur = 0.2): void => { if (t < t0) { o.size = 0; return } o.size = 0.55 + 0.45 * out(at(t, t0, t0 + 0.09)); hop(o, t, t0, t0 + dur, h, i) }

// ─── Stage 1: a patchwork quilt, tucked up to their chins; the big egg wants it ──────────────────────────────────────
/** The patches: three rows up the front of the line, `n` across. */
export const quilt = (line: readonly Spot[]): { n: number; pads: { x: number; y: number; z: number; rx: number }[] } => {
  const b = extent(line), n = min(11, Math.round((b.w + 0.5) / 0.56)), z = b.z1, pads: { x: number; y: number; z: number; rx: number }[] = []
  for (const [y, dz, rx] of [[0.1, 0.42, 0.12], [0.3, 0.02, 0.95], [0.62, -0.16, 1.25]] as const) for (let i = 0; i < n; i++) pads.push({ x: b.cx + (i - (n - 1) / 2) * 0.56, y, z: z + dz, rx })
  return { n, pads }
}
const quiltMove: Moves = {
  egg: ({ t, off }, i, o) => { // a sleepy caterpillar under one blanket
    const k = 1 - out(at(t, 0, 0.27)); o.x = (off + 3.6) * k; o.y = 0.13 * abs(sin(t * 34 + i * 1.1)) * (k > 0.01 ? 1 : 0); o.roll = 0.16 * sin(t * 5 + i * 1.3) * (1 - at(t, T, T + 0.1))
    if (t > T) { hop(o, t, T + 0.02 + i * 0.012, T + 0.2 + i * 0.012, 0.3, i); if (t > 0.62) o.roll += 0.07 * sin(t * 70) * (1 - at(t, 0.62, END)); o.scared = t < 1.05 } // cold!
  },
  parts: (c) => {
    const { n, pads } = quilt(c.line), { t } = c, dx = way(c), h = c.head ?? place(0, 2.2, -5.6)
    return pads.map((p, j) => {
      const col = j % n, row = Math.floor(j / n), mid = abs(col - (n - 1) / 2) / n, wave = 0.12 * sin(t * 34 + col * 1.1) * (dx > 0.05 ? 1 : 0), k = io(at(t, T + mid * 0.12 + (2 - row) * 0.03, 0.8)), y = p.y + wave * 0.5 + 0.02 * sin(t * 5 + col)
      // pulled over their heads by the big egg; it bunches up on the way, and is gone behind it
      return k >= 1 ? null : place(mix(p.x + dx, h.x + (p.x - 0) * 0.22, k), mix(y, h.y - 0.5, k) + 1.5 * arc(k), mix(p.z, h.z + 0.35 - row * 0.1, k), { rx: p.rx - 2.6 * k, rz: 0.5 * sin(k * 7 + col) * k, s: 1 - 0.45 * k - 0.5 * at(k, 0.86, 1) })
    })
  },
  puffs: () => [],
  cues: [['snap/snore', 0, 0.03, 1.5], ['snap/whistle', T, 0.03, 1.6], ['snap/squeak', 0.6, 0.03, 1.5]]
}

// ─── Stage 5: three guards carry the king in on a plank ──────────────────────────────────────────────────────────────
const plankY = (t: number): number => 1.06 - 0.08 * io(at(t, 0.27, T)) + 0.025 * abs(sin(t * 60)) * at(t, 0.2, 0.3) + (t < 0.27 ? 0.05 * abs(sin(t * 44)) : 0)
const plankMove: Moves = {
  egg: ({ t, off, line }, i, o) => {
    const king = line.reduce((b, e, j) => (e.r > line[b]!.r ? j : b), 0), K = line[king]!, e = line[i]!, dx = (off + 3.6) * (1 - out(at(t, 0, 0.27)))
    if (i === king) { o.x = dx; o.y = t < T ? plankY(t) + 0.1 : 1.1 * (1 - inn(at(t, T, 0.53))); o.roll = t < T ? 0.05 * sin(t * 40) : 0; if (t > 0.53) o.tall = 1 - 0.26 * exp(-(t - 0.53) * 11) * cos((t - 0.53) * 20); o.scared = t > 0.3 && t < 0.6; return }
    const slot = i < king ? i : i - 1, n = line.length - 1, under = K.x + (slot - (n - 1) / 2) * min(1, 2.4 / n), k = out(at(t, T, 0.55)), z = K.z + 0.05 * odd(slot)
    o.x = dx + (under - e.x) * (1 - k); o.z = (z - e.z) * (1 - k); o.y = (dx > 0.05 ? 0.14 * abs(sin(t * 40 + slot * 2)) : 0) + 0.25 * arc(k); o.scared = t < 0.8
    o.tall = t < T ? 1 - 0.18 * at(t, 0.25, T) + 0.03 * sin(t * 90) : mix(0.34, 1, out(at(t, 0.62, 0.74))) + 0.25 * arc(at(t, 0.62, 0.8)) // pancakes, then eggs again
    if (t < T) o.tall = max(0.8, o.tall)
  },
  parts: (c) => {
    const { t, line } = c, K = line.reduce((b, e) => (e.r > b.r ? e : b)), dx = way(c), k = at(t, T, 0.62), y = plankY(min(t, T)), go = back(c, 0.56, END)
    return [-1, 1].map((s) => (t >= END ? null : place(K.x + dx + s * (0.95 + 0.9 * out(k)) + go, mix(y, 0.06, inn(k)) + 0.35 * arc(k) + go * 0.12, K.z + 0.3 * k * s, { rz: s * (-0.9 * arc(k) + 0.04 * ring(t, 0.62)) + (t < T ? -s * 0.1 * at(t, 0.3, T) : 0), ry: 0.5 * k * s })))
  },
  puffs: (line) => { const K = line.reduce((b, e) => (e.r > b.r ? e : b)); return [[K.x - 0.9, K.z + 0.4, 0.53, 0.7], [K.x + 0.9, K.z + 0.4, 0.53, 0.7], [K.x, K.z + 0.9, 0.53, 0.6]] },
  cues: [['snap/tap', 0.02, 0.05, 1.5], ['snap/tap', 0.12, 0.05, 1.7], ['snap/tap', 0.21, 0.05, 1.6], ['snap/rip', T, 0.06, 0.8], ['snap/slam', 0.53, 0.05, 0.8]]
}

// ─── Stage 6: a delivery crate that bursts open ──────────────────────────────────────────────────────────────────────
export const crateSize = (line: readonly Spot[]): { w: number; d: number; h: number } => { const b = extent(line); return { w: b.w + 0.34, d: b.d + 0.34, h: max(...line.map((e) => e.r)) * TALL + 0.12 } }
const crateMove: Moves = {
  egg: ({ t }, i, o) => outOf(o, t, T, i, 0.4),
  parts: (c) => {
    const { t, line } = c, b = extent(line), q = crateSize(line), dx = way(c), y = height(t), rock = t > 0.28 && t < T ? 0.02 * sin(t * 90) : 0, u = t - T, k = at(t, T, END), go = back(c, 0.5, END)
    const side = (x: number, z: number, o: Partial<Place>, vx: number, vz: number, rx: number, rz: number): Place | null => (t >= END ? null : place(b.cx + dx + x + go, y + (u > 0 ? max(0, 5.2 * u - 9 * u * u) : 0) + go * 0.15, b.cz + z, { ...o, ...(u > 0 ? { x: b.cx + x + vx * out(k) + go, z: b.cz + z + vz * out(k), rx: (o.rx ?? 0) + rx * out(k), rz: (o.rz ?? 0) + rz * out(k) } : { rz: rock }) }))
    const lid = t >= END ? null : place(b.cx + dx + go * 1.1, y + q.h + (u > 0 ? 7.5 * u - 11 * u * u : 0), b.cz - (u > 0 ? 0.6 * k : 0), { rz: rock + (u > 0 ? -1.6 * k : 0), rx: u > 0 ? -1.2 * k : 0 })
    return [lid, side(0, q.d / 2, {}, 0, 0.7, 1.5, 0), side(0, -q.d / 2, {}, 0, -0.7, -1.5, 0), side(-q.w / 2, 0, {}, -0.7, 0, 0, 1.4), side(q.w / 2, 0, {}, 0.7, 0, 0, -1.4)]
  },
  puffs: (line) => { const b = extent(line); return [[b.x0, b.z1, 0.24, 0.5], [b.x1, b.z1, 0.24, 0.5], [b.cx, b.z1 + 0.1, 0.24, 0.5], ...feet(line, T, 0.4, 6)] },
  cues: [['snap/whistle', 0, 0.03, 1.3], ['snap/crate', 0.24, 0.05, 0.8], ['snap/crate', T, 0.08]]
}

// ─── Stage 7: holes thrown onto the board like playing cards; they climb out ─────────────────────────────────────────
const holesMove: Moves = {
  egg: ({ t }, i, o) => {
    const a = 0.19 + (i % 5) * 0.022, b = a + 0.12
    if (t < a) { o.size = 0; return }
    o.y = t < b ? mix(-1.15, 0.42, out(at(t, a, b))) : 0.42 * (1 - inn(at(t, b, b + 0.07))); o.scared = t < b
    if (t > b + 0.07) o.tall = 1 - 0.2 * exp(-(t - b - 0.07) * 16)
    hop(o, t, T, T + 0.22, 0.45, i)
  },
  parts: (c) => c.line.map((e, i) => { const d = i * 0.008, k = out(at(c.t, d, 0.16 + d)), go = back(c, T + 0.01, 0.72); return c.t >= 0.72 ? null : place(e.x + (c.off + 3.6) * (1 - k) + go, 0.02 + 0.9 * (1 - io(k)) + go * 0.02, e.z, { ry: k * 9, rx: 0.5 * (1 - k), s: sz(e) }) }),
  puffs: (line) => feet(line, T + 0.21, 0.3),
  cues: [['snap/flick', 0, 0.05, 1.3], ['snap/flick', 0.07, 0.05, 1.5], ['snap/plop', 0.22, 0.05, 1.2], ['snap/plop', 0.29, 0.05, 1.5], ['snap/whistle', T, 0.03, 1.5]]
}

// ─── Stages 8 and 28: they fly in on wings of their own (geese; bats) ────────────────────────────────────────────────
/** The first of the flight touches down first; the small ones flap longest. */
const downAt = (line: readonly Spot[], i: number): number => { const b = extent(line), e = line[i]!; return T + 0.02 + 0.14 * cl((b.z1 - e.r - e.z) / max(0.1, b.d - 0.8)) + (e.r < 0.38 ? 0.12 : 0) }
const flight = (c: Ctx, i: number): { x: number; y: number; z: number; flap: number; k: number } => {
  const { t, line } = c, d = downAt(line, i), k = io(at(t, 0.05, d)), e = line[i]!, flap = sin(t * (e.r < 0.38 ? 62 : 44) + i)
  return { x: (c.off + 3.6) * (1 - out(at(t, 0, 0.36))), y: (1.5 + 0.12 * sin(t * 12 + i)) * (1 - inn(k)) + 0.06 * flap * (1 - k), z: -0.5 * (1 - k), flap, k }
}
const wingsMove = (cues: readonly Cue[]): Moves => ({
  egg: (c, i, o) => { const f = flight(c, i), d = downAt(c.line, i); o.x = f.x; o.y = max(0, f.y); o.z = f.z; o.roll = 0.22 * at(f.x, 0, 6); land(o, c.t, d, i, 0.24); if (c.t < d) o.scared = false },
  parts: (c) => c.line.flatMap((e, i) => { const f = flight(c, i), d = downAt(c.line, i), s = sz(e) * (1 - inn(at(c.t, d, d + 0.12))); return [-1, 1].map((q) => (s <= 0.01 ? null : place(e.x + f.x + q * e.r * 0.72, max(0, f.y) + e.r * 1.35, e.z + f.z - e.r * 0.2, { ry: q > 0 ? 0 : PI, rz: 0.15 + 0.85 * f.flap, s }))) }),
  puffs: (line) => line.slice(0, 10).map((e, i) => [e.x, e.z + e.r * 0.4, downAt(line, i), 0.34 * sz(e)] as const), cues
})

// ─── Stage 9: a trolley that brakes too hard; the ones on the belt ride in on it ─────────────────────────────────────
/** Who rides on the trolley: the back row. */
export const onTrolley = (line: readonly Spot[]): readonly Spot[] => { const z0 = min(...line.map((e) => e.z)); return line.filter((e) => e.z < z0 + 0.5) }
const BED = 0.3
const trolleyMove: Moves = {
  egg: ({ t, off, line }, i, o) => {
    const e = line[i]!, row = onTrolley(line), tip = 0.42 * arc(at(t, 0.2, T))
    if (row.includes(e)) { o.x = (off + 3.6) * (1 - out(at(t, 0, 0.27))); o.y = BED + height(t); o.roll = tip + 0.06 * sin(t * 30 + i) * (1 - at(t, 0.3, T)); if (t > T) { o.y = BED * (1 - at(t, T, T + 0.25)); hop(o, t, T, T + 0.25, 0.55, i) } else o.scared = t > 0.18; return }
    if (e.x > 3) { const k = at(t, 0.38, 0.72); o.x = (off + 1) * (1 - k); o.y = 0.7 * abs(sin(k * PI * 2)) * (1 - k * 0.6); o.roll = -0.2 * (1 - k); land(o, t, 0.72, i); return } // it missed its stop
    o.x = -(off + 3.6) * (1 - out(at(t, 0, 0.3))); o.roll = -tip * 1.3; if (t > T) { o.roll = -0.15 * ring(t, T, 9, 24); o.scared = t < 0.6 } // the belt brings them, and stops
  },
  parts: (c) => { const b = extent(onTrolley(c.line)), go = onward(c, T + 0.01, 0.74); return [c.t >= 0.74 ? null : place(b.cx + way(c) + go, height(c.t), b.cz, { rz: 0.03 * arc(at(c.t, 0.2, 0.36)) })] },
  puffs: (line) => { const b = extent(onTrolley(line)); return [[b.x0, b.z1, 0.2, 0.5], [b.cx, b.z1, 0.22, 0.45], [b.x1, b.z1, 0.24, 0.5], ...feet(onTrolley(line), 0.67, 0.28, 6)] },
  cues: [['snap/rattle', 0, 0.06, 1.2], ['snap/squeak', 0.2, 0.05, 0.8], ['snap/boing', T, 0.03, 1.4], ['snap/rattle', 0.5, 0.05, 1.5]]
}

// ─── Stage 10: the factory's gripper ─────────────────────────────────────────────────────────────────────────────────
const armY = (t: number): number => mix(1.1, 0.1, io(at(t, 0.06, 0.36))) + 1.4 * inn(at(t, T + 0.05, END))
const carried = (c: Ctx): number => way(c, 0, 0.26) + back(c, T + 0.06, END)
/** What holds on let go at `T`: they drop the last bit. */
const dropped = (o: Shift, c: Ctx, i: number, y: number, fall = 0.07): void => { const { t } = c, rel = T + (i % 4) * 0.012; if (t < rel) { o.x = way(c, 0, 0.26); o.y = y; o.roll = 0.09 * sin(t * 19 + i); o.scared = t > 0.2 } else { o.y = y * (1 - inn(at(t, rel, rel + fall))); land(o, t, rel + fall, i) } }
const clawsMove: Moves = {
  egg: (c, i, o) => dropped(o, c, i, armY(min(c.t, T))),
  parts: (c) => { if (c.t >= END) return []; const b = extent(c.line), x = carried(c), y = armY(c.t), open = 0.9 * out(at(c.t, T - 0.01, T + 0.05)) + 0.05 * sin(c.t * 30); return [place(b.cx + x, y, b.cz), ...c.line.flatMap((e) => [-1, 1].map((s) => place(e.x + x + s * 0.07, y + 1.5, e.z, { ry: s > 0 ? 0 : PI, rz: open, s: sz(e) })))] },
  puffs: (line) => feet(line, T + 0.07),
  cues: [['snap/whirr', 0, 0.05, 1.2], ['snap/clack', 0.36, 0.05, 1.3], ['snap/clack', T, 0.07]]
}

// ─── Stage 11: curling stones ────────────────────────────────────────────────────────────────────────────────────────
const STONE = 0.42
const stonesMove: Moves = {
  egg: ({ t, off }, i, o) => { const d = (i % 6) * 0.012, k = 1 - out(at(t, d, 0.33 + d)); o.x = (off + 3.6) * k; o.y = STONE + height(t, d, 0.24 + d); o.roll = 0.3 * at(o.x, 0, 3) + 0.14 * ring(t, 0.3 + d, 9, 28); o.scared = k > 0.1; if (t > T) { o.y = STONE * (1 - at(t, T, 0.68)); hop(o, t, T, 0.68, 0.62, i) } },
  parts: (c) => c.line.map((e, i) => { const d = (i % 6) * 0.012, k = 1 - out(at(c.t, d, 0.33 + d)), go = onward(c, T + 0.01, 0.72); return c.t >= 0.72 ? null : place(e.x + (c.off + 3.6) * k + go, height(c.t, d, 0.24 + d), e.z, { ry: k * 5 + go * 0.4, s: sz(e) }) }),
  puffs: (line) => feet(line, 0.68, 0.28),
  cues: [['snap/whirr', 0, 0.03, 0.7], ['snap/tap', 0.27, 0.05, 0.8], ['snap/tap', 0.32, 0.05, 0.9], ['snap/slam', T, 0.03, 1.5]]
}

// ─── Stages 12, 16 and 25: each in a ball of its own (snow; gum; a capsule from the machine) ────────────────────────
type Ball = 'snow' | 'gum' | 'capsule'
const ballY = (kind: Ball, t: number, i: number): number => (kind === 'snow' ? 0.35 * (1 - at(t, 0.05, 0.14)) : 0.75 * abs(cos((at(t, 0, 0.36) * 2.5 + 0.0) * PI)) * (1 - at(t, 0, 0.36)) + 0.02 * odd(i) * ring(t, 0.36))
const ballsMove = (kind: Ball, cues: readonly Cue[]): Moves => ({
  egg: ({ t }, i, o) => outOf(o, t, T + (i % 4) * 0.012, i, kind === 'capsule' ? 0.55 : 0.35, 0.22),
  parts: (c) => c.line.flatMap((e, i) => {
    const s = sz(e), R = 0.56 * s, d = (i % 5) * 0.012, dx = (c.off + 3.6) * (1 - out(at(c.t, d, 0.33 + d))), rel = T + (i % 4) * 0.012, u = c.t - rel, k = at(c.t, rel, 0.76), swell = kind === 'gum' && c.t > 0.36 ? 1 + 0.16 * at(c.t, 0.36, rel) : 1, y = R + ballY(kind, c.t - d, i)
    return [-1, 1].map((q) => {
      if (k >= 1) return null
      if (u < 0) return place(e.x + dx, y, e.z, { rz: kind === 'capsule' ? 0.35 * sin(dx * 1.4) : -dx / R, s: s * swell })
      if (kind === 'capsule') return q > 0 ? place(e.x + 1.4 * k * odd(i) + back(c, 0.6, 0.76) * 0.7, y + 5.6 * u - 9 * u * u, e.z - 0.3 * k, { rz: -odd(i) * 5 * k, s }) : place(e.x + back(c, rel + 0.02, 0.76), R, e.z, { rz: -k * 2, s })
      return place(e.x + q * (0.25 + 1.0 * k) * s, max(0.12, R + 1.6 * u - 9 * u * u), e.z + 0.25 * k * dice(i), { rz: -q * 1.5 * k, s: s * swell * (1 - inn(k)) })
    })
  }),
  puffs: (line) => (kind === 'capsule' ? feet(line, 0.64, 0.3) : line.flatMap((e, i) => [[e.x - 0.3, e.z + 0.3, T + (i % 4) * 0.012, 0.42 * sz(e)] as const, [e.x + 0.3, e.z + 0.2, T + 0.03, 0.36 * sz(e)] as const])), cues
})

// ─── Stage 13: an ice floe that breaks up under them ─────────────────────────────────────────────────────────────────
const FLOE = 0.26
export const FLOES = 5
const floeMove: Moves = {
  egg: ({ t, off }, i, o) => { const k = 1 - out(at(t, 0, 0.32)); o.x = (off + 3.6) * k; o.y = FLOE + height(t); o.roll = 0.17 * sin(t * 26 + i * 2) * at(t, 0, 0.1) * (1 - at(t, 0.5, 0.7)); if (t > T) { o.y = FLOE * (1 - inn(at(t, T, 0.62))) + 0.1 * arc(at(t, T, 0.62)); land(o, t, 0.62, i, 0.16) } },
  parts: (c) => { const b = extent(c.line), k = at(c.t, T, 0.74), dx = (c.off + 3.6) * (1 - out(at(c.t, 0, 0.32))); return Array.from({ length: FLOES }, (_, i) => (k >= 1 ? null : place(b.cx + dx + (i - (FLOES - 1) / 2) * 0.09 * out(at(c.t, T, 0.52)), height(c.t) + 0.02 - 0.4 * inn(k), b.cz, { rx: 0.1 * arc(k) * odd(i), rz: 0.02 * odd(i) * at(c.t, T, 0.5) }))) },
  puffs: (line) => { const b = extent(line); return [0, 1, 2, 3, 4].map((i) => [b.x0 + b.w * (i + 0.5) / 5, b.z1, T + i * 0.02, 0.45] as const) },
  cues: [['snap/whirr', 0, 0.03, 0.6], ['snap/squeak', 0.2, 0.03, 1.2], ['snap/shell', T, 0.06, 0.8], ['snap/bubble', 0.6, 0.05, 0.8]]
}

// ─── Stage 14: a longship; it runs aground and goes under ────────────────────────────────────────────────────────────
export const DECK = 0.34
const shipMove: Moves = {
  egg: ({ t, off }, i, o) => { const k = 1 - out(at(t, 0, 0.33)); o.x = (off + 4.6) * k; o.y = DECK + 0.1 * sin(t * 15 + i * 0.4) * (1 - at(t, 0.3, T)) + height(t); o.roll = 0.16 * sin(t * 15) * (1 - at(t, 0.3, T)); if (t > T) { o.y = DECK * (1 - at(t, T, 0.66)); hop(o, t, T, 0.66, 0.5, i) } },
  parts: (c) => { const b = extent(c.line), k = inn(at(c.t, 0.46, 0.84)); return [c.t >= 0.84 ? null : place(b.cx + (c.off + 4.6) * (1 - out(at(c.t, 0, 0.33))), height(c.t) + 0.05 * sin(c.t * 15) * (1 - at(c.t, 0.3, T)) + 0.05 - 2.1 * k, b.cz, { rz: 0.05 * sin(c.t * 15) * (1 - at(c.t, 0.3, T)) + 0.16 * k, rx: 0.04 * sin(c.t * 30) * at(c.t, T, 0.5) * (1 - k) })] },
  puffs: (line) => { const b = extent(line); return [[b.x0 - 0.2, b.z1, 0.3, 0.5], [b.x0 + 0.8, b.z1 + 0.3, 0.55, 0.5], [b.cx, b.z1 + 0.35, 0.6, 0.6], [b.x1 - 0.6, b.z1 + 0.3, 0.65, 0.55]] },
  cues: [['snap/drumroll', 0, 0.04, 1.2], ['snap/crate', T - 0.03, 0.06, 0.7], ['snap/bubble', 0.56, 0.06, 0.7], ['snap/bubble', 0.7, 0.05, 0.9]]
}

// ─── Stage 15: a whirl of snow ───────────────────────────────────────────────────────────────────────────────────────
export const RINGS = 7
const whirlMove: Moves = {
  egg: ({ t, off, line }, i, o) => {
    const b = extent(line), e = line[i]!, a = t * 21 + i * 2.4, R = 0.5 + 0.12 * (i % 4), y = 0.35 + 1.3 * ((i * 0.37) % 1), cx = b.cx + (off + 3.6) * (1 - out(at(t, 0, 0.32))), k = out(at(t, T, 0.66)), hold = min(t, T), ha = hold * 21 + i * 2.4
    const fx = t < T ? cx + cos(a) * R : b.cx + cos(ha) * R, fz = t < T ? b.cz + sin(a) * R : b.cz + sin(ha) * R
    o.x = (fx - e.x) * (1 - k); o.z = (fz - e.z) * (1 - k); o.y = y * (1 - inn(at(t, T, 0.66))) + 0.35 * arc(k); o.roll = t < 0.66 ? 0.3 * sin(a) : 0; o.scared = t < 0.66; land(o, t, 0.66, i)
  },
  parts: (c) => { const b = extent(c.line), { t } = c, k = at(t, T, 0.8); return Array.from({ length: RINGS }, (_, i) => (k >= 1 ? null : place(b.cx + (c.off + 3.6) * (1 - out(at(t, 0, 0.32))) + 0.16 * cos(t * 17 + i * 0.8) + 2.2 * inn(k), 0.12 + i * 0.36 + 1.6 * inn(k), b.cz + 0.16 * sin(t * 17 + i * 0.8), { ry: t * 26 + i * 1.7, rx: 0.12 * sin(t * 13 + i), s: (0.42 + i * 0.17) * (1 + 0.5 * k) * (1 - inn(k)) }))) },
  puffs: (line) => { const b = extent(line); return [[b.cx, b.cz + 0.5, T, 0.7], ...feet(line, 0.66)] },
  cues: [['snap/orbit', 0, 0.05], ['snap/puff', T, 0.06], ['snap/plop', 0.65, 0.05]]
}

// ─── Stage 17: dinner is served ──────────────────────────────────────────────────────────────────────────────────────
const clocheMove: Moves = {
  egg: ({ t }, i, o) => outOf(o, t, T - 0.02, i, 0.12, 0.16),
  parts: (c) => c.line.map((e, i) => { const d = (i % 7) * 0.014, u = c.t - T, k = at(c.t, T, END), go = back(c, 0.52 + d, END); return c.t >= END ? null : place(e.x + (c.off + 3.6) * (1 - out(at(c.t, d, 0.26 + d))) + go, height(c.t, d, 0.24 + d) + (u > 0 ? 1.5 * out(at(c.t, T, 0.6)) : 0.03 * abs(sin(c.t * 70 + i)) * at(c.t, 0.3, 0.33)), e.z, { rz: u > 0 ? -0.9 * out(k) : 0, s: sz(e) }) }),
  puffs: (line) => feet(line, T, 0.42),
  cues: [['snap/rattle', 0, 0.04, 1.5], ['snap/ding', 0.28, 0.03, 1.6], ['snap/ding', T, 0.05, 1.2]]
}

// ─── Stages 18 and 23: out of one opening, one after the other (a wormhole; the wizard's hat) ────────────────────────
/** Where the opening is, and when egg `i` leaves it: the ones that go farthest first, whoever is left at the thump all at once. */
export const mouth = (line: readonly Spot[]): { x: number; y: number; z: number } => { const b = extent(line); return { x: max(3.0, b.x1 + 0.1), y: 0.95, z: b.cz + 0.45 } }
const leavesAt = (line: readonly Spot[], i: number): number => min(T, 0.15 + line.filter((q, j) => q.x < line[i]!.x || (q.x === line[i]!.x && j < i)).length * 0.042)
const spoutMove = (kind: 'portal' | 'hat', cues: readonly Cue[]): Moves => ({
  egg: ({ t, line }, i, o) => { const a = leavesAt(line, i), b = a + 0.23, e = line[i]!, m = mouth(line), k = at(t, a, b); if (t < a) { o.size = 0; return } o.size = 0.35 + 0.65 * out(at(t, a, a + 0.1)); o.x = (m.x - 0.3 - e.x) * (1 - k); o.z = (m.z - e.z) * (1 - k); o.y = m.y * (1 - k) + 1.05 * arc(k); o.roll = (kind === 'hat' ? 1 : 2) * arc(k) * 0.35; o.scared = k < 1; land(o, t, b, i) },
  parts: (c) => {
    const m = mouth(c.line), { t } = c, kick = 0.1 * abs(sin((t - 0.15) * 70)) * (t > 0.15 && t < T ? 1 : 0)
    if (kind === 'portal') { const s = out(at(t, 0, 0.13)) * (1 + 0.12 * ring(t, 0.1, 9, 34)) * (1 - inn(at(t, 0.62, 0.82))); return s <= 0.01 ? [null, null] : [place(m.x, m.y, m.z, { ry: -0.75, s: s + kick * 0.5 }), place(m.x, m.y, m.z, { ry: -0.75, rz: t * 15, s: s + kick * 0.5 })] }
    const go = back(c, 0.6, END); return t >= END ? [null] : [place(m.x + 0.55 + (c.off + 2) * (1 - out(at(t, 0, 0.14))) + kick * 1.6 + go, 0.8 + 0.9 * arc(at(t, 0, 0.14)) + 1.2 * at(t, 0.6, END), m.z, { rz: 1.12 + 0.6 * (1 - at(t, 0, 0.14)) + kick - 1.4 * at(t, 0.6, END), ry: -0.35, s: 1 + kick * 0.4 })]
  },
  puffs: (line) => line.slice(0, 10).map((e, i) => [e.x, e.z + e.r * 0.4, leavesAt(line, i) + 0.23, 0.3 * sz(e)] as const), cues
})

// ─── Stage 19: balloons ──────────────────────────────────────────────────────────────────────────────────────────────
const balloonsMove: Moves = {
  egg: (c, i, o) => { const rel = popAt(i); if (c.t < rel) { o.x = (c.off + 3.6) * (1 - out(at(c.t, 0, 0.34))) ; o.y = 0.55 + 0.14 * sin(c.t * 14 + i * 1.7) + 0.7 * (1 - at(c.t, 0, 0.3)); o.roll = 0.18 * sin(c.t * 14 + i * 1.7 + 1) } else { o.y = 0.55 * (1 - inn(at(c.t, rel, rel + 0.09))); land(o, c.t, rel + 0.09, i) } },
  parts: (c) => c.line.map((e, i) => { const rel = popAt(i), s = sz(e), k = at(c.t, rel - 0.03, rel + 0.03); if (k >= 1) return null; return place(e.x + (c.off + 3.6) * (1 - out(at(c.t, 0, 0.34))) + 0.05 * sin(c.t * 14 + i * 1.7), 0.55 + 0.14 * sin(c.t * 14 + i * 1.7) + 0.7 * (1 - at(c.t, 0, 0.3)) + e.r * TALL * 0.9, e.z - 0.05, { rz: -0.12 * sin(c.t * 14 + i * 1.7 + 0.6), s: s * (1 + 0.35 * k) }) }),
  puffs: (line) => [...line.map((e, i) => [e.x, e.z - 0.1, popAt(i), 0.3 * sz(e)] as const), ...feet(line, T + 0.12, 0.3, 6)],
  cues: [['snap/whistle', 0, 0.03, 0.9], ['snap/bubble', T, 0.06, 1.5], ['snap/bubble', 0.48, 0.05, 1.8], ['snap/bubble', 0.54, 0.05, 1.3]]
}
const popAt = (i: number): number => T + (i % 5) * 0.028

// ─── Stage 20: the jelly mould; the king is too tall for it ──────────────────────────────────────────────────────────
const mouldMove: Moves = {
  egg: ({ t, off, line }, i, o) => { const e = line[i]!, dx = (off + 3.6) * (1 - out(at(t, 0, 0.27))); if (e.r > 0.5) { o.x = dx; o.y = height(t); o.scared = t < T } else if (t < T - 0.02) { o.size = 0; return } if (t >= T - 0.02) o.tall = 1 + 0.34 * exp(-(t - T) * 5.5) * cos((t - T) * 25) * (1 - at(t, 0.7, 1.35)); o.roll = 0.06 * ring(t, T, 5, 25) * odd(i) },
  parts: (c) => { const b = extent(c.line), { t } = c, k = at(t, T, END), wob = t > 0.27 && t < T ? 0.03 * sin(t * 80) : 0; return [t >= END ? null : place(b.cx + way(c) + back(c, 0.56, END), height(t) + 2.3 * out(at(t, T, 0.62)), b.cz, { rz: wob - 0.35 * inn(k), sy: 1 + 0.12 * arc(at(t, T - 0.05, 0.56)) })] },
  puffs: (line) => { const b = extent(line); return [[b.x0, b.z1, 0.24, 0.5], [b.x1, b.z1, 0.24, 0.5], [b.cx, b.z1 + 0.2, 0.24, 0.45]] },
  cues: [['snap/whistle', 0, 0.03, 1.2], ['snap/clack', 0.25, 0.05, 0.7], ['snap/glue', T - 0.03, 0.08], ['snap/plop', 0.5, 0.05, 0.8]]
}

// ─── Stage 21: a great horseshoe magnet with all of them stuck to it ─────────────────────────────────────────────────
const magnetMove: Moves = {
  egg: (c, i, o) => {
    const { t, line } = c, b = extent(line), e = line[i]!, ux = (e.x - b.cx) / (b.w / 2), rel = T + (i % 3) * 0.012, k = at(t, rel, rel + 0.16), y = armY(min(t, T)) + 0.62 + 0.3 * dice(i) - 0.35 * abs(ux), px = b.cx + ux * 1.15, pz = b.cz + (e.z - b.cz) * 0.4
    o.x = (px + way(c, 0, 0.26) - e.x) * (1 - out(k)); o.z = (pz - e.z) * (1 - out(k)); o.y = y * (1 - inn(k)); o.roll = (0.5 * ux + 0.08 * sin(t * 50 + i)) * (1 - k); o.scared = t < rel + 0.3; land(o, t, rel + 0.16, i)
  },
  parts: (c) => { const b = extent(c.line); return [c.t >= END ? null : place(b.cx + carried(c), armY(c.t) + 0.02 * sin(c.t * 60), b.cz, { rz: 0.05 * sin(c.t * 13) + 0.08 * ring(c.t, T) })] },
  puffs: (line) => feet(line, T + 0.17),
  cues: [['snap/orbit', 0, 0.04, 0.8], ['snap/clack', 0.3, 0.05, 1.4], ['snap/clack', T, 0.06, 0.8], ['snap/plop', 0.6, 0.05]]
}

// ─── Stage 22: jack-in-the-boxes ─────────────────────────────────────────────────────────────────────────────────────
const JACK = 0.62
const springsMove: Moves = {
  egg: ({ t }, i, o) => { const a = T + (i % 5) * 0.016, u = at(t, a, 0.76); if (t < a) { o.size = 0; return } o.size = 0.6 + 0.4 * at(t, a, a + 0.05); o.y = 0.4 * (1 - u) + 1.5 * arc(u) * (1 - 0.15 * u); o.tall = 1 + 0.22 * (1 - u); o.scared = t < 0.9; if (t >= 0.76) { o.tall = 1; land(o, t, 0.76, i) } },
  parts: (c) => {
    const { t } = c, each = (f: (e: Spot, i: number, x: number, s: number, a: number, go: number) => Place): (Place | null)[] => c.line.map((e, i) => (t >= 0.76 ? null : f(e, i, e.x + way(c, (i % 5) * 0.012, 0.27 + (i % 5) * 0.012), sz(e) * 1, T + (i % 5) * 0.016, back(c, 0.54, 0.76))))
    const y = height(t), rock = (i: number): number => (t > 0.28 && t < T ? 0.09 * sin(t * 60 + i * 2) : 0)
    return [
      ...each((e, i, x, s, _a, go) => place(x + go, y, e.z, { rz: rock(i), s })),
      ...each((e, i, x, s, a, go) => { const k = out(at(t, a, a + 0.06)); return place(x + go - 0.42 * s * k, y + JACK * s + 0.02, e.z - 0.44 * s * (1 - k) * 0, { rz: rock(i) + 2.1 * k, s }) }),
      ...each((e, i, x, s, a, go) => { const k = at(t, a, 0.6); return place(x + go, y + 0.1, e.z, { rz: rock(i) + 0.2 * ring(t, a, 6, 40), s, sy: 0.55 + 1.5 * out(at(k, 0, 0.3)) * (1 - 0.5 * at(k, 0.3, 1)) }) })
    ]
  },
  puffs: (line) => feet(line, 0.76, 0.32),
  cues: [['snap/rattle', 0, 0.05, 1.3], ['snap/tap', 0.27, 0.05, 1.2], ['snap/boing', T, 0.07], ['snap/boing', 0.47, 0.05, 1.3], ['snap/plop', 0.76, 0.05]]
}

// ─── Stage 24: a saucer flies over and beams them down ───────────────────────────────────────────────────────────────
const saucerX = (c: Ctx): number => mix(c.off - 0.6, -(c.off + 2.5), at(c.t, 0, 0.7)), overAt = (c: Ctx, x: number): number => 0.7 * ((c.off - 0.6 - x) / (2 * c.off + 1.9))
const ufoMove: Moves = {
  egg: (c, i, o) => { const e = c.line[i]!, a = min(0.6, overAt(c, e.x) - 0.02), b = a + 0.19, k = at(c.t, a, b); if (c.t < a) { o.size = 0; return } o.size = 0.25 + 0.75 * out(k); o.y = 1.35 * (1 - inn(k)); o.roll = 0.5 * sin(k * 9) * (1 - k); o.scared = k < 1; land(o, c.t, b, i) },
  parts: (c) => { const b = extent(c.line), x = saucerX(c), y = 1.95 + 0.06 * sin(c.t * 22); return c.t >= 0.7 ? [] : [place(x, y, b.cz - 0.2, { rz: 0.16, rx: 0.1 }), ...[0, 1, 2, 3].map((i) => { const k = (c.t * 5 + i / 4) % 1; return place(x + 0.35 * k, y - 0.25 - k * 1.55, b.cz - 0.2 + 0.2 * k, { s: 0.4 + 0.75 * k }) })] },
  puffs: () => [],
  cues: [['snap/orbit', 0, 0.06, 1.3], ['snap/bubble', 0.28, 0.04, 1.6], ['snap/bubble', 0.4, 0.04, 1.4], ['snap/whistle', 0.55, 0.03, 1.8]]
}

// ─── Stage 26: a theatre curtain ─────────────────────────────────────────────────────────────────────────────────────
export const FOLDS = 14
export const curtainSize = (line: readonly Spot[]): { w: number; z: number } => { const b = extent(line); return { w: min(7.4, b.w + 0.9), z: b.z1 + 0.3 } }
const curtainMove: Moves = {
  egg: ({ t, line }, i, o) => { const b = extent(line), e = line[i]!; outOf(o, t, T - 0.02 + 0.09 * abs(e.x - b.cx) / (b.w / 2), i, 0.3) },
  parts: (c) => {
    const { t } = c, b = extent(c.line), q = curtainSize(c.line), dx = way(c), k = io(at(t, T - 0.02, 0.62)), go = back(c, 0.62, END), cell = q.w / FOLDS; if (t >= END) return []
    return [place(b.cx + dx + go, height(t), q.z), ...Array.from({ length: FOLDS }, (_, i) => { const s = i < FOLDS / 2 ? -1 : 1, n = s < 0 ? i : FOLDS - 1 - i, shut = b.cx + (i - (FOLDS - 1) / 2) * cell, open = b.cx + s * (q.w / 2 - (n + 0.5) * 0.13); return place(mix(shut, open, k) + dx + go, height(t), q.z, { sx: mix(1, 0.13 / cell, k), rz: 0.1 * sin(t * 20 + i) * at(dx, 0, 3) + s * 0.1 * arc(k), rx: 0 }) })]
  },
  puffs: (line) => { const b = extent(line); return [[b.x0, b.z1, 0.24, 0.45], [b.x1, b.z1, 0.24, 0.45]] },
  cues: [['snap/drumroll', 0, 0.05, 1.3], ['snap/rip', T - 0.02, 0.03, 1.5], ['snap/ding', 0.5, 0.05, 1.1]]
}

// ─── Stage 27: sarcophagi ────────────────────────────────────────────────────────────────────────────────────────────
const coffinMove: Moves = {
  egg: ({ t }, i, o) => { const a = 0.5 + (i % 4) * 0.015; if (t < T) { o.size = 0; return } o.scared = t < a; o.roll = t < a ? 0.06 * sin(t * 60) : 0; hop(o, t, a, a + 0.2, 0.42, i) },
  parts: (c) => c.line.flatMap((e, i) => {
    const d = (i % 4) * 0.014, s = sz(e), x = e.x + way(c, d, 0.27 + d), y = height(c.t, d, 0.25 + d), fall = inn(at(c.t, T + d, T + 0.12 + d)), sink = inn(at(c.t, 0.6, 0.83)), rock = c.t > 0.29 && c.t < T ? 0.05 * sin(c.t * 70 + i * 2) : 0
    return c.t >= 0.83 ? [null, null] : [place(x, y - 1.6 * s * sink, e.z, { rz: rock, s }), place(x, y + 0.03 - 0.5 * sink, e.z + 0.36 * s, { rx: (PI / 2) * fall - 0.1 * ring(c.t, T + 0.12 + d, 14, 40) * 0.6, rz: rock, s })]
  }),
  puffs: (line) => line.flatMap((e, i) => (i < 7 ? [[e.x, e.z + 1.1 * sz(e), 0.55 + (i % 4) * 0.014, 0.42] as const, [e.x, e.z + 0.3, 0.64, 0.34] as const] : [])),
  cues: [['snap/whirr', 0, 0.03, 0.5], ['snap/slam', 0.24, 0.03, 1.4], ['snap/slam', 0.55, 0.05, 1.1], ['snap/gulp', 0.7, 0.03, 0.8]]
}

// ─── Stage 29: a mirror; they step out of it ─────────────────────────────────────────────────────────────────────────
export const MIRROR_H = 1.55
export const mirrorSize = (line: readonly Spot[]): { w: number; z: number } => { const b = extent(line); return { w: b.w + 0.2, z: b.z1 + 0.35 } }
/** The pane in pieces: corners in the pane's own plane (x from its middle, y from its foot). */
export const shards = (w: number, h = MIRROR_H): { x: number; y: number; pts: [number, number][] }[] => {
  const n = 5, xs = Array.from({ length: n + 1 }, (_, i) => -w / 2 + (w * i) / n), up = xs.map((x, i) => (i % n === 0 ? x : x + (dice(i, 3) - 0.5) * (w / n) * 0.7)), mid = xs.map((x, i) => [i % n === 0 ? x : x + (dice(i, 5) - 0.5) * (w / n) * 0.8, h * (0.35 + 0.3 * dice(i, 7))] as [number, number]), lo = xs.map((x, i) => (i % n === 0 ? x : x + (dice(i, 9) - 0.5) * (w / n) * 0.7))
  return Array.from({ length: n }, (_, i) => i).flatMap((i) => [[[lo[i]!, 0], [lo[i + 1]!, 0], mid[i + 1]!, mid[i]!], [mid[i]!, mid[i + 1]!, [up[i + 1]!, h], [up[i]!, h]]] as [number, number][][]).map((p) => { const x = p.reduce((s, q) => s + q[0], 0) / 4, y = p.reduce((s, q) => s + q[1], 0) / 4; return { x, y, pts: p.map(([a, b]) => [a - x, b - y]) } })
}
const mirrorMove: Moves = {
  egg: ({ t, line }, i, o) => { const m = mirrorSize(line), e = line[i]!, a = T + (i % 5) * 0.018, b = a + 0.24, k = at(t, a, b); if (t < a) { o.size = 0; return } o.size = 0.5 + 0.5 * out(at(t, a, a + 0.08)); o.z = (m.z - 0.15 - e.z) * (1 - k); o.y = 0.15 * (1 - k) + 0.55 * arc(k); o.scared = k < 1; land(o, t, b, i) },
  parts: (c) => {
    const { t } = c, b = extent(c.line), m = mirrorSize(c.line), dx = way(c), y = height(t), go = back(c, 0.6, END), u = t - T
    return [t >= END ? null : place(b.cx + dx + go, y, m.z, { rx: -0.04 }), ...shards(m.w).map((q, i) => { const k = at(t, T, 0.78); return k >= 1 ? null : place(b.cx + dx + q.x * (1 + 0.12 * k), max(0.06, y + 0.14 + q.y + (u > 0 ? (0.6 + dice(i)) * u - 9 * u * u : 0)), m.z + (u > 0 ? (0.3 + 1.1 * dice(i, 2)) * k : 0), { rx: -0.04 + (u > 0 ? (dice(i, 4) + 0.6) * 2.6 * k : 0), rz: (dice(i, 6) - 0.5) * 3 * k, s: 1 - 0.95 * inn(at(t, 0.58, 0.78)) }) })]
  },
  puffs: (line) => feet(line, 0.68, 0.28),
  cues: [['snap/whistle', 0, 0.03, 0.8], ['snap/tap', 0.25, 0.05, 0.7], ['snap/shell', T, 0.07, 1.6], ['snap/ding', 0.46, 0.03, 1.8]]
}

// ─── Stage 30: white gloves set the pieces, the master last ──────────────────────────────────────────────────────────
const setAt = (line: readonly Spot[], i: number): number => { const e = line[i]!; if (e.r > 0.5) return 0.6; const small = line.filter((q) => q.r <= 0.5), n = small.filter((q) => q.x < e.x || (q.x === e.x && q.z < e.z)).length; return 0.27 + 0.2 * (n / max(1, small.length - 1)) }
const gloveMove: Moves = {
  egg: (c, i, o) => { const a = setAt(c.line, i); if (c.t < a) { const g = held(c, i); o.x = g.x; o.y = g.y; o.roll = 0.05 * sin(c.t * 16 + i) } else land(o, c.t, a, i, c.line[i]!.r > 0.5 ? 0.2 : 0.12) },
  parts: (c) => c.line.map((e, i) => { const a = setAt(c.line, i), g = held(c, i), k = at(c.t, a + 0.03, a + 0.24), s = sz(e); return k >= 1 ? null : place(e.x + g.x + (c.off + 4) * inn(k), g.y + e.r * TALL * 0.9 + 1.7 * inn(k) + 0.1 * at(c.t, a, a + 0.03), e.z, { rz: -0.35 * inn(k), s: min(1.5, s) }) }),
  puffs: () => [],
  cues: [['snap/tap', 0.27, 0.05, 1.3], ['snap/tap', 0.32, 0.05, 1.4], ['snap/tap', 0.37, 0.05, 1.3], ['snap/tap', 0.42, 0.05, 1.5], ['snap/tap', 0.47, 0.05, 1.4], ['snap/slam', 0.6, 0.04, 1.2]]
}
const held = (c: Ctx, i: number): { x: number; y: number } => { const a = setAt(c.line, i), e = c.line[i]!, b = e.r > 0.5 ? 0.42 : 0.22, d = (i % 3) * 0.02; return { x: (c.off + 3.6) * (1 - out(at(c.t, d + (e.r > 0.5 ? 0.12 : 0), b + d * 0.5))), y: 0.75 * (1 - inn(at(c.t, a - 0.13, a))) } }

// ─── The places (owner 28 Dec 2026): five made for the line-ups of stages 1-5; setup.ts says who sets whose ──────────
/** Something that crosses the line-up from the right: in to its right end, along it, and out on the left. `margin`: room beside the ends. */
const IN = 0.21, ALONG = 0.62
const crossing = (c: Ctx, margin: number): number => { const b = extent(c.line), a = b.x1 + margin, z = b.x0 - margin; return c.t < IN ? mix(c.off + 4, a, out(at(c.t, 0, IN))) : c.t < ALONG ? mix(a, z, at(c.t, IN, ALONG)) : mix(z, -(c.off + 4), inn(at(c.t, ALONG, END))) }
/** When it has gone `past` cells beyond x. */
const passes = (line: readonly Spot[], margin: number, x: number, past: number): number => { const b = extent(line), a = b.x1 + margin, z = b.x0 - margin; return mix(IN, ALONG, cl((a - (x - past)) / (a - z))) }

// A hen struts along and drops the eggs behind her (the player's arrowhead at stage 1).
const henMove: Moves = {
  egg: ({ t, line }, i, o) => { const e = line[i]!, b = extent(line), t0 = passes(line, 0.8, e.x, 0.4); if (t < t0) { o.size = 0; return } const k = at(t, t0, t0 + 0.17); o.size = 0.6 + 0.4 * out(at(t, t0, t0 + 0.08)); o.z = (b.cz - e.z) * (1 - out(k)); o.y = 0.5 * (1 - k) + 0.3 * arc(k); o.roll = -0.7 * (1 - k); land(o, t, t0 + 0.17, i, 0.24) },
  parts: (c) => {
    const { t } = c, b = extent(c.line), x = crossing(c, 0.8), step = t * 52, y = 0.1 * abs(sin(step)), z = b.cz, q: Partial<Place> = { rz: 0.12 * sin(step * 0.5) }, flap = 0.35 + 0.5 * abs(sin(t * 40))
    return [place(x, y, z, q), place(x + 0.05, y + 0.95, z - 0.4, { rx: flap }), place(x + 0.05, y + 0.95, z + 0.4, { rx: -flap }), place(x, y + 0.42, z - 0.17, { rz: 0.9 * sin(step) }), place(x, y + 0.42, z + 0.17, { rz: -0.9 * sin(step) }), place(x - 0.42 - 0.12 * sin(step), y + 1.15, z, { rz: 0.15 * sin(step) })]
  },
  puffs: (line) => line.slice(0, 5).map((e) => [e.x + 0.2, e.z + 0.3, passes(line, 0.8, e.x, 0.4) + 0.12, 0.3] as const),
  cues: [['snap/tap', 0.02, 0.04, 1.4], ['snap/squeak', 0.18, 0.05, 0.7], ['snap/plop', 0.33, 0.05, 1.1], ['snap/plop', T, 0.05, 1.3], ['snap/plop', 0.52, 0.05, 1.2], ['snap/squeak', 0.64, 0.05, 0.75]]
}

// The ball return of the bowling alley: a hood beside the lane, and they come rolling out of it like balls.
const BALL = 0.25
const ballAt = (line: readonly Spot[], i: number): number => { const far = line.filter((e) => e.x < line[i]!.x - 1e-6).length; return T + far * min(0.016, 0.13 / max(1, line.length)) }
export const hoodX = (line: readonly Spot[]): number => extent(line).x1 + 1.25
const ballsReturn: Moves = {
  egg: ({ t, line }, i, o) => {
    const e = line[i]!, b = extent(line), t0 = ballAt(line, i), u = at(t, t0, t0 + BALL), k = 1 - (1 - u) ** 2; if (t < t0) { o.size = 0; return }
    o.size = 0.5 + 0.5 * out(at(t, t0, t0 + 0.07)); o.x = (hoodX(line) - 0.3 - e.x) * (1 - k); o.z = (b.cz - e.z) * (1 - k); o.roll = -PI * 2 * (1 - k); o.y = (TALL * e.r * (1 - cos(o.roll))) / 2; o.scared = t < t0 + BALL + 0.25
    if (t > t0 + BALL) o.roll = 0.16 * ring(t, t0 + BALL, 7, 26)
  },
  parts: (c) => { const { t, line } = c, b = extent(line), go = back(c, 0.6, END), x = hoodX(line) + way(c) + go, kick = 0.1 * ring(t, T, 7, 34); return [place(x + kick, 0, b.cz, { rz: -kick * 0.4 }), place(x + kick - 0.02, 1.06, b.cz, { rx: t * 16 })] },
  puffs: (line) => { const b = extent(line); return [[hoodX(line) - 0.9, b.cz + 0.3, T, 0.6], ...feet(line, T + BALL, 0.3, 4)] },
  cues: [['snap/whirr', 0.02, 0.05, 0.9], ['snap/rattle', 0.3, 0.05, 0.8], ['snap/clack', T, 0.06, 0.8], ['snap/clack', 0.62, 0.05, 1.2], ['snap/clack', 0.7, 0.04, 1.35]]
}

// The toaster: clack, and they are done (the player's eggs fly to their places round the plate).
const POP = 0.27
const toasterMove: Moves = {
  egg: ({ t, line }, i, o) => { const e = line[i]!, b = extent(line), t0 = T + (i % 4) * 0.012; if (t < t0) { o.size = 0; return } const k = at(t, t0, t0 + POP); o.size = 0.55 + 0.45 * out(at(t, t0, t0 + 0.08)); o.x = (b.cx + 0.12 * (e.x - b.cx) - e.x) * (1 - k); o.z = (b.cz - e.z) * (1 - k); o.y = 0.9 * (1 - k) + 1.7 * arc(k); o.roll = odd(i) * 1.6 * (1 - k) * k * 2; o.scared = true; land(o, t, t0 + POP, i, 0.34) },
  parts: (c) => {
    const { t, line } = c, b = extent(line), go = back(c, 0.52, END), x = b.cx + way(c) + go, hum = t > 0.27 && t < T ? 0.03 * sin(t * 160) : 0, y = height(t) + 0.3 * arc(at(t, T, T + 0.16)) + go * 0.1, down = t < T ? 0.34 : 0.34 * (1 - out(at(t, T, T + 0.05))), up = (s: number): number => (t < T ? -0.32 : -0.32 + 1.9 * arc(at(t, T, 0.76 + s * 0.05)))
    return [place(x + hum, y, b.cz, { rz: hum }), place(x + 1.13 + hum, y + 1.02 - down, b.cz), ...[-1, 1].map((s) => place(x + s * 0.12, y + 0.72 + up(s), b.cz + s * 0.2, { rz: s * (t < T ? 0 : 2.4 * at(t, T, 0.8)) }))]
  },
  puffs: (line) => { const b = extent(line); return [[b.cx - 0.6, b.cz, T, 0.6], [b.cx + 0.6, b.cz, T, 0.6], ...feet(line, T + POP, 0.32, 6)] },
  cues: [['snap/tap', 0.25, 0.05, 0.9], ['snap/whirr', 0.27, 0.03, 1.5], ['snap/ding', T, 0.06, 1.3], ['snap/boing', T, 0.05, 1.4], ['snap/plop', 0.7, 0.05]]
}

// The ice machine: it drives over the rink, and where it was the ice shines and a team is on it, still spinning.
const zamboniMove: Moves = {
  egg: ({ t, line }, i, o) => { const e = line[i]!, b = extent(line), t0 = passes(line, 1.5, e.x, 1.3); if (t < t0) { o.size = 0; return } const k = out(at(t, t0, t0 + 0.18)); o.size = 0.5 + 0.5 * out(at(t, t0, t0 + 0.07)); o.x = -0.5 * (1 - k); o.z = (b.cz - e.z) * 0.8 * (1 - k); o.y = 0.12 * arc(k); o.roll = 0.5 * (1 - k) + 0.14 * ring(t, t0 + 0.1, 5, 24) * odd(i); o.scared = t < t0 + 0.3 },
  parts: (c) => { const { t } = c, b = extent(c.line), x = crossing(c, 1.5), y = 0.02 * sin(t * 90), wheel = t * 60; return [place(x, y, b.cz, { rz: 0.012 * sin(t * 70) }), ...[[-0.72, -0.62], [0.72, -0.62], [-0.72, 0.62], [0.72, 0.62]].map(([dx, dz]) => place(x + dx!, 0.26, b.cz + dz!, { rz: wheel })), place(x + 0.62, y + 1.52, b.cz, { ry: t * 22 })] },
  puffs: (line) => { const b = extent(line); return line.slice(0, 6).map((e) => [e.x + 0.3, b.cz + 0.6, passes(line, 1.5, e.x, 0.9), 0.42] as const) },
  cues: [['snap/whirr', 0, 0.06, 0.6], ['snap/whirr', 0.3, 0.05, 0.7], ['snap/whistle', T, 0.03, 1.5], ['snap/tap', 0.5, 0.04, 1.6], ['snap/tap', 0.62, 0.04, 1.8]]
}

// Pigeons: one for every egg; they let go one after the other and flap on (the player's wedge at stage 5).
const FLOCK = 13
const pigeonsMove: Moves = {
  egg: (c, i, o) => { const h = held(c, i), a = setAt(c.line, i); o.x = h.x; o.y = h.y; o.roll = c.t < a ? 0.16 * sin(c.t * 26 + i) * min(1, h.y * 2) : 0; o.scared = c.t < a + 0.15; land(o, c.t, a, i, 0.24) },
  parts: (c) => c.line.slice(0, FLOCK).flatMap((e, i) => {
    const h = held(c, i), a = setAt(c.line, i), s = sz(e), k = at(c.t, a, END), x = e.x + h.x + onward(c, a, END), y = h.y + TALL * e.r - 0.05 + 2.2 * io(k), flap = 0.35 + 0.95 * sin(c.t * 46 + i * 1.7); if (c.t >= END) return [null, null, null]
    const w = (q: number): Place => place(x + 0.02 * s, y + 0.36 * s, e.z - q * 0.15 * s, { ry: PI, rx: q * flap, s }); return [place(x, y, e.z, { ry: PI, rz: -0.12, s }), w(-1), w(1)]
  }),
  puffs: (line) => feet(line, 0.5, 0.3, 6),
  cues: [['snap/squeak', 0.02, 0.03, 0.55], ['snap/puff', 0.14, 0.04, 1.5], ['snap/puff', 0.28, 0.04, 1.7], ['snap/plop', T, 0.05], ['snap/plop', 0.52, 0.04, 1.2], ['snap/puff', 0.62, 0.04, 1.6]]
}

export const MOVES: Readonly<Record<MoveKind, Moves>> = Object.freeze({
  hen: henMove, balls: ballsReturn, toaster: toasterMove, zamboni: zamboniMove, pigeons: pigeonsMove,
  quilt: quiltMove, plank: plankMove, crate: crateMove, holes: holesMove, trolley: trolleyMove, claws: clawsMove, stones: stonesMove, floe: floeMove, ship: shipMove, whirl: whirlMove, cloche: clocheMove, balloons: balloonsMove, mould: mouldMove, magnet: magnetMove, springs: springsMove, ufo: ufoMove, curtain: curtainMove, coffin: coffinMove, mirror: mirrorMove, gloves: gloveMove,
  geese: wingsMove([['snap/whistle', 0, 0.03, 1.1], ['snap/squeak', 0.14, 0.04, 0.6], ['snap/plop', 0.45, 0.05], ['snap/plop', 0.52, 0.04, 1.2], ['snap/squeak', 0.6, 0.03, 0.8]]),
  bats: wingsMove([['snap/squeak', 0, 0.03, 1.9], ['snap/squeak', 0.12, 0.03, 2.1], ['snap/squeak', 0.24, 0.03, 1.8], ['snap/plop', 0.46, 0.05], ['snap/plop', 0.54, 0.04, 1.2]]),
  snow: ballsMove('snow', [['snap/rattle', 0, 0.03, 0.6], ['snap/puff', T, 0.07], ['snap/puff', 0.46, 0.05, 1.3]]),
  gum: ballsMove('gum', [['snap/boing', 0.05, 0.04, 1.2], ['snap/boing', 0.18, 0.04, 1.5], ['snap/bubble', T, 0.08], ['snap/bubble', 0.46, 0.06, 1.3]]),
  capsule: ballsMove('capsule', [['snap/tap', 0.07, 0.05, 1.3], ['snap/tap', 0.2, 0.05, 1.5], ['snap/tap', 0.3, 0.04, 1.7], ['snap/plop', T, 0.07, 1.3], ['snap/ding', 0.47, 0.04, 1.4]]),
  portal: spoutMove('portal', [['snap/orbit', 0, 0.05, 1.1], ['snap/plop', 0.16, 0.05], ['snap/plop', 0.24, 0.05, 1.2], ['snap/plop', 0.33, 0.05, 1.1], ['snap/plop', T, 0.05, 1.3], ['snap/bubble', 0.7, 0.04, 0.8]]),
  hat: spoutMove('hat', [['snap/ding', 0.02, 0.05, 1.5], ['snap/boing', 0.15, 0.04, 1.3], ['snap/boing', 0.25, 0.04, 1.5], ['snap/boing', 0.35, 0.04, 1.4], ['snap/boing', T, 0.05, 1.6]])
})
