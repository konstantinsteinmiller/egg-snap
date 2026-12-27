// A rival's egg that goes over the edge cracks open on the table (owner 27 Dec 2026). Nothing of it is a fixed film: each
// egg breaks at its own height, both halves are thrown, tumble, bounce, rock and push each other (and the shells that lie
// there already) aside until they lie still, so no two breaks look the same. The white runs out between them with the
// yolk in it (gel.ts). After LIFE seconds the shells sink into the table, the fluid soaks away and nothing is left to draw.
// A picture only, with dice of its own: for the match the piece fell off as ever.
import { Euler, Quaternion, Vector3 } from 'three'
import { FRAME_UNITS } from '../physics'
import type { Puck } from '../types'
import type { EggPose } from './eggs'
import { SLAB } from './slab'

export const MAX = 8
/** How long a broken egg lies there, and how long it takes to sink (s). */
export const LIFE = 10, SINK = 1.5
/** Where a shell breaks if nobody says otherwise (egg radii). `EggPose.cut`: from 10 on the rim is jagged, and the face is gone. */
export const BREAK_Y = 1.5
export const LOWER = -(10 + BREAK_Y), UPPER = 10 + BREAK_Y
/** The share of the fall (sim FALL_TIME) after which it meets the table. */
export const LAND = Math.sqrt(SLAB / 7.5) / 0.7
/** The egg's own middle, which a half turns round (egg radii), its half height above it, and gravity as the eye likes it. */
const MID = 0.93, UP = 1.47, DOWN = 1.02, G = 11, STEP = 1 / 120
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), ease = (k: number): number => k * k * (3 - 2 * k)

/** One half of a shell. Lengths in board units, `air`: how far its lowest point is over the table. */
export interface Half { upper: boolean; x: number; z: number; air: number; vx: number; vz: number; vy: number; /** Which way it tips (rad, 0: +x), and how far. */ way: number; wayV: number; lean: number; leanV: number; /** How it comes to lie. */ rest: number; stiff: number; damp: number; spin: number; spinV: number }
export interface Mess {
  id: number; skin: string; hue: number; r: number; /** Where it broke open: the white lies here. */ x: number; z: number; H: number
  cut: number; top: number; halves: [Half, Half]; at: number; gone: number; age: number; still: boolean; /** Another shell leans on it hard. */ tight: boolean
  /** The puddle: its size, how fast it runs, its shape, its yolk (0: the yolk broke too). */
  wide: number; fast: number; seed: number; yolk: number; crumbs: number
}

/** How far its lowest point is under the spot it turns round, tipped by `lean` (egg radii). */
export const under = (upper: boolean, cut: number, top: number, lean: number): number => {
  const c = Math.cos(lean), s = Math.abs(Math.sin(lean)); let low = Infinity
  for (let i = 0; i <= 8; i++) { const h = upper ? cut + ((MID + UP - cut) * i) / 8 : MID - DOWN + ((cut - MID + DOWN) * i) / 8, k = (h - MID) / (h > MID ? UP : DOWN); low = Math.min(low, (h - MID) * c - Math.sqrt(Math.max(0, 1 - k * k)) * 1.04 * s) }
  return -(upper ? Math.min(low, (top - MID) * c - 0.3 * s) : low)
}
/** Where a half's body is (it turns round the egg's middle, so a tipped cap lies beside that). */
const body = (m: Mess, h: Half): [number, number] => { const d = (h.upper ? 0.85 : -0.3) * Math.sin(h.lean) * m.r; return [h.x + Math.cos(h.way) * d, h.z + Math.sin(h.way) * d] }
const GIRTH = 0.98, YOLK = 0.42

