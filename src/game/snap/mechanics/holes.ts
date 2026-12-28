// Holes (#worlds-3; since 28 Dec 2026 the cups of "Mini Golf"): pits in the middle of the board.
// A puck whose centre crosses a hole's rim drops in, the same rule as the
// board edge (more than half of it over the gap). Fast or slow, it is gone:
// the hole is a second edge in the middle of the board, for both sides. The
// aim preview ends at a hole like it ends at the edge.
import { drawRound, elementArt } from '../render/elementArt'
import { paintCup, paintPan } from '../render/places'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { rayCircle } from '../sim/geom'
import { emitEvent } from '../sim/world'

/** A hole: centre (x, y) and radius r, board units. */
export type Hole = [number, number, number]

export interface HoleParams {
  holes: Hole[]
  /** What it looks like: a pit in the wood (default), a frying pan, or a mini golf cup with its flag. */
  look?: 'pan' | 'cup'
}

/** The hole's rim reads at this radius; a centre inside it drops in. */
export const HOLE_RADIUS = 0.5

const holes = (params: Record<string, unknown>): Hole[] => ((params as unknown as HoleParams).holes ?? [])

const onStep = (ctx: MechanicContext, _dt: number): void => {
  const w = ctx.world
  for (const p of w.pucks) {
    if (!p.alive || p.falling) continue
    for (const [hx, hy, hr] of holes(ctx.params)) {
      if (Math.hypot(p.x - hx, p.y - hy) >= hr) continue
      p.falling = true
      p.holed = true
      p.fallT = 0
      // Slide to the hole's middle while it sinks (the fall lasts FALL_TIME × 0.6).
      p.fallDirX = (hx - p.x) / 0.42
      p.fallDirY = (hy - p.y) / 0.42
      p.vx = 0
      p.vy = 0
      p.spinVel = (w.rng() - 0.5) * 26
      emitEvent(w, { kind: 'fall', puck: p, x: hx, y: hy })
      break
    }
  }
}

export const holesMechanic = registerMechanic({
  id: 'holes',
  fallsInto: true,
  onStep,
  castRay(ctx, ox, oy, nx, ny) {
    let best: number | null = null
    for (const [hx, hy, hr] of holes(ctx.params)) {
      const d = rayCircle(ox, oy, nx, ny, hx, hy, hr)
      if (d !== null && d > 0 && (best === null || d < best)) best = d
    }
    return best
  },
  overlaps(params, x, y, r) {
    return holes(params).some(([hx, hy, hr]) => Math.hypot(x - hx, y - hy) < hr + r)
  },
  draw(g, ctx, view) {
    for (const [hx, hy, hr] of holes(ctx.params)) {
      const x = view.x + hx * view.cell
      const y = view.y + hy * view.cell
      const R = hr * view.cell
      if (ctx.params.look === 'pan') { paintPan(g, x, y, R); continue }
      if (ctx.params.look === 'cup') { paintCup(g, x, y, R); continue }
      // The painted hole (EL-01): a dark pit in a wooden collar; the pit is
      // ~62 % of the painting, so the painting is drawn so the pit matches r.
      // The round painting (owner 2026-12-20): a riveted collar, no plate;
      // its pit is ~72 % of the picture.
      const round = elementArt('hole-round')
      if (round) {
        g.save()
        g.fillStyle = 'rgba(0,0,0,0.3)'
        g.beginPath(); g.arc(x + R * 0.12, y + R * 0.2, R * 1.36, 0, Math.PI * 2); g.fill()
        const d = (R * 2) / 0.72
        g.drawImage(round, x - d / 2, y - d / 2, d, d)
        g.restore()
        continue
      }
      const art = elementArt('hole')
      if (art) {
        // Only the round collar: the painting's square plate is clipped off.
        g.save()
        g.fillStyle = 'rgba(0,0,0,0.3)'
        g.beginPath(); g.arc(x + R * 0.12, y + R * 0.2, R * 1.24, 0, Math.PI * 2); g.fill()
        g.beginPath(); g.arc(x, y, R * 1.24, 0, Math.PI * 2); g.clip()
        drawRound(g, art, x, y, R * 2 / 0.64)
        g.restore()
        g.save()
        g.strokeStyle = '#2b1a10'
        g.lineWidth = Math.max(1.5, R * 0.09)
        g.beginPath(); g.arc(x, y, R * 1.22, 0, Math.PI * 2); g.stroke()
        g.restore()
        continue
      }
      g.save()
      // Brass collar around the hole, then the dark pit with an inner shadow.
      const rim = g.createRadialGradient(x - R * 0.3, y - R * 0.4, R * 0.2, x, y, R * 1.25)
      rim.addColorStop(0, '#f1d48a')
      rim.addColorStop(0.6, '#c39a45')
      rim.addColorStop(1, '#6e4f1c')
      g.fillStyle = rim
      g.strokeStyle = '#2b1a10'
      g.lineWidth = Math.max(1.5, R * 0.1)
      g.beginPath(); g.arc(x, y, R * 1.22, 0, Math.PI * 2); g.fill(); g.stroke()
      const pit = g.createRadialGradient(x + R * 0.15, y + R * 0.25, R * 0.1, x, y, R)
      pit.addColorStop(0, '#000')
      pit.addColorStop(0.7, '#0d0806')
      pit.addColorStop(1, '#2a1a0e')
      g.fillStyle = pit
      g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill()
      g.lineWidth = Math.max(1, R * 0.08)
      g.stroke()
      // Thread lines inside the rim: it is a screw hole.
      g.strokeStyle = 'rgba(241,212,138,0.35)'
      g.lineWidth = Math.max(1, R * 0.06)
      for (let k = 0; k < 2; k++) {
        g.beginPath(); g.arc(x, y, R * (0.82 - k * 0.18), Math.PI * 1.1, Math.PI * 1.9); g.stroke()
      }
      g.restore()
    }
  }
})
