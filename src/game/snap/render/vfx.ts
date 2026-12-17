// Board-canvas particles: impact sparks and rings, fall dust. Presentation
// only: spawned from the sim's events, stepped on the fixed step (so they
// freeze with a pause), drawn in the "vfx" layer. Board units.
import { PUCK_RADIUS } from '../physics'

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }
interface Ring { x: number; y: number; r: number; max: number; life: number; color: string }
interface Dust { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number }

export interface Vfx {
  sparks: Spark[]
  rings: Ring[]
  dust: Dust[]
}

export const createVfx = (): Vfx => ({ sparks: [], rings: [], dust: [] })

export const resetVfx = (v: Vfx): void => { v.sparks = []; v.rings = []; v.dust = [] }

export const spawnImpactVfx = (v: Vfx, x: number, y: number, strength: number, color: string): void => {
  const n = Math.min(14, 4 + Math.round(strength * 1.4))
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const sp = (0.6 + Math.random() * 1.8) * Math.min(1.6, 0.4 + strength * 0.08)
    v.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.32 + Math.random() * 0.18, max: 0.5, size: 0.04 + Math.random() * 0.05, color })
  }
  v.rings.push({ x, y, r: PUCK_RADIUS * 0.6, max: PUCK_RADIUS * (2.4 + strength * 0.12), life: 0.4, color })
}

export const spawnFallDust = (v: Vfx, x: number, y: number): void => {
  for (let i = 0; i < 8; i++) {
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
}