export class Broken {
  private list: Mess[] = []; private done = new Set<number>()
  clear(): void { this.list.length = 0; this.done.clear() }
  /** It broke in this match, whether something of it still lies there or not. */
  has(id: number): boolean { return this.done.has(id) }
  get count(): number { return this.list.length }
  /** It breaks here, flying on by `vx, vz`. `H`: half the board, whose frame the shells stay off (0: far from the board); `top`: the height of its costume. */
  add(p: Pick<Puck, 'id' | 'skin' | 'radius'>, hue: number, now: number, x: number, z: number, H: number, vx = 0, vz = 0, top = 2.4, rnd: () => number = Math.random): Mess {
    const r = p.radius, a = (lo: number, hi: number): number => lo + (hi - lo) * rnd(), sign = (): number => (rnd() < 0.5 ? -1 : 1), out = H + FRAME_UNITS + r * 1.35, wide = Math.abs(x) > Math.abs(z)
    if (H > 0) { if (wide) x = Math.sign(x) * Math.max(Math.abs(x), out); else z = Math.sign(z || 1) * Math.max(Math.abs(z), out) }
    const v = Math.hypot(vx, vz), keep = (v > 2.2 ? 2.2 / v : 1) * a(0.25, 0.7), way = a(0, Math.PI * 2), other = way + Math.PI + a(-1.1, 1.1), roll = rnd(), tall = top > 2.6
    // the cap: over on its side, back on its rim like a bell, or upside down like a second bowl (a high hat cannot stand on its head)
    const rest = roll < 0.24 ? a(-0.12, 0.12) : roll < 0.46 && !tall ? a(2.6, 3.05) : a(1.55, 2.25), go = a(0.5, 1.5), kick = a(0.7, 2)
    const low: Half = { upper: false, x, z, air: 0, vx: vx * keep + Math.cos(way) * go, vz: vz * keep + Math.sin(way) * go, vy: a(0, 0.9), way: way + a(-0.7, 0.7), wayV: a(-2.5, 2.5), lean: 0, leanV: a(2, 7), rest: a(0.5, 1.4), stiff: a(45, 95), damp: a(3.2, 6), spin: a(0, Math.PI * 2), spinV: a(-5, 5) }
    const cap: Half = { upper: true, x, z, air: 0, vx: vx * keep + Math.cos(other) * kick, vz: vz * keep + Math.sin(other) * kick, vy: a(1.7, 3.6), way: other + a(-0.9, 0.9), wayV: a(-2, 2), lean: 0, leanV: Math.abs(rest) < 0.5 ? a(1, 3) * sign() : a(3.5, 8.5), rest, stiff: a(35, 80), damp: a(2.6, 5.5), spin: low.spin, spinV: a(-9, 9) }
    const m: Mess = { id: p.id, skin: p.skin, hue, r, x, z, H, cut: a(1.2, 1.62), top, halves: [low, cap], at: now, gone: now + LIFE + a(0, 0.7), age: 0, still: false, tight: false, wide: a(1.25, 1.85), fast: a(2, 5), seed: a(0, 40), yolk: rnd() < 0.2 ? 0 : a(0.85, 1.1), crumbs: Math.round(a(5, 12)) }
    this.list.push(m); this.done.add(p.id); const live = this.list.filter((q) => q.gone > now); if (live.length > MAX) live[0]!.gone = now
    for (const q of this.list) q.still = false // (they may get a push)
    return m
  }
  /** `calm` (reduced motion): what fell lies there at once. */
  step(dt: number, calm = false): void {
    if (calm) { if (this.list.some((m) => !m.still)) for (let i = 0; i < 480; i++) this.tick(); for (const m of this.list) m.still = true; return }
    if (this.list.some((m) => !m.still)) for (let n = Math.max(1, Math.round(Math.min(dt, 0.05) / STEP)); n > 0; n--) this.tick()
  }
  private tick(): void {
    for (const m of this.list) {
      if (m.still) continue
      m.age += STEP; let busy = m.age < 0.6 || (m.tight && m.age < 7); m.tight = false
      for (const h of m.halves) {
        h.vy -= G * STEP; h.air += h.vy * STEP; const flies = h.air > 0.004
        if (h.air <= 0) { h.air = 0; if (h.vy < -0.7) { h.vy *= -0.34; h.leanV *= 0.75; h.spinV *= 0.7 } else h.vy = 0 }
        if (!flies) { const drag = Math.exp(-4.6 * STEP); h.vx *= drag; h.vz *= drag; h.spinV *= Math.exp(-3.2 * STEP); h.wayV *= Math.exp(-3.4 * STEP); h.leanV += ((h.rest - h.lean) * h.stiff - h.leanV * h.damp) * STEP }
        h.x += h.vx * STEP; h.z += h.vz * STEP; h.lean += h.leanV * STEP; h.way += h.wayV * STEP; h.spin += h.spinV * STEP
        if (flies || Math.abs(h.leanV) > 0.03 || Math.abs(h.rest - h.lean) > 0.01 || Math.hypot(h.vx, h.vz) > 0.01) busy = true
      }
      if (!busy) m.still = true
    }
    this.apart()
  }
  /** Shells push each other aside, make way for the yolks, and stay off the board's frame. */
  private apart(): void {
    const all = this.list.flatMap((m) => m.halves.map((h) => ({ m, h })))
    for (let i = 0; i < all.length; i++) {
      const { m, h } = all[i]!, [x, z] = body(m, h), push = (dx: number, dz: number): void => { h.x += dx; h.z += dz }
      if (h.air < m.r * 0.9) {
        for (let j = i + 1; j < all.length; j++) {
          const o = all[j]!; if ((m.still && o.m.still) || o.h.air > o.m.r * 0.9) continue
          const [ox, oz] = body(o.m, o.h), dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz), lack = (m.r + o.m.r) * GIRTH - d; if (lack <= 0) continue
          if (lack > m.r * 0.12) for (const q of [m, o.m]) { q.tight = true; if (q.age < 7) q.still = false }
          const ux = d > 1e-3 ? dx / d : Math.cos(h.way), uz = d > 1e-3 ? dz / d : Math.sin(h.way), k = lack * 0.09; push(ux * k, uz * k); o.h.x -= ux * k; o.h.z -= uz * k
        }
        if (!m.still) for (const q of this.list) { if (!q.yolk) continue; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), lack = m.r * GIRTH + q.r * YOLK - d; if (lack > 0) { const k = lack * 0.05; push(d > 1e-3 ? (dx / d) * k : k, d > 1e-3 ? (dz / d) * k : 0) } }
      }
      if (m.H > 0 && !m.still) {
        const [bx, bz] = body(m, h), near = m.H + FRAME_UNITS + m.r * 1.05, far = near + m.r * 2.4
        if (Math.abs(bx) < near && Math.abs(bz) < near) { if (Math.abs(bx) > Math.abs(bz)) push(Math.sign(bx) * (near - Math.abs(bx)) * 0.25, 0); else push(0, Math.sign(bz || 1) * (near - Math.abs(bz)) * 0.25) }
        if (Math.abs(bx) > far) push((Math.sign(bx) * far - bx) * 0.1, 0); if (Math.abs(bz) > far) push(0, (Math.sign(bz) * far - bz) * 0.1)
      }
    }
  }
  /** `sunk` 0..1: how much of it the table has swallowed. */
  each(now: number, draw: (m: Mess, t: number, sunk: number) => void): void {
    this.list = this.list.filter((m) => now - m.gone < SINK); for (const m of this.list) draw(m, now - m.at, ease(clamp((now - m.gone) / SINK, 0, 1)))
  }
}
const Q = new Quaternion(), S = new Quaternion(), A = new Vector3(), Y = new Vector3(0, 1, 0), E = new Euler()
/** A half as it is right now, laid over a plain pose. Gives back where its body is over the ground (for its shade). */
export const poseHalf = (m: Mess, h: Half, sunk: number, o: EggPose): [number, number] => {
  // tipped towards `way`, turned round its own axis: written as the pitch, roll and yaw an egg is drawn with
  Q.setFromAxisAngle(A.set(Math.sin(h.way), 0, -Math.cos(h.way)), h.lean).multiply(S.setFromAxisAngle(Y, h.spin)); E.setFromQuaternion(Q, 'XZY')
  o.cut = h.upper ? 10 + m.cut : -(10 + m.cut); o.r = m.r; o.pitch = E.x; o.roll = -E.z; o.yaw = E.y; o.x = h.x; o.z = h.z
  o.tall = h.upper ? 1 : 1 - 0.28 * Math.exp(-m.age * 13); o.y = -SLAB + h.air + (under(h.upper, m.cut, m.top, h.lean) - MID * o.tall) * m.r - sunk * m.r * 2.7
  return body(m, h)
}
/** How far the white has run (0..1). */
export const run = (m: Mess, t: number): number => 1 - Math.exp(-t * m.fast)
