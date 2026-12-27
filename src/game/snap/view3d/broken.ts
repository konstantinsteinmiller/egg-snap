// A rival's egg that goes over the edge cracks open on the table (owner 27 Dec 2026). Nothing of it is a fixed film: each
// egg breaks at its own height and both halves are bodies of their own from then on: weight, inertia, a curved shell that
// touches the table where it really is, bounce and friction. They tumble, roll out, push each other (and the shells that
// lie there already) aside and come to lie as their shape and the throw decide, so no two breaks look the same. The white runs out between them with the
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

/** One half of a shell, a rigid body. Board units over the table; it turns about its own middle of mass. */
export interface Half {
  upper: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number
  /** How it lies, and how fast it turns (rad/s, world axes). */
  q: Quaternion; w: Vector3
  /** Its middle of mass in the egg (radii from the egg's axis and foot): a broken shell never has it quite in the middle. */
  mid: Vector3
  /** Where its shell can touch (radii from `mid`). */
  skin: Float32Array
  /** How far its lowest point is over the table, how long it has been lying quietly (s). */
  air: number; quiet: number
}
export interface Mess {
  id: number; skin: string; hue: number; r: number; /** Where it broke open: the white lies here. */ x: number; z: number; H: number
  cut: number; top: number; halves: [Half, Half]; at: number; gone: number; age: number; still: boolean; /** Another shell leans on it hard. */ tight: boolean
  /** The puddle: its size, how fast it runs, its shape, its yolk (0: the yolk broke too). */
  wide: number; fast: number; seed: number; yolk: number; crumbs: number
}

