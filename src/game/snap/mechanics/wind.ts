// Fizz (#worlds-17, world 4 "Candy Factory"): soda lanes that bend a shot in
// flight. A lane is a strip of fizz with a flow: every MOVING puck whose
// centre is inside it is TURNED toward the flow at a fixed rate (radians per
// second), never sped up. So a full-power shot crossing a lane bends by a
// few degrees and misses what it was aimed at, and a slow one swings round to
// follow the lane and stops in it. A turn adds no energy, so friction still
// ends every shot (a push would have carried any slow puck along the lane and
// off the board). A resting puck is not moved, so a lane never moves pucks
// between turns.
//
// The aim guide stops where the path enters a lane (it bends there); the hint
// and the egg plan through the sim, so they see the curve.
import { drawNine, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { STOP_SPEED } from '../physics'

/** A lane: centre (x, y), full size (w, h), and its flow (fx, fy): the
 *  direction it turns pucks toward, its length the turn rate in radians/s. */
export type Lane = [number, number, number, number, number, number]

export interface WindParams {
  lanes: Lane[]
}

const lanes = (params: Record<string, unknown>): Lane[] => ((params as unknown as WindParams).lanes ?? [])

export const insideLane = ([cx, cy, w, h]: Lane, x: number, y: number): boolean =>
  Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2

/** Distance along (nx, ny) from (ox, oy) into the box, or null (from outside only). */
const rayBox = (ox: number, oy: number, nx: number, ny: number, [cx, cy, w, h]: Lane): number | null => {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2
  let t0 = 0, t1 = Infinity
  for (const [o, n, lo, hi] of [[ox, nx, x0, x1], [oy, ny, y0, y1]] as const) {
    if (Math.abs(n) < 1e-9) { if (o < lo || o > hi) return null; continue }
    let a = (lo - o) / n, b = (hi - o) / n
    if (a > b) [a, b] = [b, a]
    t0 = Math.max(t0, a)
    t1 = Math.min(t1, b)
    if (t0 > t1) return null
  }
  return t0 > 0 ? t0 : null
}

/** Turn (vx, vy) toward the flow (fx, fy) by at most |f|·dt radians, keeping its speed. */
export const turnToward = (p: { vx: number; vy: number }, fx: number, fy: number, dt: number): void => {
  const rate = Math.hypot(fx, fy)
  if (rate === 0) return
  const a = Math.atan2(p.vy, p.vx)
  let d = Math.atan2(fy, fx) - a
  d = Math.atan2(Math.sin(d), Math.cos(d))
  const step = Math.sign(d || 1) * Math.min(Math.abs(d), rate * dt)
  const c = Math.cos(step)
  const s = Math.sin(step)
  const vx = p.vx * c - p.vy * s
  p.vy = p.vx * s + p.vy * c
  p.vx = vx
}

export const windMechanic = registerMechanic({
  id: 'wind',
  onStep(ctx: MechanicContext, dt) {
    const list = lanes(ctx.params)
    for (const p of ctx.world.pucks) {
      if (!p.alive || p.falling || (p.vx === 0 && p.vy === 0)) continue
      if (Math.hypot(p.vx, p.vy) <= STOP_SPEED) continue
      for (const lane of list) {
        if (!insideLane(lane, p.x, p.y)) continue
        turnToward(p, lane[4], lane[5], dt)
        p.trail = Math.max(p.trail, 0.6)
      }
    }
  },
  castRay(ctx, ox, oy, nx, ny) {
    let best: number | null = null
    for (const lane of lanes(ctx.params)) {
      if (insideLane(lane, ox, oy)) continue // a shot from inside a lane: the guide stays straight
      const d = rayBox(ox, oy, nx, ny, lane)
      if (d != null && (best === null || d < best)) best = d
    }
    return best
  },
  draw(g, ctx, view) {
    lanes(ctx.params).forEach(([cx, cy, w, h, fx, fy], i) => {
      const x = view.x + (cx - w / 2) * view.cell
      const y = view.y + (cy - h / 2) * view.cell
      const W = w * view.cell
      const H = h * view.cell
      const f = Math.hypot(fx, fy) || 1
      const ux = fx / f
      const uy = fy / f
      g.save()
      const rr = Math.min(W, H) * 0.3
      // The painted soda patch (EL-02) under the drawn bubble stream, which
      // still shows the push.
      const art = elementArt('fizz')
      if (art) {
        g.globalAlpha = 0.78
        drawNine(g, art, x, y, W, H, 0.2)
        g.globalAlpha = 1
      }
      g.beginPath()
      g.roundRect(x, y, W, H, rr)
      // Pale cola-pink soda, brighter along the push.
      const body = g.createLinearGradient(x + W / 2 - ux * W / 2, y + H / 2 - uy * H / 2, x + W / 2 + ux * W / 2, y + H / 2 + uy * H / 2)
      body.addColorStop(0, 'rgba(255, 190, 220, 0.16)')
      body.addColorStop(1, 'rgba(255, 140, 200, 0.42)')
      g.fillStyle = body
      if (!art) {
        g.fill()
        g.setLineDash([view.cell * 0.14, view.cell * 0.1])
        g.lineWidth = Math.max(1, view.cell * 0.035)
        g.strokeStyle = 'rgba(255, 245, 250, 0.75)'
        g.stroke()
        g.setLineDash([])
      }
      g.clip()
      // Bubbles streaming along the push, wobbling a little across it.
      const len = Math.abs(ux) > Math.abs(uy) ? W : H
      const across = Math.abs(ux) > Math.abs(uy) ? H : W
      const n = Math.max(6, Math.round((W * H) / (view.cell * view.cell) * 5))
      for (let k = 0; k < n; k++) {
        const seed = Math.sin(k * 91.7 + i * 13.1) * 0.5 + 0.5
        const lane = (Math.sin(k * 47.3 + i) * 0.5 + 0.5) * across
        const speed = (0.6 + seed * 0.8) * view.cell * 1.4
        const along = ((view.time * speed + seed * len * 3) % (len + view.cell)) - view.cell * 0.5
        const wob = Math.sin(view.time * 5 + k) * view.cell * 0.04
        const bx = Math.abs(ux) > Math.abs(uy)
          ? (ux > 0 ? x + along : x + W - along)
          : x + lane + wob
        const by = Math.abs(ux) > Math.abs(uy)
          ? y + lane + wob
          : (uy > 0 ? y + along : y + H - along)
        const br = view.cell * (0.035 + seed * 0.05)
        // painted soda bubbles (owner 21 Dec 2026, FX-08)
        const bub = elementArt('fx/bubble')
        if (bub) { g.drawImage(bub, bx - br * 1.2, by - br * 1.2, br * 2.4, br * 2.4); continue }
        g.beginPath()
        g.arc(bx, by, br, 0, Math.PI * 2)
        g.fillStyle = 'rgba(255, 255, 255, 0.55)'
        g.fill()
        g.lineWidth = Math.max(0.8, view.cell * 0.015)
        g.strokeStyle = 'rgba(255, 120, 180, 0.6)'
        g.stroke()
      }
      // Chevrons drifting along the push: which way it carries (painted arrows, FX-08).
      const arrow = elementArt('fx/soda-arrow')
      if (arrow) {
        const steps = Math.max(1, Math.floor(len / view.cell))
        const ang = Math.atan2(uy, ux)
        const s = view.cell * 0.42
        for (let k = 0; k < steps; k++) {
          const t = ((k + view.time * 0.8) % steps) / steps
          const cxp = x + W / 2 + ux * (t - 0.5) * (len - view.cell * 0.4)
          const cyp = y + H / 2 + uy * (t - 0.5) * (len - view.cell * 0.4)
          g.globalAlpha = 0.85 * Math.sin(t * Math.PI)
          g.save(); g.translate(cxp, cyp); g.rotate(ang)
          g.drawImage(arrow, -s / 2, -s * 0.43, s, s * 0.85)
          g.restore()
        }
        g.globalAlpha = 1
        g.restore()
        return
      }
      g.strokeStyle = 'rgba(255, 255, 255, 0.7)'
      g.lineWidth = Math.max(1.5, view.cell * 0.05)
      g.lineCap = 'round'
      g.lineJoin = 'round'
      const steps = Math.max(1, Math.floor(len / view.cell))
      for (let k = 0; k < steps; k++) {
        const t = ((k + view.time * 0.8) % steps) / steps
        const cxp = x + W / 2 + ux * (t - 0.5) * (len - view.cell * 0.4)
        const cyp = y + H / 2 + uy * (t - 0.5) * (len - view.cell * 0.4)
        const s = view.cell * 0.16
        g.globalAlpha = Math.sin(t * Math.PI)
        g.beginPath()
        g.moveTo(cxp - ux * s - uy * s, cyp - uy * s + ux * s)
        g.lineTo(cxp, cyp)
        g.lineTo(cxp - ux * s + uy * s, cyp - uy * s - ux * s)
        g.stroke()
      }
      g.globalAlpha = 1
      g.restore()
    })
  }
})
