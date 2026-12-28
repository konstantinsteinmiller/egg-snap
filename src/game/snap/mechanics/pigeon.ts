// The pigeon on the park bench (stage 5; roadmap "Places and formations", owner 28 Dec 2026): a rule of the PLACE, and
// one that teases the rival, never the player. It sits on the armrest; after every `every` - 1 of the player's shots it
// walks over to one of the rival's small eggs and stands beside it: that one is announced a whole turn ahead (a mark
// round the egg, pips over the bird). When the player's next shot has come to rest it picks the egg up and flies off.
// Never the boss, never the last one: the match is the player's to win. If the egg is gone by then, the bird leaves with
// nothing and starts to count anew.
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { emitEvent, livingOnBoard, TAKE_S } from '../sim/world'
import type { World } from '../sim/world'
import type { Puck } from '../types'

export interface PigeonParams { /** Shots of the player's from one egg to the next (default 3). */ every?: number }
export interface PigeonState {
  /** Shots of the player's since it last flew off. */
  turns: number
  /** The egg it has its eye on, and since when (sim s); -1: none. */
  target: number; at: number
  /** The egg it carries off, and since when; -1: none. When it left, with or without one. */
  took: number; tookAt: number; leftAt: number
}
/** The walk over to the egg, and how long it stays away afterwards (s). The match waits for the flight with one (`TAKE_S`). */
export const WALK_S = 1.1, AWAY_S = 2.2
/** Where it sits: the left armrest, beside the rival's half (board units), and how high that is. */
export const PERCH = { x: -0.62, y: 1.9, h: 0.52 } as const

const every = (p: Record<string, unknown>): number => Math.max(2, (p as PigeonParams).every ?? 3)
/** Player shots until it takes one (1: with the next). */
export const turnsToTake = (s: PigeonState, params: Record<string, unknown>): number => every(params) - s.turns
/** The rival's egg it would pick: a small one that stands, the one nearest to the perch; null when that would be the last. */
export const pickFor = (w: World): Puck | null => {
  const on = livingOnBoard(w, 'npc'); if (on.length < 2) return null
  return on.filter((p) => p.radius < 0.5).sort((a, b) => a.x - b.x || a.y - b.y || a.id - b.id)[0] ?? null
}
export const targetOf = (w: World, s: PigeonState): Puck | null => (s.target < 0 ? null : w.pucks.find((p) => p.id === s.target && p.alive && !p.falling) ?? null)

export const pigeonMechanic = registerMechanic<PigeonState>({
  id: 'pigeon',
  setup: () => ({ turns: 0, target: -1, at: -9, took: -1, tookAt: -9, leftAt: -9 }),
  clone: (s) => ({ ...s }),
  turnMotion(ctx: MechanicContext<PigeonState>, shooter) {
    if (shooter !== 'player') return false
    const s = ctx.state, w = ctx.world, n = every(ctx.params); s.turns += 1
    if (s.turns >= n) {
      const q = targetOf(w, s), last = livingOnBoard(w, 'npc').length < 2
      s.turns = 0; s.target = -1; s.leftAt = w.time
      if (!q || last) { emitEvent(w, { kind: 'pigeon', what: 'leave', puck: null }); return false }
      q.falling = true; q.taken = true; q.fallT = 0; q.vx = q.vy = 0; q.fallDirX = q.fallDirY = 0; q.spinVel = 0
      s.took = q.id; s.tookAt = w.time; emitEvent(w, { kind: 'pigeon', what: 'take', puck: q }); return true
    }
    if (s.turns === n - 1) { const q = pickFor(w); if (q) { s.target = q.id; s.at = w.time; emitEvent(w, { kind: 'pigeon', what: 'land', puck: q }) } else s.turns -= 1 }
    return false
  },
  busy: ({ state, world }) => world.time - state.tookAt < TAKE_S,
  draw(g, ctx, view) {
    const b = birdAt(ctx.world, ctx.state), X = view.x + b.x * view.cell, Y = view.y + (b.y - b.h * 0.6) * view.cell, c = view.cell, q = targetOf(ctx.world, ctx.state)
    if (q) { // teeth pointing in: this one goes
      const x = view.x + q.x * c, y = view.y + q.y * c, R = q.radius * 1.5 * c; g.strokeStyle = '#2b1a10'; g.lineWidth = c * 0.13; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.strokeStyle = g.fillStyle = '#ffc93c'; g.lineWidth = c * 0.07; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke()
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a - 0.12) * R, y + Math.sin(a - 0.12) * R); g.lineTo(x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8); g.lineTo(x + Math.cos(a + 0.12) * R, y + Math.sin(a + 0.12) * R); g.fill() }
    }
    if (b.gone) return
    const blob = (x: number, y: number, rx: number, ry: number, col: string): void => { g.fillStyle = col; g.strokeStyle = '#2b1a10'; g.lineWidth = Math.max(1, c * 0.035); g.beginPath(); g.ellipse(X + x * c * b.face, Y + y * c, rx * c, ry * c, 0, 0, 7); g.fill(); g.stroke() }
    blob(0, 0, 0.3, 0.2, '#8d9bab'); blob(-0.06, -0.02 - 0.1 * b.flap, 0.2, 0.11, '#6b788a'); blob(0.24, -0.2, 0.13, 0.13, '#5b7f8a'); g.fillStyle = '#f0a53a'; g.fillRect(X + (b.face > 0 ? 0.34 : -0.46) * c, Y - 0.2 * c, 0.12 * c, 0.05 * c)
  }
})

