// The goal at the end of the football pitch (stage 8; roadmap "Places and formations", owner 28 Dec 2026): an egg of the
// rival's that drops through the mouth in the board's top edge counts double. The second one is another egg of its own:
// when the shot has come to rest it is shown the red card, hops off to the side and is gone. So nothing else has to know
// the rule: the counters, the win and the stars count eggs that left, as ever.
// Only the rival's eggs count, whoever sent them there (an own goal is an own goal). The one nearest to the goal goes;
// if none is left, the goal was the end of the match anyway.
import { registerMechanic } from '../sim/mechanics'
import { emitEvent, livingOnBoard, TAKE_S } from '../sim/world'
import type { World } from '../sim/world'
import type { Puck } from '../types'
import { lift } from './pigeon'

export interface GoalParams { /** The mouth in the top edge, from post to post (board units). */ from: number; to: number }
export interface GoalState {
  /** Eggs that went in and were counted; how many of those still have to cost another one. */
  inside: number[]; due: number
  /** When the last one went in, and when the last red card was shown (sim s). */
  scoredAt: number; offAt: number
}
const mouth = (p: Record<string, unknown>): GoalParams => p as unknown as GoalParams

/** Who is sent off next: the rival's egg nearest to the middle of the goal. */
export const nextOff = (w: World, params: Record<string, unknown>): Puck | null => {
  const { from, to } = mouth(params), x = (from + to) / 2
  return livingOnBoard(w, 'npc').sort((a, b) => Math.hypot(a.x - x, a.y) - Math.hypot(b.x - x, b.y) || a.id - b.id)[0] ?? null
}

export const goalMechanic = registerMechanic<GoalState>({
  id: 'goal',
  setup: () => ({ inside: [], due: 0, scoredAt: -9, offAt: -9 }),
  clone: (s) => ({ ...s, inside: [...s.inside] }),
  onStep({ world: w, state: s, params }) {
    const { from, to } = mouth(params)
    for (const p of w.pucks) {
      if (p.owner !== 'npc' || !p.falling || p.taken || p.holed || p.blasted || p.y > 0.6 || p.x < from || p.x > to || s.inside.includes(p.id)) continue
      s.inside.push(p.id); s.due += 1; s.scoredAt = w.time
      emitEvent(w, { kind: 'goal', what: 'in', puck: p })
    }
  },
  turnMotion({ world: w, state: s, params }) {
    let any = false
    for (; s.due > 0; s.due--) {
      const q = nextOff(w, params); if (!q) { s.due = 0; break }
      q.falling = true; q.taken = true; q.sentOff = q.x < w.units / 2 ? -1 : 1; q.fallT = 0; q.vx = q.vy = 0; q.fallDirX = q.fallDirY = 0; q.spinVel = 0
      s.offAt = w.time; emitEvent(w, { kind: 'goal', what: 'off', puck: q }); any = true
    }
    return any
  },
  busy: ({ state, world }) => world.time - state.offAt < TAKE_S,
  // the flat board: the net on the frame behind the mouth
  draw(g, { params }, view) {
    const { from, to } = mouth(params), c = view.cell, x = view.x + from * c, y = view.y - 0.62 * c, w = (to - from) * c, h = 0.5 * c
    g.save(); g.fillStyle = 'rgba(20,40,24,0.55)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = Math.max(1, c * 0.025); g.beginPath()
    for (let i = 1; i < 12; i++) { g.moveTo(x + (w * i) / 12, y); g.lineTo(x + (w * i) / 12, y + h) } for (let i = 1; i < 3; i++) { g.moveTo(x, y + (h * i) / 3); g.lineTo(x + w, y + (h * i) / 3) } g.stroke()
    for (const [col, k] of [['#2b1a10', 0.2], ['#ffffff', 0.12]] as const) { g.strokeStyle = col; g.lineWidth = c * k; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, view.y); g.lineTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, view.y); g.stroke() }
    g.restore()
  },
  drawOver(g, { world }, view) {
    const c = view.cell
    for (const p of world.pucks) if (p.sentOff && p.falling && p.fallT < CARD_K) {
      const w = 0.3 * c, h = 0.42 * c, x = view.x + p.x * c - w / 2, y = view.y + (p.y - p.radius) * c - h * 1.15; g.save(); g.fillStyle = '#e02b20'; g.strokeStyle = '#2b1a10'; g.lineWidth = c * 0.05; g.beginPath(); g.roundRect(x, y, w, h, c * 0.05); g.fill(); g.stroke(); g.restore()
    }
  }
})

/** The red card stands over its head until here (share of the way off). */
export const CARD_K = 0.42
const JUMP = 0.3
/** How far a piece that leaves whole is off its place, `k` 0..1: carried by the pigeon, or sent off (a start on the spot,
 *  then one long hop over the side and down onto the table). Board units; `h` up; `size`: it is gone at the end. */
export const wayOff = (p: Puck, units: number): { x: number; h: number; size: number } => {
  const k = p.fallT; if (!p.sentOff) return { ...lift(k), size: 1 }
  if (k < JUMP) return { x: 0, h: 0.32 * Math.sin((k / JUMP) * Math.PI), size: 1 }
  const u = (k - JUMP) / (1 - JUMP), far = (p.sentOff < 0 ? p.x : units - p.x) + 1.5
  return { x: p.sentOff * far * u, h: 6.4 * u * (1 - u) - 0.4 * u * u, size: u < 0.86 ? 1 : Math.max(0, (1 - u) / 0.14) }
}
