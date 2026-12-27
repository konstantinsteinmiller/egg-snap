// The big egg's acts and habits as poses (comedy.ts says which and when): offsets in its own radii over the pose it has
// anyway, and the painted bits that go with it. Pure functions of the time, so they cost nothing and can be tested.
import { ACT_S, type Act } from '../comedy'
import type { Habit } from '../rivals'
import type { Drip } from './drips'
import type { EggPose } from './eggs'

/** A painted bit beside it: which, where (egg radii from its foot, towards the viewer), half its width. */
export interface Bit { art: string; x: number; y: number; z: number; w: number; rot: number; alpha: number }
/** Drops on its shell (drips.ts), as they are at this moment: sweat down the temples, or tears from the eyes. */
export const sweatOf = (n: number, t: number, rate = 0.8): Drip[] => Array.from({ length: n }, (_, i) => ({ round: (i % 2 ? 1 : -1) * (0.98 - 0.16 * ((i >> 1) % 2)), from: 1.62 - 0.12 * ((i >> 1) % 2), to: 0.86 + 0.1 * (i % 3), size: 0.105 - 0.02 * (i % 3), u: (t * rate + i / n + 0.13 * i) % 1 }))
export const tearsOf = (n: number, t: number): Drip[] => Array.from({ length: n }, (_, i) => ({ round: (i % 2 ? 1 : -1) * 0.36, from: 1.4, to: 0.78, size: 0.1, u: (t * 0.85 + i / n) % 1 }))
const J = (n: string): string => `images/snap/el/fx/joke-${n}.webp`
const bit = (n: string, x: number, y: number, w: number, alpha = 1, rot = 0, z = 0.98): Bit => ({ art: J(n), x, y, z, w, rot, alpha })
const ease = (u: number): number => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k) }
/** 0 → 1 → 0 over the act, quick in and out. */
const swell = (u: number, a = 0.2, b = 0.25): number => ease(u / a) * ease((1 - u) / b)
/** The act laid over the pose. `o.x/y/z` move by egg radii. */
export const poseAct = (act: Act, now: number, o: EggPose, calm: boolean): Bit[] => {
  const t = now - act.at, dur = ACT_S[act.kind], u = Math.min(1, t / dur), r = o.r, v = act.variant, bits: Bit[] = [], s = v % 2 ? 1 : -1; if (t < 0) return bits
  const sweat = (n: number): void => { o.drips = sweatOf(n, t, 0.95) }
  const notes = (): void => { for (let i = 0; i < 2; i++) { const k = (t * 0.9 + i * 0.5) % 1; bits.push(bit('note', s * (0.5 + k * 0.5 + 0.1 * Math.sin(k * 9)), 1.1 + k * 0.9, 0.16, Math.min(1, 5 * k, 3 * (1 - k)) * swell(u), Math.sin(k * 8) * 0.3)) } }
  if (calm && act.kind !== 'nap') { o.mouth = act.kind === 'smug' ? 'happy' : act.kind === 'wake' || act.kind === 'point' ? 'smile' : 'oh'; return bits }
  switch (act.kind) {
    case 'nap': { // it snores; the bubble at its nose breathes with it
      const k = 0.5 + 0.5 * Math.sin(t * 1.9); o.blink = 1; o.mouth = k > 0.55 ? 'oh' : 'flat'; o.pitch = 0.13 + 0.05 * k; o.roll = [0.12, -0.12, 0.05, -0.16][v]! + 0.03 * Math.sin(t * 0.95); o.tall = 1 + 0.05 * k; o.lookX = o.lookY = 0; o.yaw = 0
      bits.push(bit('bubble', 0.2 + 0.1 * k, 0.98 + 0.05 * k, 0.13 + 0.2 * k, 0.95)); return bits
    }
    case 'wake': { // pop; it was awake all the time
      if (t < 0.12) { bits.push(bit('bubble', 0.3, 1.03, 0.36 + t * 1.5, 1 - t / 0.12)); o.blink = 0; o.mouth = 'oh'; o.y += r * 0.2; return bits }
      const k = (t - 0.12) / (dur - 0.12), jump = Math.max(0, 1 - k * 4); o.y += r * 1.2 * 4 * Math.min(1, k * 3) * Math.max(0, 1 - Math.min(1, k * 3)); o.tall = 1 + 0.25 * jump; o.brow = -0.3; o.blink = 0
      if (k < 0.25) o.mouth = 'oh'; else { o.lookX = s; o.lookY = 0.6; o.mouth = v < 2 ? 'smile' : 'flat'; o.yaw = s * 0.5 * swell(k); if (v < 2) notes(); else if (v === 2) o.pitch = -0.12; else o.roll = 0.1 * Math.sin(t * 9) }
      return bits
    }
    case 'gasp': { // it cannot believe it
      o.mouth = 'oh'; o.brow = -0.38; o.blink = 0; o.lookY = -0.4
      if (v === 0) { const f = Math.min(1, u / 0.72); o.y += r * 1.5 * Math.sin(f * Math.PI); o.yaw += ease(f) * Math.PI * 4; if (u > 0.72) o.tall = 1 - 0.3 * Math.exp(-(u - 0.72) * 16) } // lifted by its own propeller, dropped again
      else if (v === 1) { o.tall = 1 + 0.34 * swell(u, 0.12, 0.4); o.x += Math.sin(t * 55) * r * 0.03 }
      else if (v === 2) { const f = swell(u, 0.12, 0.2); o.yaw += f * 2.6 * s; if (u > 0.4 && u < 0.7) o.yaw -= s * 1.7 * swell((u - 0.4) / 0.3, 0.4, 0.4) } // turns away, peeks over its shoulder
      else { o.pitch = -1.15 * swell(u, 0.18, 0.2); o.tall = 1 } // faints, and is up again
      if (v !== 3) sweat(2); return bits
    }
    case 'slip': { // it wound up too much; did anybody see?
      const f = Math.min(1, u / 0.45), g = Math.max(0, (u - 0.45) / 0.55); o.mouth = g ? 'flat' : 'oh'; o.brow = g ? 0 : -0.35
      if (!g) { if (v === 0) o.roll = s * 1.1 * Math.sin(f * Math.PI); else if (v === 1) o.pitch = 1.05 * Math.sin(f * Math.PI); else if (v === 2) { o.yaw += f * Math.PI * 4; o.roll = 0.3 * Math.sin(f * 12) } else o.y -= r * 1.5 * Math.sin(f * Math.PI) }
      else { o.lookX = Math.sin(g * Math.PI * 3); o.yaw = 0.55 * Math.sin(g * Math.PI * 3); if (g > 0.35) notes() }
      return bits
    }
    case 'gulp': { // it has seen what you hold
      o.lookY = -0.7; o.brow = -0.35; o.mouth = u < 0.35 ? 'oh' : 'flat'; const g = swell((u - 0.35) / 0.4, 0.4, 0.4); o.tall = 1 - 0.14 * g + 0.1 * swell(u, 0.15, 0.6)
      if (v === 1) { o.lookX = Math.sin(u * 19) } else if (v === 2) { o.blink = u > 0.5 && u < 0.9 ? (u > 0.68 && u < 0.76 ? 0.4 : 1) : 0 } else if (v === 3) { o.z -= r * 0.45 * swell(u); o.pitch = -0.2 * swell(u) }
      sweat(3); return bits
    }
    case 'arrive': { // somebody new
      const f = Math.min(1, u / 0.5), land = u > 0.5 ? Math.exp(-(u - 0.5) * 9) : 0; o.mouth = u < 0.5 ? 'oh' : 'smile'; o.tall = 1 + (u < 0.5 ? 0.15 : 0) - 0.34 * land
      if (v === 0) o.y += r * 5 * (1 - f * f); else if (v === 1) { o.x += r * 5 * (1 - ease(f)) * -1; o.roll = -(1 - ease(f)) * Math.PI * 2; o.y += r * 0.4 * Math.abs(Math.sin(f * 9)) * (1 - f) } else if (v === 2) { o.y += r * 5 * (1 - f * f); o.yaw += (1 - f) * Math.PI * 5 } else { o.y -= r * 2.4 * (1 - ease(f)); if (u > 0.5) o.y += r * 0.5 * Math.sin(Math.min(1, (u - 0.5) * 4) * Math.PI) }
      if (u > 0.46 && u < 0.85) for (const q of [-1, 1]) bits.push({ art: 'images/snap/el/fx/dust.webp', x: q * (0.8 + (u - 0.46) * 2.4), y: 0.22, z: 0.6, w: 0.5 + (u - 0.46), rot: q, alpha: 1 - (u - 0.46) / 0.39 }); return bits
    }
    case 'thump': { // it has the table set: a jump on the spot, and everything shakes (setup.ts lets go on it)
      const f = Math.min(1, u / 0.5), land = u > 0.5 ? Math.exp(-(u - 0.5) * 9) : 0, wind = ease(f / 0.35) * (1 - ease((f - 0.35) / 0.15)), up = Math.max(0, (f - 0.35) / 0.65); o.brow = 0.35; o.mouth = u > 0.5 ? 'happy' : 'oh'; o.lookY = -0.5
      o.tall = 1 - 0.2 * wind + (up > 0 && u < 0.5 ? 0.12 : 0) - 0.34 * land; o.y += r * (v === 3 ? 0.75 : 1.0) * 4 * up * (1 - up)
      if (v === 1) o.yaw += ease(up) * Math.PI * 2; else if (v === 2) o.roll += s * 0.35 * Math.sin(up * Math.PI) * (u < 0.5 ? 1 : 0); else if (v === 3) o.pitch += 0.4 * Math.sin(up * Math.PI) * (u < 0.5 ? 1 : 0)
      if (u > 0.5 && u < 0.85) for (const q of [-1, 1]) bits.push({ art: 'images/snap/el/fx/dust.webp', x: q * (0.8 + (u - 0.5) * 2.4), y: 0.22, z: 0.6, w: 0.5 + (u - 0.5), rot: q, alpha: 1 - (u - 0.5) / 0.35 }); return bits
    }
    case 'smug': o.mouth = 'happy'; o.brow = 0.25; if (v === 0) { o.tall = 1 + 0.1 * Math.sin(t * 24) * swell(u); o.pitch = -0.22 * swell(u) } else if (v === 1) o.yaw += ease(u) * Math.PI * 2; else if (v === 2) { o.roll = 0.24 * Math.sin(t * 13) * swell(u); o.y += r * 0.2 * Math.abs(Math.sin(t * 13)) } else { o.lookX = s; o.lookY = 0.8; o.pitch = -0.15 * swell(u); notes() } return bits
    case 'dodge': o.mouth = 'oh'; o.brow = -0.3; if (v === 0) o.x += s * r * 0.35 * swell(u); else if (v === 1) o.tall = 1 - 0.3 * swell(u); else if (v === 2) { o.x -= s * r * 0.3 * swell(u); o.roll = s * 0.25 * swell(u) } else { o.y += r * 0.7 * Math.sin(u * Math.PI); o.tall = 1.12 } return bits
    case 'cower': o.mouth = 'oh'; o.brow = -0.38; o.tall = 1 - [0.3, 0.12, 0.22, 0.05][v]! * swell(u); if (v === 1) { o.y -= r * 1.1 * swell(u) } if (v === 2) o.blink = u < 0.7 ? 1 : 0; if (v === 3) o.yaw += Math.PI * swell(u); o.x += Math.sin(t * 60) * r * 0.025; sweat(3); return bits
    case 'point': { const b = (t * 1.5) % 1; o.mouth = 'happy'; o.brow = 0.35; o.pitch = 0.2 + 0.06 * Math.sin(b * 6.28); o.lookX = 0; o.lookY = -0.9; o.y += v % 2 ? r * 0.3 * 4 * b * (1 - b) : 0; o.roll = [0.12, -0.12, 0.18 * Math.sin(t * 5), 0][v]!; return bits }
    case 'shrug': o.mouth = 'smile'; o.lookX = s; o.lookY = 0.7; o.tall = 1 + 0.12 * swell(u); o.roll = s * 0.14 * swell(u); notes(); return bits
  }
}

