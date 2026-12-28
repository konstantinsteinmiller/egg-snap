// Who sets the table (roadmap #13; owner 27 Dec 2026: on every stage, every visit and every new round, for everybody):
// a helper brings the rival's line-up while the rival lands on its chair, or thumps the table if it sits there already.
// Every stage has its own. The first three are here: a pin machine, an egg box turned over like a cake tin and torn in
// two, a billiard rack that ends up as the rival's hat; the others are in setupMoves.ts.
// Since 28 Dec 2026 (owner) the player's line-up has a helper too, always another one than the rival's (`MINE`): the same
// machines, turned round to the player's side, so they come in from the left (`mineShift`, `mineParts`).
// WHO SETS WHAT BELONGS TO THE LINE-UP: change a formation in stages/, and look here whether its helper still suits it.
//
// Pure pictures: in the rules the pieces stand in their places from the first moment, so the player can pull at once.
// The rules it keeps: over after SETUP_S; one thump (the rival's) shakes the eggs out; a shot ends it within CUT_S;
// it comes from the side, never from above and never over the player's own. With reduced motion there is none.
// DOM-free and three-free. Places are board cells from the board's middle (x right, z to the player, y up), times are s.
import { END, MOVES, T, type Ctx, type Cue, type MoveKind, type Puff, type Spot } from './setupMoves'

export type { Spot } from './setupMoves'
type OldKind = 'pins' | 'box' | 'rack'
export type SetupKind = OldKind | MoveKind
export const SETUPS: Readonly<Record<string, SetupKind>> = Object.freeze({
  'w1-1': 'quilt', 'w1-2': 'pins', 'w1-3': 'box', 'w1-4': 'zamboni', 'w1-5': 'plank',
  'w2-1': 'crate', 'w2-2': 'holes', 'w2-3': 'geese', 'w2-4': 'trolley', 'w2-5': 'claws',
  'w3-1': 'stones', 'w3-2': 'snow', 'w3-3': 'floe', 'w3-4': 'ship', 'w3-5': 'whirl',
  'w4-1': 'gum', 'w4-2': 'cloche', 'w4-3': 'portal', 'w4-4': 'balloons', 'w4-5': 'mould',
  'w5-1': 'magnet', 'w5-2': 'springs', 'w5-3': 'hat', 'w5-4': 'ufo', 'w5-5': 'capsule',
  'w6-1': 'curtain', 'w6-2': 'coffin', 'w6-3': 'bats', 'w6-4': 'mirror', 'w6-5': 'gloves'
})
/** Remix boards take them in turn: those that suit any line-up on any table. */
export const REMIX_KINDS: readonly MoveKind[] = Object.freeze(['crate', 'balloons', 'capsule', 'stones', 'magnet', 'holes', 'springs', 'geese', 'cloche', 'ufo', 'gum', 'whirl', 'claws', 'bats', 'portal', 'hat'])
/** Who sets the player's own line-up. */
export const MINE: Readonly<Record<string, SetupKind>> = Object.freeze({
  'w1-1': 'hen', 'w1-2': 'balls', 'w1-3': 'toaster', 'w1-4': 'stones', 'w1-5': 'pigeons',
  'w2-1': 'trolley', 'w2-2': 'springs', 'w2-3': 'balloons', 'w2-4': 'gum', 'w2-5': 'magnet',
  'w3-1': 'zamboni', 'w3-2': 'crate', 'w3-3': 'stones', 'w3-4': 'geese', 'w3-5': 'snow',
  'w4-1': 'hen', 'w4-2': 'toaster', 'w4-3': 'capsule', 'w4-4': 'whirl', 'w4-5': 'cloche',
  'w5-1': 'claws', 'w5-2': 'balls', 'w5-3': 'pigeons', 'w5-4': 'crate', 'w5-5': 'magnet',
  'w6-1': 'balloons', 'w6-2': 'holes', 'w6-3': 'geese', 'w6-4': 'ufo', 'w6-5': 'portal'
})
const MINE_REMIX: readonly SetupKind[] = Object.freeze(['hen', 'toaster', 'zamboni', 'balls', 'pigeons'])
export const mineOf = (stageId: string): SetupKind | null => { const n = /^remix-(\d+)$/.exec(stageId); return MINE[stageId] ?? (n ? MINE_REMIX[Number(n[1]) % MINE_REMIX.length]! : null) }
export const setupOf = (stageId: string): SetupKind | null => { const n = /^remix-(\d+)$/.exec(stageId); return SETUPS[stageId] ?? (n ? REMIX_KINDS[(Number(n[1]) * 7) % REMIX_KINDS.length]! : null) }
export const SETUP_S = END, CUT_S = 0.15, POP_S = 0.35
/** The rival's landing (half of `ACT_S.arrive` and of `ACT_S.thump`, comedy.ts): everything lets go on it. */
export const THUMP_S = T
const isOld = (k: SetupKind): k is OldKind => k === 'pins' || k === 'box' || k === 'rack'
/** The one pin that holds on (its place in the line-up: the right end of the back row). */
export const LAST_PIN = 3

