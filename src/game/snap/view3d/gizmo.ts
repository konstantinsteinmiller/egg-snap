// The aim and the rings round a piece as solid things on the table (toys.ts), in the game's one language:
//   thin turning arcs            here: take this one, it comes to rest here
//   a ring of beads that fills   how hard you pull, in the strength's colour (strength.ts); how long till a block
//   teeth pointing in            danger: what lies inside is hit
//   four darts pointing in       the shot meets this one
// The rim is the real reach: every radius comes from the caller and is drawn as given.
import { COLOR } from './marks'
import { shade } from './kit'
import type { Toys } from './toys'

/** What is not lit yet: a pale tint of the same colour. */
const TAU = Math.PI * 2, pale = (c: string): string => shade(c, 1.62)
export const CELLS = 24
/** Three thin arcs that turn. */
export const arcs = (t: Toys, x: number, z: number, R: number, color: string, spin: number, y = 0.07): void => { for (let i = 0; i < 3; i++) t.add('arc', x, y, z, R, color, -(spin + (i * TAU) / 3)) }
/** The gauge round the piece: `k` of its cells are lit, from both sides of `from` (rad) at once. */
export const gauge = (t: Toys, x: number, z: number, R: number, k: number, color: string, from: number, pulse = 0, y = 0.08): void => {
  const lit = Math.round(k * CELLS), size = R / 0.66
  for (let i = 0; i < CELLS; i++) {
    const n = i >> 1, side = i % 2 ? -1 : 1, a = from + side * (n + 0.5) * (TAU / CELLS), on = i < lit, s = size * (on ? 1.12 + pulse : 0.78)
    t.add('cell', x + Math.cos(a) * R, y, z + Math.sin(a) * R, [s, s * (on ? 1.25 : 0.7), s], on ? color : pale(color), a)
  }
}
/** Its rim is the reach; `k` 0..1: how close it is. */
export const danger = (t: Toys, x: number, z: number, R: number, color: string, turn: number, k = 0, y = 0.07): void => {
  const n = Math.max(8, Math.min(26, Math.round((TAU * R) / 0.34))), s = Math.min(0.17, 0.1 + R * 0.05) * (1 + 0.25 * k)
  t.add('hoop', x, y, z, R, color); for (let i = 0; i < n; i++) { const a = turn + (i * TAU) / n; t.add('tick', x + Math.cos(a) * (R - s * 0.72), y, z + Math.sin(a) * (R - s * 0.72), s, color, a + Math.PI) }
}
/** Round what the shot will meet. */
export const target = (t: Toys, x: number, z: number, R: number, color: string, now: number, calm: boolean): void => {
  const beat = calm ? 0 : 0.06 * Math.sin(now * 6); t.add('hoop', x, 0.07, z, R, color); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * TAU) / 4, d = R + 0.16 + beat; t.add('tick', x + Math.cos(a) * d, 0.09, z + Math.sin(a) * d, 0.2, color, a + Math.PI) }
}
/** A cone that hangs over it and points down. */
export const pointer = (t: Toys, x: number, y: number, z: number, color: string, now: number, calm: boolean, size = 0.24): void => { t.add('cone', x, y + (calm ? 0 : 0.05 * Math.sin(now * 6)), z, size, color, calm ? 0.6 : now * 1.6) }
/** The way the shot goes and how hard: five darts that fill one after the other, and a head. `dx, dz`: along; `from`: where it starts. */
export const ARROW = 1.5
export const arrow = (t: Toys, x: number, z: number, dx: number, dz: number, from: number, k: number, color: string, beat: number, scale = 1): void => {
  const yaw = Math.atan2(dz, dx), at = (d: number): [number, number] => [x + dx * (from + d), z + dz * (from + d)], full = k * 5
  for (let i = 0; i < 5; i++) { const on = Math.max(0, Math.min(1, full - i)), w = (0.25 + 0.02 * i) * (on > 0 ? 0.86 + 0.24 * on : 0.72) * beat * scale, [px, pz] = at(0.12 + i * 0.212); t.add('chip', px, 0.15, pz, [0.158 * scale, w * 0.62, w * 1.25], on > 0.02 ? color : pale(color), yaw) }
  const [hx, hz] = at(1.2), h = (0.31 + 0.05 * k) * beat * scale; t.add('head', hx, 0.17, hz, [h, h * 0.8, h], color, yaw)
}
/** The path: beads that run along it, smaller and smaller. */
export const beads = (t: Toys, x: number, z: number, dx: number, dz: number, from: number, to: number, now: number, calm: boolean): void => {
  const gap = 0.29, run = calm ? 0 : ((now * 0.7) % 1) * gap; for (let d = from + run, i = 0; d < to && i < 40; d += gap, i++) t.add('bead', x + dx * d, 0.085, z + dz * d, (0.062 - 0.022 * Math.min(1, i / 14)) * Math.min(1, (d - from) / 0.12 + 0.15, (to - d) / 0.12 + 0.2), COLOR.cream)
}