/** Where the bird is (board units, `h` over the board), which way it looks (+1: right), its wing beat (-1..1, 0: folded), its step. */
export interface Bird { x: number; y: number; h: number; face: 1 | -1; flap: number; step: number; gone: boolean }
const cl = (k: number): number => Math.max(0, Math.min(1, k)), io = (k: number): number => k * k * (3 - 2 * k)
/** How far the egg it carries is off its place, `k` 0..1 through the flight (board units; `h` up). */
export const lift = (k: number): { x: number; h: number } => ({ x: -9.5 * k * k * k, h: 0.12 + 3.4 * io(cl(k * 1.15)) })
export const birdAt = (w: World, s: PigeonState): Bird => {
  const t = w.time, beat = Math.sin(t * 34), q = targetOf(w, s), sit: Bird = { x: PERCH.x, y: PERCH.y, h: PERCH.h, face: 1, flap: 0, step: 0, gone: false }
  const taken = s.took >= 0 && t - s.tookAt < TAKE_S ? w.pucks.find((p) => p.id === s.took) : undefined
  if (taken) { const l = lift((t - s.tookAt) / TAKE_S); return { x: taken.x + l.x, y: taken.y, h: l.h + taken.radius * 2.55, face: -1, flap: beat, step: 0, gone: false } }
  if (q) {
    const k = cl((t - s.at) / WALK_S), e = io(k), x = q.x - q.radius - 0.42, y = q.y + 0.16, hop = Math.sin(k * Math.PI)
    // whatever slides at it: it flutters up out of the way
    const near = w.pucks.reduce((m, p) => (p.alive && Math.hypot(p.vx, p.vy) > 0.5 ? Math.min(m, Math.hypot(p.x - x, p.y - y)) : m), 9), up = cl((1.6 - near) / 0.6)
    return { x: PERCH.x + (x - PERCH.x) * e, y: PERCH.y + (y - PERCH.y) * e, h: PERCH.h * (1 - e) + hop * 0.5 + up * 0.8, face: 1, flap: k < 1 || up > 0 ? beat : 0, step: 0, gone: false }
  }
  const away = t - Math.max(s.leftAt, s.tookAt)
  if (away < AWAY_S && s.leftAt > -9) { const k = cl((away - AWAY_S * 0.55) / (AWAY_S * 0.45)); return { ...sit, x: PERCH.x - 7 * (1 - io(k)), h: PERCH.h + 1.6 * (1 - k), flap: beat, gone: k <= 0 } }
  return sit
}