/** The outline of the egg: how wide it is `h` radii over its foot. */
const wide = (h: number): number => { const k = (h - MID) / (h > MID ? UP : DOWN); return Math.sqrt(Math.max(0, 1 - k * k)) * 1.04 }
/** Points all over a half: its broken rim, the shell, and for a cap the top of what it wears. */
const skinOf = (upper: boolean, cut: number, top: number, mid: Vector3): Float32Array => {
  const p: number[] = [], ring = (h: number, r: number, n: number, turn: number): void => { for (let i = 0; i < n; i++) { const a = ((i + turn) / n) * Math.PI * 2; p.push(Math.cos(a) * r - mid.x, h - mid.y, Math.sin(a) * r - mid.z) } }
  const end = upper ? MID + UP : MID - DOWN; ring(cut, wide(cut), 24, 0)
  for (let i = 1; i < 7; i++) { const k = Math.sin((i / 7) * Math.PI / 2), h = cut + (end - cut) * k; ring(h, wide(h), i > 5 ? 10 : 20, (i % 2) / 2) }
  ring(end, 0, 1, 0); if (upper && top > MID + UP + 0.05) ring(top - 0.06, 0.3, 10, 0); return new Float32Array(p)
}
/** Where a half's body is. */
const body = (_m: Mess, h: Half): [number, number] => [h.x, h.z]
/** Turning inertia by mass and radius²: about its own axis, and across it. Friction, bounce, how fast a roll runs out. */
const SPIN = 0.42, TIP = 0.34, MU = 0.45, BOUNCE = 0.32, ROLL = 2.2, STICK = 6
const NEVER = 6, N = new Vector3(), V1 = new Vector3(), V2 = new Vector3(), V3 = new Vector3(), AX = new Vector3(), DQ = new Quaternion()
const touch: { r: Vector3; deep: number; push: number; fx: number; fz: number; want: number }[] = Array.from({ length: 24 }, () => ({ r: new Vector3(), deep: 0, push: 0, fx: 0, fz: 0, want: 0 }))
/** What a turning push does to the half: its inertia is another about its axis than across it. */
const turnBy = (h: Half, r: number, l: Vector3): void => { const along = AX.dot(l), a = 1 / (TIP * r * r), b = 1 / (SPIN * r * r) - a; h.w.addScaledVector(l, a).addScaledVector(AX, along * b) }
const soft = (r: number, at: Vector3, dir: Vector3): number => { V3.crossVectors(at, dir); const along = AX.dot(V3), a = 1 / (TIP * r * r), b = 1 / (SPIN * r * r) - a; return 1 / (1 + V3.lengthSq() * a + along * along * b) }
const UPW = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), NEAR = new Vector3(0, 0, 1)
/** One step of one half: it falls, turns, and the table answers at every point it touches. True: it still moves. */
const move = (h: Half, r: number, age: number): boolean => {
  h.vy -= G * STEP; let n = 0, low = Infinity
  // the points it would press into the table with, the deepest ones
  for (let i = 0; i < h.skin.length; i += 3) {
    N.set(h.skin[i]! * r, h.skin[i + 1]! * r, h.skin[i + 2]! * r).applyQuaternion(h.q); const y = h.y + N.y; low = Math.min(low, y)
    if (y > 0.004) continue
    if (n < touch.length) { const c = touch[n++]!; c.r.copy(N); c.deep = -y } else { let k = 0; for (let j = 1; j < n; j++) if (touch[j]!.deep < touch[k]!.deep) k = j; if (-y > touch[k]!.deep) { touch[k]!.r.copy(N); touch[k]!.deep = -y } }
  }
  h.air = Math.max(0, low)
  if (n) {
    AX.copy(UPW).applyQuaternion(h.q)
    for (let i = 0; i < n; i++) { const c = touch[i]!, vn = h.vy + V1.crossVectors(h.w, c.r).y; c.push = c.fx = c.fz = 0; c.want = vn < -0.6 ? -vn * BOUNCE : 0 }
    for (let turn = 0; turn < 8; turn++) for (let i = 0; i < n; i++) {
      const c = touch[i]!; V1.crossVectors(h.w, c.r)
      let was = c.push; c.push = Math.max(0, was + (c.want - (h.vy + V1.y)) * soft(r, c.r, UPW)); let d = c.push - was; h.vy += d; turnBy(h, r, V2.crossVectors(c.r, UPW).multiplyScalar(d))
      const most = MU * c.push; V1.crossVectors(h.w, c.r); was = c.fx; c.fx = clamp(was - (h.vx + V1.x) * soft(r, c.r, RIGHT), -most, most); d = c.fx - was; h.vx += d; turnBy(h, r, V2.crossVectors(c.r, RIGHT).multiplyScalar(d))
      V1.crossVectors(h.w, c.r); was = c.fz; c.fz = clamp(was - (h.vz + V1.z) * soft(r, c.r, NEAR), -most, most); d = c.fz - was; h.vz += d; turnBy(h, r, V2.crossVectors(c.r, NEAR).multiplyScalar(d))
    }
    // shell on wood, wet inside: a roll runs out, and the last little rocking sticks, the more so the longer it lies in the white
    const s = h.w.length(), left = Math.max(0, s * Math.exp(-ROLL * STEP) - (STICK + 16 * Math.max(0, age - 0.9)) * STEP); if (s > 0) h.w.multiplyScalar(left / s)
    if (!left && Math.hypot(h.vx, h.vy, h.vz) < 0.3 * Math.sqrt(r / 0.35)) h.vx = h.vy = h.vz = 0 // (it sticks: no creeping on)
    if (low < 0) h.y -= low * 0.35
  }
  h.x += h.vx * STEP; h.y += h.vy * STEP; h.z += h.vz * STEP
  const a = h.w.length() * STEP; if (a > 1e-7) h.q.premultiply(DQ.setFromAxisAngle(V1.copy(h.w).normalize(), a)).normalize()
  const moving = !n || Math.hypot(h.vx, h.vy, h.vz) > 0.06 || h.w.length() > 0.12; h.quiet = moving ? 0 : h.quiet + STEP; return h.quiet < 0.15
}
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
    const v = Math.hypot(vx, vz), keep = (v > 2.2 ? 2.2 / v : 1) * a(0.25, 0.7), way = a(0, Math.PI * 2), other = way + Math.PI + a(-1.1, 1.1), cut = a(1.2, 1.62), spin = new Quaternion().setFromAxisAngle(UPW, a(0, Math.PI * 2))
    // the lower half is knocked aside and rocks on its round foot; the cap is thrown off, tumbling the way it flies
    const half = (upper: boolean, dir: number, go: number, up: number, tip: number, twist: number): Half => {
      const off = a(0.04, 0.34), to = a(0, Math.PI * 2), mid = new Vector3(Math.cos(to) * off, upper ? cut + 0.4 * (Math.min(top, 2.8) - cut) : 0.62, Math.sin(to) * off), at = new Vector3(mid.x, 0, mid.z).applyQuaternion(spin).multiplyScalar(r), skew = dir + a(-0.5, 0.5)
      return { upper, x: x + at.x, z: z + at.z, y: (mid.y - MID + DOWN) * r, vx: vx * keep + Math.cos(dir) * go, vz: vz * keep + Math.sin(dir) * go, vy: up, q: spin.clone(), w: new Vector3(Math.sin(skew) * tip, twist, -Math.cos(skew) * tip), mid, skin: skinOf(upper, cut, top, mid), air: 0, quiet: 0 }
    }
    const low = half(false, way, a(0.5, 1.5), a(0, 0.9), a(1, 5), a(-4, 4)), cap = half(true, other, a(0.7, 2), a(1.7, 3.4), a(2.5, 9.5) * (rnd() < 0.15 ? -0.6 : 1), a(-6, 6))
    const m: Mess = { id: p.id, skin: p.skin, hue, r, x, z, H, cut, top, halves: [low, cap], at: now, gone: now + LIFE + a(0, 0.7), age: 0, still: false, tight: false, wide: a(1.25, 1.85), fast: a(2, 5), seed: a(0, 40), yolk: rnd() < 0.2 ? 0 : a(0.85, 1.1), crumbs: Math.round(a(5, 12)) }
    this.list.push(m); this.done.add(p.id); const live = this.list.filter((q) => q.gone > now); if (live.length > MAX) live[0]!.gone = now
    for (const q of this.list) q.still = false // (they may get a push)
    return m
  }
  /** Nothing comes to lie here (what hatched dances there). */
  keep: { x: number; z: number; r: number } | null = null
  /** The big egg bursts where it stands: its top flies up and back, the rest is kicked aside, `to` (±1) the way it has room. It stays till `clear`. */
  burst(p: Pick<Puck, 'id' | 'skin' | 'radius'>, hue: number, now: number, x: number, z: number, H: number, to: number, top: number, rnd: () => number = Math.random): Mess {
    const m = this.add(p, hue, now, x, z, 0, 0, 0, top, rnd), [low, cap] = m.halves, k = Math.sqrt(p.radius / 0.35), a = (lo: number, hi: number): number => (lo + (hi - lo) * rnd()) * k
    m.H = H; m.yolk = 0; m.gone = Infinity
    low.vx = to * a(1.4, 2); low.vz = -a(0.7, 1.2); low.vy = a(0.8, 1.3); low.w.set(-a(0.3, 0.9), a(-1.2, 1.2), -to * a(0.8, 1.6)).divideScalar(k)
    cap.vx = -to * a(0.5, 1.1); cap.vz = -a(1.3, 1.9); cap.vy = a(2.9, 3.5); cap.w.set(-a(3.4, 5.4), a(-2, 2), to * a(0.5, 1.6)).divideScalar(k); return m
  }
  /** `calm` (reduced motion): what fell lies there at once. */
  step(dt: number, calm = false): void {
    if (calm) { if (this.list.some((m) => !m.still)) for (let i = 0; i < 480; i++) this.tick(); for (const m of this.list) m.still = true; return }
    if (this.list.some((m) => !m.still)) for (let n = Math.max(1, Math.round(Math.min(dt, 0.05) / STEP)); n > 0; n--) this.tick()
  }
  private tick(): void {
    for (const m of this.list) {
      if (m.still) continue
      m.age += STEP; let busy = m.age < 0.4 || (m.tight && m.age < 7); m.tight = false
      for (const h of m.halves) if (move(h, m.r, m.age)) busy = true
      if (m.age > NEVER) busy = false
      if (!busy) m.still = true
    }
    this.apart()
  }
  /** Shells push each other aside, make way for the yolks, and stay off the board's frame. */
  private apart(): void {
    const all = this.list.flatMap((m) => m.halves.map((h) => ({ m, h })))
    for (let i = 0; i < all.length; i++) {
      const { m, h } = all[i]!, [x, z] = body(m, h), push = (dx: number, dz: number): void => { h.x += dx; h.z += dz }
      if (this.keep && !m.still && h.air < m.r * 1.2) { const q = this.keep, dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz) || 1, lack = m.r * GIRTH + q.r - d; if (lack > 0) push((dx / d) * lack * 0.05, (dz / d) * lack * 0.05) }
      if (h.air < m.r * 0.9) {
        for (let j = i + 1; j < all.length; j++) {
          const o = all[j]!; if ((m.still && o.m.still) || o.h.air > o.m.r * 0.9) continue
          const [ox, oz] = body(o.m, o.h), dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz), lack = (m.r + o.m.r) * GIRTH - d; if (lack <= 0) continue
          if (lack > m.r * 0.12) for (const q of [m, o.m]) { q.tight = true; if (q.age < 7) q.still = false }
          const ux = d > 1e-3 ? dx / d : 1, uz = d > 1e-3 ? dz / d : 0, k = lack * 0.09; push(ux * k, uz * k); o.h.x -= ux * k; o.h.z -= uz * k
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
const Q = new Quaternion(), A = new Vector3(), E = new Euler()
/** A half as it is right now, laid over a plain pose. Gives back where its body is over the ground (for its shade). */
export const poseHalf = (m: Mess, h: Half, sunk: number, o: EggPose): [number, number] => {
  // written as the pitch, roll and yaw an egg is drawn with; that turns round the middle of its foot, this one round its mass
  E.setFromQuaternion(Q.copy(h.q), 'XZY'); A.set(h.mid.x, h.mid.y - MID, h.mid.z).multiplyScalar(m.r).applyQuaternion(Q)
  o.cut = h.upper ? 10 + m.cut : -(10 + m.cut); o.r = m.r; o.pitch = E.x; o.roll = -E.z; o.yaw = E.y; o.tall = 1
  o.x = h.x - A.x; o.z = h.z - A.z; o.y = -SLAB + h.y - A.y - MID * m.r - sunk * m.r * 2.7
  return body(m, h)
}
/** How far the white has run (0..1). */
export const run = (m: Mess, t: number): number => 1 - Math.exp(-t * m.fast)
