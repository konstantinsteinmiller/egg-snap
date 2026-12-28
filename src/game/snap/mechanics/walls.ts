// Wall element (#base-22): static toy-block bars. A puck bounces off them, so
// a blocked lane needs a bank shot. Pucks never pass through: one fixed step
// moves a puck at most MAX speed / 120 ≈ 0.25 units, less than a puck's radius,
// so a puck is always caught inside the wall's reach before its centre could
// cross the wall's middle line (property-tested over random shots).
import { drawBar, elementArt } from '../render/elementArt'
import { BAR_LOOK, paintBar } from '../render/places'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext, MechanicDef } from '../sim/mechanics'
import type { World } from '../sim/world'
import { closestOnSegment, rayCapsule } from '../sim/geom'
import { emitEvent } from '../sim/world'
import { touch } from '../sim/explosion'

/** A wall from (x1, y1) to (x2, y2), board units. */
export type WallSegment = [number, number, number, number]

export interface WallParams {
  segments: WallSegment[]
  /** Bar thickness (units). */
  thickness?: number
}

export const WALL_THICKNESS = 0.26
/** Bounciness of a wall hit. */
export const WALL_RESTITUTION = 0.8

const segs = (params: Record<string, unknown>): WallSegment[] => ((params as unknown as WallParams).segments ?? [])
const half = (params: Record<string, unknown>): number => ((params as unknown as WallParams).thickness ?? WALL_THICKNESS) / 2

/** Bounce every puck off the bars in `list` (half-thickness h) that `up(i)`
 *  says are standing. Shared with the gates of world 5 (mechanics/plates). */
export const collideSegments = (w: World, list: WallSegment[], h: number, up: (i: number) => boolean = () => true): void => {
  for (const p of w.pucks) {
    if (!p.alive || p.falling) continue
    for (let i = 0; i < list.length; i++) {
      if (!up(i)) continue
      const [ax, ay, bx, by] = list[i]!
      const c = closestOnSegment(p.x, p.y, ax, ay, bx, by)
      const dx = p.x - c.x
      const dy = p.y - c.y
      const d = Math.hypot(dx, dy)
      const R = p.radius + h
      if (d >= R) continue
      let nx: number, ny: number
      if (d > 1e-9) { nx = dx / d; ny = dy / d } else {
        // Centre exactly on the wall line: push back against the motion.
        const v = Math.hypot(p.vx, p.vy) || 1
        nx = -p.vx / v; ny = -p.vy / v
      }
      p.x = c.x + nx * R
      p.y = c.y + ny * R
      const vn = p.vx * nx + p.vy * ny
      if (vn < 0) {
        p.vx -= (1 + WALL_RESTITUTION) * vn * nx
        p.vy -= (1 + WALL_RESTITUTION) * vn * ny
        const hx = c.x + nx * h
        const hy = c.y + ny * h
        if (-vn > 0.4) emitEvent(w, { kind: 'wall', puck: p, x: hx, y: hy, impact: -vn })
        touch(w, p, hx, hy)
      }
    }
  }
}

/** Aim preview against the standing bars of `list`. */
export const castSegments = (
  list: WallSegment[], h: number, up: (i: number) => boolean, ox: number, oy: number, nx: number, ny: number, radius: number
): number | null => {
  let best: number | null = null
  list.forEach(([ax, ay, bx, by], i) => {
    if (!up(i)) return
    const t = rayCapsule(ox, oy, nx, ny, ax, ay, bx, by, radius + h)
    if (t !== null && (best === null || t < best)) best = t
  })
  return best
}

const onStep = (ctx: MechanicContext, _dt: number): void => collideSegments(ctx.world, segs(ctx.params), half(ctx.params))

const castRay = (ctx: MechanicContext, ox: number, oy: number, nx: number, ny: number, radius: number): number | null => {
  let best: number | null = null
  const R = radius + half(ctx.params)
  for (const [ax, ay, bx, by] of segs(ctx.params)) {
    const t = rayCapsule(ox, oy, nx, ny, ax, ay, bx, by, R)
    if (t !== null && (best === null || t < best)) best = t
  }
  return best
}

