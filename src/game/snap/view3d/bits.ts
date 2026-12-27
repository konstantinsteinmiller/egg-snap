// The small things that fly about (sweat, notes, stars, dust, crumbs, bubbles): acts.ts, dances.ts and flight.ts name
// them by the picture they once were, here each is a solid thing (toys.ts) or a clear one (gel.ts).
import type { Bit } from './acts'
import type { Gel } from './gel'
import type { Toys } from './toys'

export const FX = (n: string): string => `images/snap/el/fx/${n}.webp`
const NOTE = ['#ff5f8f', '#35b8c9', '#ffb52e'] as const, SHELL = ['#fff4de', '#ffe9c4', '#f6dfb6'] as const
/** Where the viewer is: things with a front turn it there. */
export interface Seen { yaw: number; pitch: number; now: number }
export const star = (t: Toys, x: number, y: number, z: number, size: number, color: string, v: Seen, spin = 0): void => t.add('star', x, y, z, size, color, -v.yaw, -v.pitch * 0.7, spin)
/** Puts one there (world); false: it is a picture still (a splat on the glass). */
export const putBit = (t: Toys, g: Gel, b: Bit, x: number, y: number, z: number, w: number, v: Seen): boolean => {
  const n = b.art.replace(/^.*\/|\.webp$/g, ''), s = w * Math.min(1, b.alpha * 1.6)
  switch (n) {
    case 'joke-bubble': g.bubble(x, y, z, w, b.alpha); return true
    case 'joke-sweat': t.add('drop', x, y, z, s * 1.05, '#7fd3ff', -v.yaw, 0, -b.rot * 0.9); return true
    case 'joke-note': t.add('note', x, y, z, s * 1.15, NOTE[Math.abs(Math.round(x * 3 + z * 5)) % 3]!, -v.yaw + 0.4 * Math.sin(v.now * 4 + x), -v.pitch * 0.4, b.rot); return true
    case 'spark': star(t, x, y, z, s * 0.95, '#ffd23f', v, b.rot + v.now * 3); return true
    case 'dust': t.add('puff', x, y, z, s * 0.62, '#e9d3ae', b.rot, b.rot * 0.3); return true
    case 'pop-puff': t.add('puff', x, y, z, s * 0.66, '#fffaf0', b.rot + x, 0.3); return true
    default: return false
  }
}
export const crumbColor = (i: number): string => SHELL[i % 3]!
/** Crumbs of shell thrown out of a break and left where they land. `ground`: the table's height. */
export const crumbs = (t: Toys, x: number, y: number, z: number, r: number, s: number, ground: number, n: number, seed: number, left = 1): void => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed, v = (1.5 + ((i * 7) % 5) * 0.42) * r * 1.6, up = (2.6 + ((i * 3) % 4) * 0.55) * Math.sqrt(r), size = r * (0.1 + ((i * 5) % 4) * 0.035) * left
    const land = (up + Math.sqrt(up * up + 4 * 4.9 * Math.max(0, y - ground))) / 9.8, u = Math.min(s, land), lies = s >= land
    t.add('crumb', x + Math.cos(a) * v * u, lies ? ground + size * 0.14 : y + up * u - 4.9 * u * u, z + Math.sin(a) * v * u, size, crumbColor(i), a, lies ? -Math.PI / 2 + 0.12 * Math.sin(i) : u * (9 + i), lies ? 0.1 : u * 7)
  }
}
/** The burning end of a fuse: a flame that flickers, sparks that jump out of it, a little smoke. */
export const fuse = (t: Toys, x: number, y: number, z: number, size: number, v: Seen, calm: boolean, hot = false): void => {
  const n = v.now, k = calm ? 1 : 1 + 0.16 * Math.sin(n * 31) + 0.1 * Math.sin(n * 53), S = size * (hot ? 1.6 : 1)
  t.add('flame', x, y, z, S * k, '#ff7a1a', -v.yaw, -v.pitch * 0.7, calm ? 0 : n * 5); t.add('flame', x + Math.sin(v.yaw) * S * 0.25, y + S * 0.1, z + Math.cos(v.yaw) * S * 0.25, S * 0.56 * k, '#ffe45a', -v.yaw, -v.pitch * 0.7, calm ? 0.4 : -n * 7)
  if (calm) return
  for (let i = 0; i < (hot ? 7 : 4); i++) { const c = (n * 2.1 + i * 0.37) % 1, a = i * 2.4 + Math.floor(n * 2.1 + i * 0.37) * 1.9, d = c * S * 2.3; t.add('flame', x + Math.cos(a) * d, y + S * (2.4 * c - 2.9 * c * c), z + Math.sin(a) * d, S * 0.24 * (1 - c * 0.8), i % 2 ? '#ffd23f' : '#ff9a2a', a, a, n * 9) }
  for (let i = 0; i < 2; i++) { const c = (n * 0.8 + i * 0.5) % 1; t.add('puff', x + 0.4 * S * Math.sin(c * 4 + i), y + S * (0.7 + c * 2.6), z, S * (0.22 + 0.4 * c) * Math.min(1, (1 - c) * 3), '#a39a94', i, c) }
}
