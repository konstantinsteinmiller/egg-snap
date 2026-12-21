// Board-canvas particles: impact sparks and rings, fall dust. Presentation
// only: spawned from the sim's events, stepped on the fixed step (so they
// freeze with a pause), drawn in the "vfx" layer. Board units.
import { PUCK_RADIUS } from '../physics'

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; ember?: true }
/** What a hit ring stands for: each kind has its own painting (EL-04, FX-06/07);
 *  a ring without a kind (a refused shot) stays drawn. */
export type HitKind = 'puck' | 'frost' | 'wall' | 'bump' | 'glue' | 'pull' | 'push' | 'portal' | 'pop'
interface Ring { x: number; y: number; r: number; max: number; life: number; color: string; kind?: HitKind }
/** `bomb`: part of a bomb's drawn blast, left out when the painted one draws (FX-05). */
interface Dust { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; bomb?: true }
/** A bright disc that fades (blast core) and a thick expanding shock ring. */
interface Flash { x: number; y: number; r: number; life: number; max: number; bomb?: true }
interface Shock { x: number; y: number; r: number; max: number; life: number; total: number; bomb?: true }
/** A bomb's painted explosion (ui-todo FX-05): flash, fireball, the fireball
 *  turning to smoke, smoke puffs and a shock ring, on one timeline `t`. */
export interface Blast { x: number; y: number; r: number; t: number; spin: number; puffs: number[] }
/** How long the painted blast runs, seconds. */
export const BLAST_S = 1.1
/** The scorch a blast leaves on the board for the rest of the match (EL-04). */
export interface Scorch { x: number; y: number; r: number; age: number; turn: number }
/** At most this many scorches stay (the oldest goes first). */
export const MAX_SCORCHES = 8

export interface Vfx {
  sparks: Spark[]
  rings: Ring[]
  dust: Dust[]
  flashes: Flash[]
  shocks: Shock[]
  blasts: Blast[]
  scorches: Scorch[]
  /** Reduced graphics tier (Options or the weak-device watchdog, #base-38):
   *  about a third of the sparks, no smoke. */
  lite: boolean
}

export const createVfx = (): Vfx => ({ sparks: [], rings: [], dust: [], flashes: [], shocks: [], blasts: [], scorches: [], lite: false })
const count = (v: Vfx, n: number): number => (v.lite ? Math.max(1, Math.round(n * 0.35)) : n)

export const resetVfx = (v: Vfx): void => { v.sparks = []; v.rings = []; v.dust = []; v.flashes = []; v.shocks = []; v.blasts = []; v.scorches = [] }

/** A bomb going off (#base-21): flash, a shock ring out to the blast radius
 *  and a little past it, fire sparks and smoke. */
export const spawnBlastVfx = (v: Vfx, x: number, y: number, r: number): void => {
  v.flashes.push({ x, y, r: r * 0.85, life: 0.22, max: 0.22, bomb: true })
  v.shocks.push({ x, y, r: r * 0.2, max: r * 1.15, life: 0.45, total: 0.45, bomb: true })
  // The painted blast (drawn instead of the flash, the ring and the smoke once its art has loaded).
  const puffs: number[] = []
  for (let i = 0, n = v.lite ? 1 : 4; i < n; i++) puffs.push((i / n) * Math.PI * 2 + Math.random() * 0.8)
  v.blasts.push({ x, y, r, t: 0, spin: Math.random() * Math.PI * 2, puffs })
  v.scorches.push({ x, y, r, age: 0, turn: Math.random() * Math.PI * 2 })
  if (v.scorches.length > MAX_SCORCHES) v.scorches.shift()
  const colors = ['#fff3b0', '#ffd23f', '#ff8a1f', '#f2306b']
  for (let i = 0, n = count(v, 26); i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const sp = (2 + Math.random() * 4.5) * r
    // every fourth spark is a painted ember (a dot while the art loads)
    const ember = i % 4 === 0
    v.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3 + Math.random() * 0.3, max: 0.6, size: 0.05 + Math.random() * 0.08, color: colors[i % colors.length]!, ...(ember ? { ember: true as const } : {}) })
  }
  for (let i = 0, n = v.lite ? 0 : 12; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    v.dust.push({ x: x + Math.cos(a) * r * 0.3, y: y + Math.sin(a) * r * 0.3, vx: Math.cos(a) * 1.1, vy: Math.sin(a) * 1.1, life: 0.8, max: 0.8, r: 0.14 + Math.random() * 0.14, bomb: true })
  }
}