/** The one habit of each rival, while nothing else is going on; `aiming`: it is its turn (granny knits while she aims, the baby cries until it may shoot). */
export const poseHabit = (h: Habit, now: number, o: EggPose, aiming: boolean, calm: boolean): Bit[] => {
  if (calm) return []; const r = o.r, S = Math.sin
  switch (h) {
    case 'knit': o.roll += S(now * (aiming ? 17 : 9)) * 0.035; o.lookY = -0.8; o.x += S(now * (aiming ? 17 : 9)) * r * 0.012; if (!aiming) o.tall += 0.01 * S(now * 9); break
    case 'flex': { const k = Math.max(0, S(now * (aiming ? 3.4 : 1.7))); o.tall += 0.13 * k; o.brow = 0.3 * k; o.pitch -= 0.1 * k; if (aiming && k > 0.93) o.roll += 0.3 * S(now * 20); break }
    case 'cry': if (!aiming) { o.mouth = 'sad'; o.brow = -0.35; o.x += S(now * 31) * r * 0.014; o.pitch += 0.08; o.drips = tearsOf(4, now) } break
    case 'peer': o.pitch += aiming ? 0.18 : 0.06; if (!aiming) o.yaw += S(now * 0.7) * 0.16; break
    case 'rock': o.pitch += 0.16 * Math.abs(S(now * 4.6)); o.roll += 0.06 * S(now * 2.3); break
    case 'sway': o.roll += 0.12 * S(now * 1.5); o.swayX -= 0.2 * S(now * 1.5); break
    case 'shiver': { const k = S(now * 0.9) > 0.2 ? 1 : 0.2; o.x += S(now * 52) * r * 0.018 * k; break }
    case 'waddle': o.roll += 0.13 * S(now * 5); o.y += r * 0.05 * Math.abs(S(now * 5)); break
    case 'roar': { const k = Math.max(0, S(now * 1.3) - 0.75) * 4; o.tall += 0.14 * k; if (k > 0.4) { o.mouth = 'oh'; o.brow = 0.4; o.x += S(now * 60) * r * 0.02 } break }
    case 'toss': { const k = (now * 0.45) % 1; if (k < 0.2) { const u = k / 0.2; o.y += r * 1.1 * u * (1 - u) * 4 * 0.5; o.yaw += u * Math.PI * 2 } break }
    case 'jolt': o.yaw += Math.round(S(now * 1.7) * 2) * 0.17; o.roll += Math.round(S(now * 2.9)) * 0.05; break
    case 'float': o.y += r * (0.22 + 0.1 * S(now * 1.8)); o.roll += 0.06 * S(now * 1.1); break
    case 'stiff': o.blink = 0; o.roll += Math.sign(S(now * 2.2)) * 0.07; break
    case 'proud': o.pitch -= 0.13; o.lookY = Math.min(o.lookY, -0.3); o.yaw += 0.08 * S(now * 0.8); break
    case 'boss': { const k = (now * 0.55) % 1; if (k < 0.16) o.y += r * 0.25 * 4 * (k / 0.16) * (1 - k / 0.16); o.brow = Math.max(o.brow, 0.2); break }
    case 'nap': break
  }
  return []
}

/** How a piece shows its fear while you pull (0..1): sweat, a crouch, a look at the neighbour, a step aside, eyes shut. Five kinds, dealt anew every pull. Returns whether it sweats. */
export const poseFear = (o: EggPose, k: number, kind: number, ax: number, az: number, now: number, calm: boolean): boolean => {
  if (k <= 0.12) return false
  o.mouth = k > 0.55 ? 'oh' : 'flat'; o.brow = -0.32 * k; if (calm) return false
  const n = kind % 5, r = o.r; o.x += Math.sin(now * 46 + kind) * 0.02 * k * r * 2
  if (n === 1) o.tall *= 1 - 0.24 * k; else if (n === 2) { o.yaw += (kind % 2 ? 1 : -1) * 0.75 * k; o.lookX = kind % 2 ? 0.9 : -0.9 } else if (n === 3) { o.x += ax * r * 0.13 * k; o.z += az * r * 0.13 * k; o.roll += ax * 0.22 * k; o.pitch += az * 0.22 * k } else if (n === 4) o.blink = k > 0.45 ? 1 : 0
  return n === 0 || (n === 1 && k > 0.7)
}
