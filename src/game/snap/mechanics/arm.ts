// Clank's arm (#worlds-6, boss of world 2): a steel bar on a hub that turns
// all the time (owner 27 Dec 2026: "let the turning wall turn in real-time and
// not only during turn switch"), whoever aims, thinks or shoots. A shot bounces
// off it, so the lanes open and shut and the moment counts. A piece that stands
// in its way rides along with it, slides out along the bar and is left standing
// beside its tip: that is no movement of its own, so a turn never waits for it.
import { drawBar, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { closestOnSegment, rayCapsule } from '../sim/geom'
import { emitEvent } from '../sim/world'
import { touch } from '../sim/explosion'

export interface ArmParams {
  /** Hub position (units). */
  pivot: [number, number]
  /** Distance from the hub to each tip (units). */
  reach: number
  /** Start angle (degrees, 0 = pointing right). */
  angle?: number
  /** How fast it turns (degrees per second, default ARM_SPEED_DEG; negative turns the other way). */
  speed?: number
  /** It stands still this long at first (s, default ARM_START_S: the helper sets the table), then picks up speed. */
  start?: number
  /** One-sided arm (hub to one tip) instead of a bar through the hub. */
  single?: boolean
  thickness?: number
}

export interface ArmState {
  /** Current angle and turning speed (rad, rad/s). */
  angle: number
  omega: number
}

export const ARM_SPEED_DEG = 24
export const ARM_START_S = 2
/** Seconds from standing to its full speed. */
const ARM_RAMP_S = 0.8
/** The mark in front of it shows where it will be this much later (s). */
export const ARM_LEAD_S = 1.25
export const ARM_THICKNESS = 0.3
export const ARM_RESTITUTION = 0.5
/** Closing speeds up to this carry a piece along instead of knocking it away (the tip itself runs at about 1.1). */
export const ARM_CARRY_MAX = 1.8
/** How fast a carried piece slides out along the bar (share of the bar's own speed there). */
const ARM_SLIP = 0.45

const P = (params: Record<string, unknown>): ArmParams => params as unknown as ArmParams
const reachOf = (params: Record<string, unknown>): number => P(params).reach
const half = (params: Record<string, unknown>): number => (P(params).thickness ?? ARM_THICKNESS) / 2
const fullSpeed = (params: Record<string, unknown>): number => ((P(params).speed ?? ARM_SPEED_DEG) * Math.PI) / 180
/** How far ahead of the bar its mark reaches (rad). */
export const armLead = (params: Record<string, unknown>): number => fullSpeed(params) * ARM_LEAD_S

/** The bar's two ends at angle a. */
export const armEnds = (params: Record<string, unknown>, a: number): [number, number, number, number] => {
  const { pivot: [px, py], reach } = P(params)
  const ux = Math.cos(a), uy = Math.sin(a)
  const back = P(params).single ? 0 : reach
  return [px - ux * back, py - uy * back, px + ux * reach, py + uy * reach]
}

const onStep = (ctx: MechanicContext<ArmState>, dt: number): void => {
  const s = ctx.state
  s.omega = fullSpeed(ctx.params) * Math.max(0, Math.min(1, (ctx.world.time - (P(ctx.params).start ?? ARM_START_S)) / ARM_RAMP_S))
  s.angle += s.omega * dt
  const omega = s.omega
  const [ax, ay, bx, by] = armEnds(ctx.params, s.angle)
  const [hx, hy] = P(ctx.params).pivot
  const h = half(ctx.params)
  const w = ctx.world
  for (const p of w.pucks) {
    if (!p.alive || p.falling) continue
    const c = closestOnSegment(p.x, p.y, ax, ay, bx, by)
    const dx = p.x - c.x
    const dy = p.y - c.y
    const d = Math.hypot(dx, dy)
    const R = p.radius + h
    if (d >= R) continue
    let nx: number, ny: number
    if (d > 1e-9) { nx = dx / d; ny = dy / d } else {
      // On the bar's line: out along the sweep.
      const rx = c.x - hx, ry = c.y - hy
      nx = -ry * Math.sign(omega || 1); ny = rx * Math.sign(omega || 1)
      const l = Math.hypot(nx, ny) || 1
      nx /= l; ny /= l
    }
    p.x = c.x + nx * R
    p.y = c.y + ny * R
    // The bar's own velocity at the contact (it turns about the hub).
    const wx = -omega * (c.y - hy)
    const wy = omega * (c.x - hx)
    const rvn = (p.vx - wx) * nx + (p.vy - wy) * ny
    if (rvn < -ARM_CARRY_MAX) {
      p.vx -= (1 + ARM_RESTITUTION) * rvn * nx
      p.vy -= (1 + ARM_RESTITUTION) * rvn * ny
      emitEvent(w, { kind: 'wall', puck: p, x: c.x + nx * h, y: c.y + ny * h, impact: -rvn })
      touch(w, p, c.x + nx * h, c.y + ny * h)
    } else if (rvn < 0) {
      // It leans on the bar: moved, not thrown. What it still rolls with goes on along the bar only.
      const into = p.vx * nx + p.vy * ny
      if (into < 0) { p.vx -= into * nx; p.vy -= into * ny }
      const out = Math.hypot(p.x - hx, p.y - hy) || 1, slip = ARM_SLIP * Math.abs(omega) * dt
      p.x += (p.x - hx) * slip * Math.min(1, reachOf(ctx.params) / out)
      p.y += (p.y - hy) * slip * Math.min(1, reachOf(ctx.params) / out)
    }
  }
}

export const armMechanic = registerMechanic<ArmState>({
  id: 'arm',
  setup(_world, params) {
    const a = ((P(params).angle ?? 0) * Math.PI) / 180
    return { angle: a, omega: 0 }
  },
  onStep,
  // the same again after half a turn (a one-sided one: a whole turn)
  period: (ctx) => ((P(ctx.params).single ? 2 : 1) * Math.PI) / Math.max(1e-6, Math.abs(fullSpeed(ctx.params))),
  castRay(ctx, ox, oy, nx, ny, radius) {
    const [ax, ay, bx, by] = armEnds(ctx.params, ctx.state.angle)
    return rayCapsule(ox, oy, nx, ny, ax, ay, bx, by, radius + half(ctx.params))
  },
  overlaps(params, x, y, r) {
    const a = ((P(params).angle ?? 0) * Math.PI) / 180
    const [ax, ay, bx, by] = armEnds(params, a)
    const c = closestOnSegment(x, y, ax, ay, bx, by)
    return Math.hypot(x - c.x, y - c.y) < r + half(params)
  },
  draw(g, ctx, view) {
    const s = ctx.state
    const h = half(ctx.params) * view.cell
    const [px, py] = P(ctx.params).pivot
    const hub = { x: view.x + px * view.cell, y: view.y + py * view.cell }
    const bar = (a: number, ghost: boolean): void => {
      const [ax, ay, bx, by] = armEnds(ctx.params, a)
      const x1 = view.x + ax * view.cell, y1 = view.y + ay * view.cell
      const x2 = view.x + bx * view.cell, y2 = view.y + by * view.cell
      const len = Math.hypot(x2 - x1, y2 - y1)
      g.save()
      g.translate(x1, y1)
      g.rotate(Math.atan2(y2 - y1, x2 - x1))
      const warnArt = ghost ? elementArt('fx/arm-warn') : null
      if (warnArt) {
        // Where it will be in a moment: the painted warning outline (owner 21 Dec 2026, FX-08) runs ahead of it.
        g.globalAlpha = 0.55
        g.translate(-h * 1.1, 0)
        drawBar(g, warnArt, len + h * 2.2, h * 2.4, 0.5)
        g.restore()
        return
      }
      if (ghost) {
        // Where it will be in a moment: a dashed red outline.
        g.setLineDash([h * 0.9, h * 0.7])
        g.lineDashOffset = -view.time * h * 3
        g.strokeStyle = 'rgba(232,72,52,0.75)'
        g.lineWidth = Math.max(1.5, h * 0.3)
        g.beginPath(); g.roundRect(-h, -h, len + 2 * h, 2 * h, h); g.stroke()
        g.setLineDash([])
        g.restore()
        return
      }
      g.fillStyle = 'rgba(0,0,0,0.32)'
      g.beginPath(); g.roundRect(-h + h * 0.4, -h + h * 0.8, len + 2 * h, 2 * h, h); g.fill()
      // The painted riveted steel arm (EL-01): its brass hub is painted at the
      // middle, so it is drawn only over a two-sided arm's pivot.
      const art = elementArt('arm')
      if (art && !P(ctx.params).single) {
        g.translate(-h * 1.2, 0)
        drawBar(g, art, len + h * 2.4, h * 2.4, 0.5)
        g.restore()
        return
      }
      const grad = g.createLinearGradient(0, -h, 0, h)
      grad.addColorStop(0, '#d9dde2')
      grad.addColorStop(0.45, '#8d959e')
      grad.addColorStop(1, '#4b5158')
      g.fillStyle = grad
      g.strokeStyle = '#2b1a10'
      g.lineWidth = Math.max(1.5, h * 0.25)
      g.beginPath(); g.roundRect(-h, -h, len + 2 * h, 2 * h, h); g.fill(); g.stroke()
      // Hazard stripes near the tips: they hurt.
      g.save()
      g.beginPath(); g.roundRect(-h, -h, len + 2 * h, 2 * h, h); g.clip()
      g.fillStyle = 'rgba(242,178,58,0.85)'
      for (const tip of P(ctx.params).single ? [len] : [0, len]) {
        for (let k = -2; k < 3; k++) {
          const sx = tip + (tip === 0 ? h * 1.4 : -h * 1.4) + k * h * 0.9
          g.beginPath()
          g.moveTo(sx - h * 0.3, -h); g.lineTo(sx + h * 0.15, -h); g.lineTo(sx - h * 0.15 + h * 0.6, h); g.lineTo(sx - h * 0.3 + h * 0.15, h)
          g.fill()
        }
      }
      g.restore()
      // Rivets along the bar.
      g.fillStyle = '#eef1f4'
      for (let r = h * 2; r < len - h; r += view.cell * 0.7) { g.beginPath(); g.arc(r, 0, h * 0.18, 0, Math.PI * 2); g.fill() }
      g.restore()
    }
    bar(s.angle + armLead(ctx.params), true)
    bar(s.angle, false)
    // The hub: a big bolt.
    const R = h * 1.7
    const hg = g.createRadialGradient(hub.x - R * 0.3, hub.y - R * 0.3, R * 0.1, hub.x, hub.y, R)
    hg.addColorStop(0, '#f1d48a')
    hg.addColorStop(1, '#8a6320')
    g.fillStyle = hg
    g.strokeStyle = '#2b1a10'
    g.lineWidth = Math.max(1.5, h * 0.25)
    g.beginPath(); g.arc(hub.x, hub.y, R, 0, Math.PI * 2); g.fill(); g.stroke()
    g.save()
    g.translate(hub.x, hub.y)
    g.rotate(s.angle)
    g.beginPath()
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.55)
    }
    g.closePath()
    g.fillStyle = '#6b4c18'
    g.fill()
    g.restore()
  }
})