/** The boss going off the table (#base-76): a gold flash, two shock rings
 *  and a fountain of gold and pink confetti sparks. */
export const spawnBossBurst = (v: Vfx, x: number, y: number): void => {
  v.flashes.push({ x, y, r: 1.6, life: 0.35, max: 0.35 })
  v.shocks.push({ x, y, r: 0.3, max: 2.6, life: 0.6, total: 0.6 })
  v.shocks.push({ x, y, r: 0.2, max: 1.6, life: 0.45, total: 0.45 })
  const colors = ['#fff3a6', '#ffc83d', '#ff8a1f', '#f2306b', '#ffffff']
  for (let i = 0, n = count(v, 44); i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const sp = 1.5 + Math.random() * 5.5
    v.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.5, max: 1, size: 0.05 + Math.random() * 0.09, color: colors[i % colors.length]! })
  }
}

export const spawnImpactVfx = (v: Vfx, x: number, y: number, strength: number, color: string, kind: HitKind = 'puck'): void => {
  const n = count(v, Math.min(14, 4 + Math.round(strength * 1.4)))
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const sp = (0.6 + Math.random() * 1.8) * Math.min(1.6, 0.4 + strength * 0.08)
    v.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.32 + Math.random() * 0.18, max: 0.5, size: 0.04 + Math.random() * 0.05, color })
  }
  v.rings.push({ x, y, r: PUCK_RADIUS * 0.6, max: PUCK_RADIUS * (2.4 + strength * 0.12), life: 0.4, color, kind })
}

/** A refused shot (#base-82 playtest: a muted player heard nothing): two red
 *  rings pulse out of the puck, so the refusal shows on the puck itself. */
export const spawnRefusedVfx = (v: Vfx, x: number, y: number): void => {
  v.rings.push({ x, y, r: PUCK_RADIUS * 0.9, max: PUCK_RADIUS * 2.2, life: 0.45, color: '#f2306b' })
  v.rings.push({ x, y, r: PUCK_RADIUS * 0.7, max: PUCK_RADIUS * 1.6, life: 0.32, color: '#ff8fb0' })
}

export const spawnFallDust = (v: Vfx, x: number, y: number): void => {
  for (let i = 0, n = count(v, 8); i < n; i++) {
    const a = Math.random() * Math.PI * 2
    v.dust.push({ x, y, vx: Math.cos(a) * 0.6, vy: Math.sin(a) * 0.6, life: 0.5, max: 0.5, r: 0.08 + Math.random() * 0.08 })
  }
}

export const stepVfx = (v: Vfx, dt: number): void => {
  for (const s of v.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.92; s.vy *= 0.92; s.life -= dt }
  v.sparks = v.sparks.filter((s) => s.life > 0)
  for (const r of v.rings) { r.r += (r.max - r.r) * Math.min(1, dt * 10); r.life -= dt }
  v.rings = v.rings.filter((r) => r.life > 0)
  for (const d of v.dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 0.9; d.vy *= 0.9; d.life -= dt }
  v.dust = v.dust.filter((d) => d.life > 0)
  for (const f of v.flashes) f.life -= dt
  v.flashes = v.flashes.filter((f) => f.life > 0)
  for (const s of v.shocks) { s.life -= dt; const k = 1 - s.life / s.total; s.r = s.max * (0.2 + 0.8 * (1 - (1 - k) * (1 - k))) }
  v.shocks = v.shocks.filter((s) => s.life > 0)
  for (const b of v.blasts) b.t += dt
  for (const sc of v.scorches) sc.age = Math.min(sc.age + dt, 9)
  v.blasts = v.blasts.filter((b) => b.t < BLAST_S)
}
