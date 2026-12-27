// What is inside an Egg Surprise (owner 27 Dec 2026): when one leaves the board it breaks open where it lands, and
// Tock, a wind-up toy, pops out of the half shell, hops twice and is gone. A picture only: the match knows nothing of it.
import type { Puck } from '../types'

/** The skins that hatch, and the models of what they leave: the open half shell and the toy. */
export const HATCHES: Readonly<Record<string, { shell: string; toy: string }>> = Object.freeze({ 'egg-surprise': { shell: 'egg-surprise-open', toy: 'egg-tock' } })
/** How far into its fall a piece breaks open (share of the fall): past the edge it has landed on the table by then. */
export const HATCH_AT = 0.5
/** How long the toy stays (s): the pop out of the shell, two hops, and out. */
export const HATCH_S = 1.7
const POP = 0.45, HOP = 0.42, OUT = 0.25

export interface Hatchling { id: number; skin: string; x: number; y: number; z: number; r: number; at: number }
export interface HatchPose { /** The toy's height over its ground, size (1 = whole), stretch, turn, and arms-up joy. */ up: number; size: number; tall: number; yaw: number; /** The half shell's size. */ shell: number }

/** Where the toy is `t` seconds after the egg broke; null: it is gone. `calm` (reduced motion): it stands there. */
export const hatchPose = (t: number, calm = false): HatchPose | null => {
  if (t < 0 || t >= HATCH_S) return null
  const out = Math.min(1, (HATCH_S - t) / OUT), shell = Math.min(1, t / 0.08) * out
  if (calm) return { up: 0.35, size: out, tall: 1, yaw: 0, shell }
  if (t < POP) { const u = t / POP; return { up: 0.35 * u + 1.5 * 4 * u * (1 - u) * 0.8, size: Math.min(1, 0.45 + u * 1.6), tall: 1 + 0.22 * Math.cos(u * Math.PI), yaw: u * Math.PI * 2, shell } }
  const u = ((t - POP) / HOP) % 1; return { up: 0.35 + 0.55 * 4 * u * (1 - u), size: out, tall: 1 + 0.12 * Math.sin(u * Math.PI * 2 + 1.2), yaw: Math.sin((t - POP) * 9) * 0.3, shell }
}

/** The toys on show. */
export class Hatchery {
  private out = new Map<number, Hatchling>()
  /** A piece is falling: does it break open now? True from then on (its whole egg is no longer drawn). */
  fell(p: Puck, now: number, x: number, y: number, z: number): boolean {
    const known = this.out.get(p.id)
    if (known && now - known.at < HATCH_S) return true
    if (!HATCHES[p.skin] || !p.falling || p.fallT < HATCH_AT) return false
    this.out.set(p.id, { id: p.id, skin: p.skin, x, y, z, r: p.radius, at: now }); return true
  }
  /** Those still to be seen; the others are forgotten. */
  each(now: number, draw: (h: Hatchling, t: number) => void): void {
    for (const h of this.out.values()) { const t = now - h.at; if (t < 0 || t >= HATCH_S) this.out.delete(h.id); else draw(h, t) }
  }
  clear(): void { this.out.clear() }
}
