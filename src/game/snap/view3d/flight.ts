// Eggs that leave the board fast fly on into the room (tricks.ts): onto one of the things on the table, or, once a
// match, against the glass in front of the player, where they slide down squeaking. A picture only: for the match the
// piece fell off like any other.
import { FLY_S, REPLY_S, thingInLine, type Reply, type Thing } from '../tricks'
import type { Puck } from '../types'
import type { Bit } from './acts'
import type { EggPose } from './eggs'
import { SLAB } from './table'

export interface Flight { id: number; skin: string; owner: Puck['owner']; r: number; x: number; z: number; vx: number; vz: number; to: Thing | null; /** Against the glass: which side of the middle. */ side: 1 | -1; at: number; landed: boolean }
/** On its way to the glass, on it, and off it again (s). */
export const GLASS_FLY = 0.3, GLASS_S = 1.25, GLASS_OFF = 0.3
/** An egg this fast can hit the glass (cells/s), once a match, and only the bully's own. */
export const GLASS_SPEED = 7
const FX = (n: string): string => `images/snap/el/fx/${n}.webp`

/** Where the glass is this frame: a spot by stage px, and how large a radius of px is there. */
export interface Glass { at: (px: number, py: number) => { x: number; y: number; z: number }; size: (px: number) => number; W: number; H: number; pitch: number; yaw: number }

export class Flyers {
  private out = new Map<number, Flight | null>()
  private glass = false; private first = true
  /** A new match: the first one that flies takes the nearest thing. */
  fresh(): void { this.out.clear(); this.glass = false; this.first = true }
  has(id: number): boolean { return !!this.out.get(id) }
  forget(id: number): void { this.out.delete(id) }
  get flying(): number { let n = 0; for (const f of this.out.values()) if (f) n++; return n }
  /** A piece went over the edge: does it fly on? True: it is drawn here from now on. */
  take(p: Puck, now: number, world: number, x: number, z: number): boolean {
    const known = this.out.get(p.id); if (known !== undefined) return known !== null
    const v = Math.hypot(p.vx, p.vy), to = thingInLine(world, x, z, p.vx, p.vy, this.first ? 0.8 : undefined), glass = !to && !this.glass && p.owner === 'npc' && v >= GLASS_SPEED
    if (!to && !glass) { this.out.set(p.id, null); return false }
    if (to) this.first = false; else this.glass = true
    this.out.set(p.id, { id: p.id, skin: p.skin, owner: p.owner, r: p.radius, x, z, vx: p.vx / v, vz: p.vy / v, to, side: p.id % 2 ? 1 : -1, at: now, landed: false }); return true
  }
  each(now: number, draw: (f: Flight, t: number) => void): void { for (const [id, f] of this.out) if (f) { const t = now - f.at; if (t < 0 || t > (f.to ? FLY_S + REPLY_S : GLASS_FLY + GLASS_S + GLASS_OFF)) this.out.set(id, null); else draw(f, t) } }
}