/** Where things are: middle of the line-up per kind (z), as the stages in stages/world1.ts place it. */
export const SETUP_Z: Readonly<Record<OldKind, number>> = Object.freeze({ pins: -1.94, box: -3.1, rack: -2.46 })
/** The box, upside down on the board: its middle this high. */
const BOX_REST = 0.48, BOX_TEAR = 0.62, RACK_FLY = 0.45, RACK_Y = 0.02

export interface Place { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; /** Its own stretch along x and y, on top of `s`. */ sx?: number; sy?: number }
const place = (x: number, y: number, z: number, o: Partial<Place> = {}): Place => ({ x, y, z, rx: 0, ry: 0, rz: 0, s: 1, ...o })
/** What one egg does besides standing there. `size` 0: it is not to be seen. */
export interface Shift { x: number; y: number; z: number; pitch: number; roll: number; tall: number; size: number; scared: boolean }

const cl = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, k: number): number => a + (b - a) * k
const at = (t: number, a: number, b: number): number => cl((t - a) / (b - a)), out = (k: number): number => 1 - (1 - k) ** 3, inn = (k: number): number => k * k, io = (k: number): number => k * k * (3 - 2 * k)
/** A ringing that dies away, from `t0` on. */
const ring = (t: number, t0: number, damp = 6, w = 26): number => (t < t0 ? 0 : Math.exp(-(t - t0) * damp) * Math.sin((t - t0) * w))
const { sin, cos, PI, exp } = Math

/** How far on it is: `t` since it began, `cut` when a shot ended it (or null), `off` how far to the right one is out of the picture. */
export interface Moment { t: number; cut: number | null; off: number }
const snap = (m: Moment): number => (m.cut === null ? 0 : at(m.t, m.cut, m.cut + CUT_S))
const held = (m: Moment): number => (m.cut === null ? m.t : Math.min(m.t, m.cut))

// ── The pin machine ──
const pinX = (t: number, off: number): number => off * (1 - out(at(t, 0, 0.25))) + (off + 3) * inn(at(t, 0.49, SETUP_S))
const pinY = (t: number): number => mix(2.1, 1.2, io(at(t, 0.05, 0.4))) + 0.12 * io(at(t, 0.46, 0.6)) + 0.35 * inn(at(t, 0.49, SETUP_S)) + 0.05 * ring(t, THUMP_S)
/** The plate hangs this much over the feet of the eggs it carries. */
const HANG = 1.02
// ── The egg box ──
const boxTurn = (t: number): number => cl((at(t, 0, 0.28) - 0.3) * 1.5) * PI
const boxAt = (t: number, off: number, head: Place | null): Place => {
  const f = at(t, 0, 0.28), up = io(at(t, 0.44, BOX_TEAR)), y = t < 0.28 ? mix(1.5, BOX_REST, f) + 1.7 * sin(f * PI) : BOX_REST + (t < 0.44 ? 0.03 * Math.abs(sin(t * 60)) : 0)
  // up to the rival, who tears it
  return place(mix(off * (1 - out(f)), (head?.x ?? 0) * 0.6, up), mix(y, 3, up), mix(SETUP_Z.box, head ? mix(SETUP_Z.box, head.z, 0.5) : SETUP_Z.box, up), { rx: boxTurn(t), rz: t > 0.44 ? 0.12 * sin((t - 0.44) * 26) : 0.1 * (1 - f) })
}
// ── The rack ──
const rackX = (t: number, off: number): number => off * (1 - out(at(t, 0, 0.28))), rackLow = (t: number): number => 0.62 * (1 - io(at(t, 0.14, 0.28)))
const rackRattle = (t: number): number => (t > 0.28 && t < 0.43 ? 0.2 * sin((t - 0.28) * 84) * (1 - at(t, 0.28, 0.43) * 0.4) : 0)

