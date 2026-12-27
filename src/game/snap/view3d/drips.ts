// Sweat and tears as water behaves (owner 27 Dec 2026: "the sweat animation is having the droplet rotated incorrectly,
// make it realistic"): a bead swells where it comes out, lets go, runs down the shell along its curve, faster and
// faster and with its tip behind it, and drips off below. What is flung off flies in an arc, round end first.
import { onShell, type EggPose } from './eggs'
import type { EggModel } from './eggModel'

/** One drop on an egg: how far round from its face (rad), the heights it comes from and drips off at (egg radii), how large, and where in its life it is (0..1). */
export interface Drip { round: number; from: number; to: number; size: number; u: number }
export interface Drop { x: number; y: number; z: number; r: number; /** Which way its tip points (world). */ tip: [number, number, number]; /** 0 a round bead … 1 a drop drawn out. */ long: number; alpha: number }

const SWELL = 0.3, LEAVES = 0.8, STEP = 0.1
const ease = (u: number): number => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k) }
/** On the shell at any height: between the two nearest rings it is measured at. */
const on = (m: EggModel, o: EggPose, az: number, y: number, out: number): [number, number, number] => {
  const i = Math.floor(y / STEP), k = y / STEP - i, a = onShell(m, o, az, out, Math.round(i * STEP * 10) / 10), b = onShell(m, o, az, out, Math.round((i + 1) * STEP * 10) / 10)
  return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k]
}
export const dripAt = (m: EggModel, o: EggPose, d: Drip): Drop => {
  const u = Math.max(0, Math.min(1, d.u)), grown = ease(u / SWELL), ran = Math.max(0, Math.min(1, (u - SWELL) / (LEAVES - SWELL))), off = Math.max(0, (u - LEAVES) / (1 - LEAVES))
  const y = d.from - (d.from - d.to) * ran ** 1.9, az = o.yaw + d.round, s = d.size * (0.35 + 0.65 * grown), [x, h, z] = on(m, o, az, y, s * 0.3), [ux, uh, uz] = on(m, o, az, y + STEP, s * 0.3)
  // up along the shell: that is where it came from; once it is off, straight up
  const n = Math.hypot(ux - x, uh - h, uz - z) || 1, k = 1 - ease(off * 2.5), t: [number, number, number] = [((ux - x) / n) * k, ((uh - h) / n) * k + (1 - k), ((uz - z) / n) * k]
  return { x, y: h - o.r * (0.55 * off + 0.75 * off * off), z, r: s * o.r * (1 - 0.35 * off), tip: t, long: 0.15 * grown + 0.85 * Math.min(1, ran * 2.2), alpha: Math.min(1, u * 9) * (1 - off ** 3) }
}
/** Flung off at the temple: `round` says to which side, `u` 0..1 of its flight. */
export const flungAt = (m: EggModel, o: EggPose, round: number, from: number, size: number, u: number): Drop => {
  const az = o.yaw + round, a = onShell(m, o, az, 0.04, Math.round(from * 10) / 10), r = o.r, out = 0.95 * r, up = 1.05 * r, g = 2.5 * r, sx = Math.sin(az), sz = Math.cos(az)
  const vy = up - 2 * g * u * 0.6, v = Math.hypot(out, vy) || 1
  return { x: a.x + sx * out * u, y: a.y + up * u - g * 0.6 * u * u, z: a.z + sz * out * u, r: size * r * (1 - 0.3 * u), tip: [(-sx * out) / v, -vy / v, (-sz * out) / v], long: 0.75, alpha: Math.min(1, u * 8) * Math.min(1, (1 - u) * 4) }
}
