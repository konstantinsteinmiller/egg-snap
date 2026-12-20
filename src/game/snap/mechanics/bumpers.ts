// Bumper element (#base-23): round rubber posts that throw a puck back faster
// than it came. Boost: the bounce is 1.3× the incoming normal speed plus a
// kick, capped at BUMPER_MAX_SPEED. A puck gets at most BUMPER_MAX_BOOSTS
// boosts per shot (then the post is plain rubber), so two posts can never
// juggle a puck forever: friction always wins in the end.
import { drawRound, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { rayCircle } from '../sim/geom'
import { emitEvent } from '../sim/world'
import { touch } from '../sim/explosion'

export type BumperPost = [number, number]

export interface BumperParams {
  posts: BumperPost[]
  radius?: number
}

export interface BumperState {
  /** Sim time of each post's last hit (squash animation), -1 never. */
  hitAt: number[]
}

export const BUMPER_RADIUS = 0.34
export const BUMPER_BOOST = 1.3
export const BUMPER_KICK = 2.5
export const BUMPER_MAX_SPEED = 24
export const BUMPER_MAX_BOOSTS = 4
/** Squash animation length (s). */
export const BUMPER_SQUASH_S = 0.28

const posts = (params: Record<string, unknown>): BumperPost[] => ((params as unknown as BumperParams).posts ?? [])
const radius = (params: Record<string, unknown>): number => (params as unknown as BumperParams).radius ?? BUMPER_RADIUS

const onStep = (ctx: MechanicContext<BumperState>, _dt: number): void => {
  const w = ctx.world
  const R0 = radius(ctx.params)
  const list = posts(ctx.params)
  for (const p of w.pucks) {
    if (!p.alive || p.falling) continue
    for (let i = 0; i < list.length; i++) {
      const [bx, by] = list[i]!
      const dx = p.x - bx
      const dy = p.y - by
      const d = Math.hypot(dx, dy)
      const R = p.radius + R0
      if (d >= R) continue
      const nx = d > 1e-9 ? dx / d : 0
      const ny = d > 1e-9 ? dy / d : -1
      p.x = bx + nx * R
      p.y = by + ny * R
      const vn = p.vx * nx + p.vy * ny
      if (vn >= 0) continue
      const boosts = p.boosts ?? 0
      let out: number
      if (boosts < BUMPER_MAX_BOOSTS) {
        out = Math.min(BUMPER_MAX_SPEED, -vn * BUMPER_BOOST + BUMPER_KICK / Math.sqrt(p.mass))
        p.boosts = boosts + 1
      } else out = -vn * 0.85
      // Replace the normal component; keep the tangential one.
      p.vx += (out - vn) * nx
      p.vy += (out - vn) * ny
      const sp = Math.hypot(p.vx, p.vy)
      if (sp > BUMPER_MAX_SPEED) { p.vx *= BUMPER_MAX_SPEED / sp; p.vy *= BUMPER_MAX_SPEED / sp }
      p.trail = Math.max(p.trail, 0.7)
      ctx.state.hitAt[i] = w.time
      const hx = bx + nx * R0
      const hy = by + ny * R0
      emitEvent(w, { kind: 'bump', puck: p, x: hx, y: hy, impact: -vn, index: i })
      touch(w, p, hx, hy)
    }
  }
}

export const bumpersMechanic = registerMechanic<BumperState>({
  id: 'bumpers',
  setup: (_w, params) => ({ hitAt: posts(params).map(() => -1) }),
  clone: (s) => ({ hitAt: s.hitAt.slice() }),
  onStep,
  overlaps(params, x, y, r) {
    return posts(params).some(([bx, by]) => Math.hypot(x - bx, y - by) < r + radius(params))
  },
  castRay(ctx, ox, oy, nx, ny, r) {
    let best: number | null = null
    const R = r + radius(ctx.params)
    for (const [bx, by] of posts(ctx.params)) {
      const t = rayCircle(ox, oy, nx, ny, bx, by, R)
      if (t !== null && (best === null || t < best)) best = t
    }
    return best
  },
  draw(g, ctx, view) {
    const R = radius(ctx.params) * view.cell
    const now = ctx.world.time
    posts(ctx.params).forEach(([bx, by], i) => {
      const x = view.x + bx * view.cell
      const y = view.y + by * view.cell
      const since = now - (ctx.state.hitAt[i] ?? -1)
      // Squash: a quick wobble right after a hit.
      const k = ctx.state.hitAt[i]! >= 0 && since < BUMPER_SQUASH_S ? 1 - since / BUMPER_SQUASH_S : 0
      const sq = 1 + Math.sin(k * Math.PI * 3) * 0.22 * k
      g.save()
      g.translate(x, y)
      g.fillStyle = 'rgba(0,0,0,0.3)'
      g.beginPath(); g.ellipse(R * 0.15, R * 0.4, R * 1.05, R * 0.7, 0, 0, Math.PI * 2); g.fill()
      g.scale(sq, 2 - sq)
      const art = elementArt('bumper')
      if (art) {
        drawRound(g, art, 0, 0, R * 2.1)
        if (k > 0) {
          g.globalAlpha = k * 0.5
          g.fillStyle = '#fff3b0'
          g.beginPath(); g.arc(0, 0, R * 0.55, 0, Math.PI * 2); g.fill()
        }
        g.restore()
        return
      }
      // Rubber ring (berry) around a cream cap, ink rim.
      g.fillStyle = '#f2306b'
      g.strokeStyle = '#2a0b16'
      g.lineWidth = Math.max(1.5, R * 0.16)
      g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill(); g.stroke()
      const cap = g.createRadialGradient(-R * 0.2, -R * 0.25, R * 0.05, 0, 0, R * 0.62)
      cap.addColorStop(0, '#fffbe8')
      cap.addColorStop(1, k > 0 ? '#ffe066' : '#f5d9a8')
      g.fillStyle = cap
      g.beginPath(); g.arc(0, 0, R * 0.58, 0, Math.PI * 2); g.fill()
      g.lineWidth = Math.max(1, R * 0.1)
      g.stroke()
      g.fillStyle = 'rgba(255,255,255,0.55)'
      g.beginPath(); g.ellipse(-R * 0.45, -R * 0.5, R * 0.28, R * 0.14, -0.6, 0, Math.PI * 2); g.fill()
      g.restore()
    })
  }
})