const ctx = (m: Moment, line: readonly Spot[], head: Place | null = null): Ctx => ({ t: held(m), off: m.off, line, head })
/** Egg `i` of the line-up `line`. `foot`: the middle of its round foot (it turns about that). Null: it just stands. */
export const eggShift = (kind: SetupKind, m: Moment, i: number, line: readonly Spot[], foot = 0): Shift | null => {
  const t = held(m), k = snap(m), e = line[i]; if (!e || k >= 1 || t >= 1.4) return null
  const { x, z } = e
  const o: Shift = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, tall: 1, size: 1, scared: false }, odd = i % 2 ? 1 : -1; void x
  if (t <= 0) return { ...o, size: 0 }
  if (!isOld(kind)) MOVES[kind].egg(ctx(m, line), i, o)
  else if (kind === 'pins') {
    const late = i === LAST_PIN, rel = late ? 0.66 : THUMP_S + 0.005 + i * 0.004, hang = Math.max(0, pinY(t) - HANG)
    if (t < rel) { o.x = pinX(t, m.off); o.y = hang; o.scared = late && t > 0.45; o.roll = o.scared ? 0.35 * sin(t * 42) : 0.12 * (1 - out(at(t, 0, 0.25))) + 0.05 * sin(t * 20 + i) }
    else if (late) { const u = at(t, rel, 0.82); o.x = pinX(rel, m.off) * (1 - u); o.y = 0.3 * (1 - u) + 0.75 * sin(u * PI); o.roll = -0.5 * sin(u * PI) + 0.12 * ring(t, 0.82, 7, 30); if (t > 0.82) o.tall = 1 - 0.3 * exp(-(t - 0.82) * 14); o.scared = t < 1.05 }
    else { const h = 0.2, fall = 0.058, u = at(t, rel, rel + fall); o.y = h * (1 - u * u); if (t > rel + fall) o.tall = 1 - 0.32 * exp(-(t - rel - fall) * 13); o.roll = 0.1 * ring(t, rel + fall, 7, 30) * odd; o.scared = t < rel + 0.25 }
  } else if (kind === 'box') {
    const th = boxTurn(t), c = boxAt(t, m.off, null)
    if (t < 0.44) { // in its cup, head out; under the box nobody sees them
      if (th > PI * 0.6) o.size = 0
      const h = -0.28 + foot, dz = z - SETUP_Z.box; o.x = c.x; o.y = c.y + h * cos(th) - dz * sin(th) - foot; o.z = c.z + h * sin(th) + dz * cos(th) - z; o.pitch = th; o.scared = true
    } else { const u = t - 0.44; o.tall = 1 - 0.45 * exp(-u * 12) * cos(u * 24); o.roll = 0.17 * ring(t, 0.46, 3.2, 17) * odd; o.scared = t < 0.8 }
  } else {
    o.x = rackX(t, m.off) + (t > 0.28 && t < 0.46 ? 0.12 * sin((t - 0.3) * 84) : 0); o.y = rackLow(t)
    o.roll = t < 0.28 ? -0.12 * cl(o.x) : t > RACK_FLY ? 0.09 * ring(t, RACK_FLY, 5, 24) * odd : 0; o.scared = t < 0.46
  }
  const q = 1 - out(k); o.x *= q; o.y *= q; o.z *= q; o.pitch *= q; o.roll *= q; o.tall = mix(1, o.tall, q); if (k > 0) o.size = Math.max(o.size, out(k))
  return o
}
/** After a loss (or any later visit): they only pop up, one after the other. */
export const eggPop = (t: number, i: number): number => { const k = at(t, i * 0.01, POP_S - 0.1 + i * 0.01); return k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2 }