/** Walls on the squares (`walls`), and rails along the board's edge (`rails`, owner 28 Dec 2026: "so some eggs would be
 *  saved and bounce off the wall on the gamefield edges"): short bars on the frame, never all round and never the same on
 *  both sides. The same rule; two elements, so that a stage may have both. `railAt` places one. */
const bars = (id: string): MechanicDef => ({
  id,
  onStep,
  castRay,
  overlaps(params, x, y, r) {
    return segs(params).some(([ax, ay, bx, by]) => {
      const c = closestOnSegment(x, y, ax, ay, bx, by)
      return Math.hypot(x - c.x, y - c.y) < r + half(params)
    })
  },
  draw(g, ctx, view) {
    const h = half(ctx.params) * view.cell
    for (const [ax, ay, bx, by] of segs(ctx.params)) {
      const x1 = view.x + ax * view.cell
      const y1 = view.y + ay * view.cell
      const x2 = view.x + bx * view.cell
      const y2 = view.y + by * view.cell
      const len = Math.hypot(x2 - x1, y2 - y1)
      const ang = Math.atan2(y2 - y1, x2 - x1)
      g.save()
      g.translate(x1, y1)
      g.rotate(ang)
      // Drop shadow on the board.
      g.fillStyle = 'rgba(0,0,0,0.32)'
      g.beginPath()
      g.roundRect(-h + h * 0.35, -h + h * 0.7, len + h * 2, h * 2, h)
      g.fill()
      const look = ctx.params.look as string | undefined
      if (look && BAR_LOOK[look]) { paintBar(g, look, len, h); g.restore(); continue }
      // The painted toy-block wall (EL-01), caps kept, middle stretched.
      const art = elementArt('wall')
      if (art) {
        g.translate(-h * 1.15, 0)
        drawBar(g, art, len + h * 2.3, h * 2.3, 0.42)
        g.restore()
        continue
      }
      // Toy block: warm painted wood, lighter top face, dark ink rim.
      const grad = g.createLinearGradient(0, -h, 0, h)
      grad.addColorStop(0, '#ffd37a')
      grad.addColorStop(0.45, '#f2a33a')
      grad.addColorStop(1, '#b8641e')
      g.fillStyle = grad
      g.strokeStyle = '#3a1f0e'
      g.lineWidth = Math.max(1.5, h * 0.28)
      g.beginPath()
      g.roundRect(-h, -h, len + h * 2, h * 2, h * 0.9)
      g.fill()
      g.stroke()
      // Block seams every cell, so it reads as stacked toy bricks.
      g.strokeStyle = 'rgba(58,31,14,0.45)'
      g.lineWidth = Math.max(1, h * 0.16)
      for (let s = view.cell; s < len; s += view.cell) {
        g.beginPath(); g.moveTo(s, -h * 0.7); g.lineTo(s, h * 0.7); g.stroke()
      }
      g.fillStyle = 'rgba(255,255,255,0.35)'
      g.beginPath()
      g.roundRect(-h * 0.5, -h * 0.72, len + h, h * 0.5, h * 0.25)
      g.fill()
      g.restore()
    }
  }
})

export const wallsMechanic = registerMechanic(bars('walls'))
export const railsMechanic = registerMechanic(bars('rails'))

/** A rail stands on the frame, this far out from the squares. */
export const RAIL_OUT = 0.17
/** A rail along one side of a board of 8, from `a` to `b` (board units along that side): the rival's side is the top one. */
export const railAt = (side: 'top' | 'bottom' | 'left' | 'right', a: number, b: number, units = 8): WallSegment => {
  const o = side === 'top' || side === 'left' ? -RAIL_OUT : units + RAIL_OUT
  return side === 'top' || side === 'bottom' ? [a, o, b, o] : [o, a, o, b]
}
