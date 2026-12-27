// What a moving magnet does to the pieces round it: their velocity is matched to its own, plus a little pull toward it,
// and it pays for the momentum it gives. World 5's magnet units drag either side (mechanics/magnets.ts); a piece flicked
// with the player's Magnet Puck drags the other side only, and only ever along: it never holds one back that is faster.
import type { Puck } from '../types'

/** A moving magnet's reach (from its centre); how fast a neighbour's velocity is matched to the magnet's (1/s) and
 *  pulled toward it (units/s²), both at contact and fading to nothing at the reach. */
export const DRAG_FIELD = 1.7
export const DRAG_MATCH = 7
export const DRAG_PULL = 6

/** One step of magnet `m` on `q`. `sign` -1 (Dr. Ohm's flip): it shoves away instead. */
export const dragPiece = (m: Puck, q: Puck, dt: number, sign: 1 | -1 = 1, alongOnly = false): void => {
  const dx = m.x - q.x, dy = m.y - q.y, d = Math.hypot(dx, dy)
  if (d >= DRAG_FIELD || d < 1e-9) return
  if (alongOnly) { // nor does it tug at one it is about to hit: that would only soften the hit
    const v2 = m.vx * m.vx + m.vy * m.vy
    if (q.vx * m.vx + q.vy * m.vy >= v2 || -(dx * m.vx + dy * m.vy) > 0.6 * d * Math.sqrt(v2)) return
  }
  const k = Math.min(1, (DRAG_FIELD - d) / (DRAG_FIELD - m.radius - q.radius)) * dt, ux = dx / d, uy = dy / d
  const ax = (sign > 0 ? (m.vx - q.vx) * DRAG_MATCH + ux * DRAG_PULL : -ux * (DRAG_MATCH * 2 + DRAG_PULL)) * k
  const ay = (sign > 0 ? (m.vy - q.vy) * DRAG_MATCH + uy * DRAG_PULL : -uy * (DRAG_MATCH * 2 + DRAG_PULL)) * k
  q.vx += ax; q.vy += ay
  m.vx -= ax * (q.mass / m.mass); m.vy -= ay * (q.mass / m.mass)
  q.trail = Math.max(q.trail, 0.4)
}