/** The helper's parts, as many as its model has (view3d/helpers.ts); box: 1 and 2 are the torn halves on their way out. Null: not to be seen. */
export type Parts = (Place | null)[]
/** `head`: the rack as a hat on the rival's head. */
export const helperParts = (kind: SetupKind, m: Moment, head: Place | null, line: readonly Spot[] = []): Parts => {
  const t = held(m), gone = snap(m), none: Parts = [null, null, null]; if (m.t <= 0) return none
  const swept = (p: Place): Place | null => (gone >= 1 ? null : gone > 0 ? { ...p, x: p.x + (m.off + 4) * inn(gone), y: p.y + 1.6 * gone } : p)
  if (!isOld(kind)) return gone >= 1 || t >= SETUP_S ? [] : MOVES[kind].parts(ctx(m, line, head)).map((p) => p && swept(p))
  if (kind === 'pins') return t >= SETUP_S ? none : [swept(place(pinX(t, m.off), pinY(t), SETUP_Z.pins, { rz: 0.03 * ring(t, THUMP_S) })), null, null]
  if (kind === 'box') {
    if (t < BOX_TEAR) return [swept(boxAt(t, m.off, head)), null, null]
    if (t >= SETUP_S || gone > 0) return none
    const c = boxAt(BOX_TEAR, m.off, head), u = at(t, BOX_TEAR, SETUP_S) // one flies off to either side
    const half = (side: number): Place => place(c.x + side * (1.2 + (m.off + 2) * u), c.y + 1.2 * sin(u * PI) - 0.8 * inn(u), c.z, { rz: -side * u * 5, s: 1.2 })
    return [null, half(-1), half(1)]
  }
  const fly = Math.max(at(t, RACK_FLY, SETUP_S), gone), low = place(rackX(t, m.off) + rackRattle(t), rackLow(t) + RACK_Y, SETUP_Z.rack, { ry: PI / 2 })
  if (fly <= 0) return [low, null, null]
  if (!head) return fly < 1 ? [{ ...low, x: low.x + (m.off + 3) * inn(fly) }, null, null] : none
  const k = io(fly), arc = sin(fly * PI); if (fly >= 1) return [{ ...head, ry: head.ry + PI, rz: head.rz + 0.12 * ring(m.t, SETUP_S, 6, 26) }, null, null]
  return [place(mix(low.x, head.x, k) + 0.8 * arc, mix(low.y, head.y, k) + 1.7 * arc, mix(low.z, head.z, k), { rx: head.rx * k + k * PI * 2, ry: low.ry + (head.ry + PI - low.ry) * k, rz: head.rz * k + 0.5 * arc, s: mix(1, head.s, k) }), null, null]
}
/** Little clouds: where, since when (s) and how big. */
const PUFFS: Readonly<Record<OldKind, readonly Puff[]>> = Object.freeze({
  pins: [[-1.44, -3.2, 0.49, 0.4], [1.44, -3.2, 0.82, 0.45], [0, -0.7, 0.49, 0.4], [-0.6, -1.9, 0.49, 0.35], [0.7, -2, 0.49, 0.35]],
  box: [[-2.2, -2.3, 0.28, 0.6], [0, -2.1, 0.28, 0.5], [2.2, -2.3, 0.28, 0.6]],
  rack: [[-1.6, -1.7, 0.3, 0.4], [1.6, -1.7, 0.3, 0.4], [0, -0.9, 0.36, 0.45]]
})
/** What one hears: which sound (public/audio/sfx/snap), when, how loud. */
const CUES: Readonly<Record<OldKind, readonly Cue[]>> = Object.freeze({
  pins: [['snap/whirr', 0, 0.05], ['snap/clack', 0.49, 0.07, 0.85], ['snap/squeak', 0.6, 0.025, 1.7], ['snap/plop', 0.8, 0.05]],
  box: [['snap/whistle', 0, 0.03, 1.4], ['snap/carton', 0.27, 0.08], ['snap/rip', 0.6, 0.06]],
  rack: [['snap/rattle', 0.02, 0.06], ['snap/whistle', 0.47, 0.03, 1.3], ['snap/clack', 0.85, 0.07, 0.7]]
})
export const puffsOf = (kind: SetupKind, line: readonly Spot[]): readonly Puff[] => (isOld(kind) ? PUFFS[kind] : MOVES[kind].puffs(line))
export const cuesOf = (kind: SetupKind): readonly Cue[] => (isOld(kind) ? CUES[kind] : MOVES[kind].cues)

// ── The player's side: everything turned round by half about the board's middle ──
export const roundOf = (line: readonly Spot[]): Spot[] => line.map((e) => ({ x: -e.x, z: -e.z, r: e.r }))
/** Like `eggShift`, `helperParts` and `puffsOf`, for the player's line-up; `turned` is `roundOf` it. */
export const mineShift = (kind: SetupKind, m: Moment, i: number, turned: readonly Spot[], foot = 0): Shift | null => { const s = eggShift(kind, m, i, turned, foot); if (s) { s.x = -s.x; s.z = -s.z; s.pitch = -s.pitch; s.roll = -s.roll } return s }
export const mineParts = (kind: SetupKind, m: Moment, turned: readonly Spot[]): Parts => helperParts(kind, m, null, turned).map((p) => p && { ...p, x: -p.x, z: -p.z, rx: -p.rx, ry: p.ry + PI })
export const minePuffs = (kind: SetupKind, turned: readonly Spot[]): Puff[] => puffsOf(kind, turned).map(([x, z, t0, size]) => [-x, -z, t0, size] as const)