/** The flying piece `t` s after it left; `bits` lie in the world. `o.r` 0: it is not to be seen (any more). */
export const poseFlight = (f: Flight, t: number, o: EggPose, glass: Glass, calm: boolean): Bit[] => {
  const bits: Bit[] = [], put = (art: string, x: number, y: number, z: number, w: number, alpha: number, rot = 0): void => { bits.push({ art: FX(art), x, y, z, w, rot, alpha }) }
  o.mouth = 'oh'; o.brow = -0.35; const q = f.to
  if (!q) { // the glass
    const sx = glass.W * (0.5 + f.side * 0.17), px = Math.min(glass.W, glass.H) * 0.13, u = Math.min(1, t / GLASS_FLY), s = Math.max(0, (t - GLASS_FLY) / GLASS_S), off = Math.max(0, (t - GLASS_FLY - GLASS_S) / GLASS_OFF)
    const slip = calm ? 0 : s < 0.25 ? 0 : (Math.min(1, s) - 0.25) / 0.75, sy = glass.H * (0.36 + 0.3 * slip * slip + off * off * 0.9), to = glass.at(sx, sy), R = glass.size(px), e = u * u
    o.x = f.x + (to.x - f.x) * e; o.y = -0.1 + (to.y + 0.1) * e; o.z = f.z + (to.z - f.z) * e; o.r = f.r + (R - f.r) * e; o.yaw = glass.yaw; o.pitch = u < 1 ? (1 - u) * 6 - glass.pitch * u : -glass.pitch
    if (u >= 1) { o.tall = 1.12 - 0.3 * Math.exp(-(t - GLASS_FLY) * 14); o.blink = s > 0.12 && s < 0.2 ? 1 : 0; o.roll = calm ? 0 : 0.1 * Math.sin(slip * 14); o.lookX = -f.side * 0.6; o.mouth = s > 0.5 ? 'flat' : 'oh' }
    if (u >= 1 && s < 0.6) { const b = glass.at(sx, glass.H * 0.36), w = R * (1.5 + 0.5 * Math.min(1, (t - GLASS_FLY) * 9)); bits.push({ art: FX('joke-white'), x: b.x, y: b.y, z: b.z, w, rot: f.side * 0.4, alpha: Math.min(1, (0.6 - s) * 4) }) }
    return bits
  }
  const u = Math.min(1, t / FLY_S), top = -SLAB + q.h * 0.75, sx = f.x + (q.x - f.x) * u, sz = f.z + (q.z - f.z) * u, far = q.reply === 'puff' || q.reply === 'boing' ? 0.45 : 0.35
  if (u < 1) { o.x = sx; o.z = sz; o.y = (top + 0.1) * u + 1.7 * 4 * u * (1 - u) * 0.8; o.roll = calm ? 0 : -f.vx * u * 8; o.pitch = calm ? 0 : f.vz * u * 8; return bits }
  const s = t - FLY_S, k = s / REPLY_S, fade = Math.max(0, 1 - k), x = q.x, z = q.z + far * 0.4
  o.x = q.x; o.z = q.z; o.y = top
  const hit = Math.max(0, 1 - s / 0.28)
  if (hit > 0) put('pop-puff', x, top + 0.2, z + 0.3, 0.5 + s * 3, hit)
  if (q.reply === 'boing') { const b = Math.min(1, s / 0.75); o.x += f.vx * 3.4 * b; o.z += f.vz * 2 * b; o.y = top + 2.4 * 4 * b * (1 - b) - (top + SLAB) * b; o.roll = -f.vx * b * 9; o.tall = 1 + 0.2 * Math.sin(b * 12); o.r = b < 0.85 ? f.r : f.r * Math.max(0, 1 - (b - 0.85) / 0.15); o.mouth = 'happy' }
  else if (q.reply === 'plop') { const b = Math.min(1, s / 0.35); o.y = top - b * 0.8; o.r = f.r * Math.max(0, 1 - b * b); for (let i = 0; i < 4; i++) { const a = -1.2 + i * 0.8, d = s * 2.2; put('joke-bubble', x + Math.sin(a) * d * 0.6, top + 0.3 + d * 1.1 - d * d * 0.9, z + 0.2, 0.15 + 0.05 * (i % 2), fade) } }
  else if (q.reply === 'puff') { o.y = top - 0.1; o.pitch = Math.min(1.4, s * 9); o.r = k < 0.75 ? f.r : f.r * Math.max(0, 1 - (k - 0.75) * 4); for (let i = 0; i < 5; i++) { const a = i * 1.26, d = 0.4 + s * 1.5; put('dust', x + Math.cos(a) * d, top + 0.25 + s * 0.8 * (1 + (i % 3) * 0.4), z + Math.sin(a) * d * 0.6 + 0.2, 0.55 + s * 0.7, fade, a) } }
  else { // struck: it sticks flat for a moment, then slides off behind
    o.tall = 1 - 0.45 * Math.exp(-s * 5); o.roll = calm ? 0 : 0.3 * Math.sin(s * 30) * fade; o.r = k < 0.6 ? f.r : f.r * Math.max(0, 1 - (k - 0.6) / 0.3); o.y = top - Math.max(0, k - 0.45) * 1.6
    const n = q.reply === 'ding' ? 'joke-note' : q.reply === 'clang' ? 'spark' : 'dust'
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3, d = 0.5 + s * 1.9; put(n, x + Math.cos(a) * d, top + 0.5 + Math.sin(a) * d * 0.5 + s * 0.6, z + 0.35, q.reply === 'crumble' ? 0.45 + s * 0.5 : 0.2, fade, q.reply === 'ding' ? 0.3 * Math.sin(s * 9 + i) : a) }
  }
  return bits
}
