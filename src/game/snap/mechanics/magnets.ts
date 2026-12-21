// Magnets (world 5 "Magnet Lab", #worlds-20..24). One module for the three
// magnet ideas, because Dr. Ohm (#worlds-24) flips all of them at once:
//
//  - Attract posts (#worlds-20): a short steel post with a field around it.
//    Every MOVING puck inside the field is pulled toward the post, harder the
//    closer it gets, and the ring right around the post grips (MAGNET_GRIP ×
//    the board's friction), so a puck sliding past gets bent in, caught and
//    clacks onto the post with almost no bounce. A puck resting there is not
//    pulled (nothing moves between turns) but a soft hit can't tear it away:
//    the pull and the grip bring it back.
//  - Repel posts (#worlds-21): the same post the other way round. Moving pucks
//    are pushed out of the field, a slow one turns away before it touches,
//    and one that does reach the post bounces off it hard.
//  - Magnet units (#worlds-22): a puck with a magnet in it. While it MOVES the
//    pucks around it (either side) are tethered to it: their velocity is
//    pulled toward its velocity, plus a little toward it, so hit one and its
//    neighbours are dragged along the way it goes, off the edge if it goes
//    off. Momentum is shared (the magnet pays for what it gives), so a magnet
//    carrying company travels less far than a bare one, and the striker that
//    hit it is never dragged after it (the shot's puck stays the player's).
//
// With `flip`, every magnet changes polarity every `every` turns (#worlds-24,
// default 2: once a round, so each of your shots meets the opposite of your
// last one), the posts and the magnet units alike. A post about to flip
// blinks in its next colour. A field adds no energy over a closed path
// (it pulls in as much as it slows on the way out), so friction still ends
// every shot.
import { drawRound, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { rayCircle } from '../sim/geom'
import { emitEvent } from '../sim/world'
import { touch } from '../sim/explosion'
import { STOP_SPEED } from '../physics'
import { unitType } from '../stages/units'

/** A post: centre (x, y) and its polarity at the start (1 attracts, -1 repels). */
export type MagnetPost = [number, number, 1 | -1]

export interface MagnetParams {
  posts?: MagnetPost[]
  /** Field radius around a post's centre (units). */
  field?: number
  /** Pull at the post's surface (units/s²), falling to 0 at the field's edge. */
  strength?: number
  /** Every magnet changes polarity every `every` turns (Dr. Ohm). */
  flip?: boolean
  every?: number
}

export interface MagnetState {
  /** 1 as authored, -1 flipped. */
  sign: 1 | -1
  /** Sim time of the last flip (the swap animation), -9 never. */
  flippedAt: number
  /** Sim time each post was last hit (its clack), -9 never. */
  hitAt: number[]
  /** Turns (settled shots) since the match began. */
  turns: number
}

export const MAGNET_CORE = 0.3
export const MAGNET_FIELD = 1.6
export const MAGNET_PULL = 18
/** The gripping ring around an attracting post, from its centre. */
export const MAGNET_CATCH = 0.95
export const MAGNET_GRIP = 9
export const MAGNET_STICK = 0.12
export const MAGNET_BOUNCE = 0.95
/** A moving magnet unit's reach (from its centre); how fast a neighbour's
 *  velocity is matched to the magnet's (1/s) and pulled toward it (units/s²),
 *  both at contact and fading to nothing at the reach. */
export const DRAG_FIELD = 1.7
export const DRAG_MATCH = 7
export const DRAG_PULL = 6

const P = (params: Record<string, unknown>): MagnetParams => params as unknown as MagnetParams
const posts = (params: Record<string, unknown>): MagnetPost[] => P(params).posts ?? []
const field = (params: Record<string, unknown>): number => P(params).field ?? MAGNET_FIELD
const strength = (params: Record<string, unknown>): number => P(params).strength ?? MAGNET_PULL
const every = (params: Record<string, unknown>): number => Math.max(1, P(params).every ?? 2)

/** Does the next turn end flip every magnet? */
export const flipsNext = (ctx: { state: MagnetState; params: Record<string, unknown> }): boolean =>
  !!P(ctx.params).flip && (ctx.state.turns + 1) % every(ctx.params) === 0

/** The polarity post i has right now (1 attracts, -1 repels). */
export const polarityOf = (ctx: { state: MagnetState; params: Record<string, unknown> }, i: number): 1 | -1 =>
  ((posts(ctx.params)[i]?.[2] ?? 1) * ctx.state.sign) as 1 | -1

const isMagnetUnit = (p: { unit?: string }): boolean => !!unitType(p.unit as never).magnet

const onStep = (ctx: MechanicContext<MagnetState>, dt: number): void => {
  const w = ctx.world
  const F = field(ctx.params)
  const S = strength(ctx.params)
  const list = posts(ctx.params)
  for (let i = 0; i < list.length; i++) {
    const [mx, my] = list[i]!
    const pol = polarityOf(ctx, i)
    for (const p of w.pucks) {
      if (!p.alive || p.falling) continue
      let dx = p.x - mx
      let dy = p.y - my
      let d = Math.hypot(dx, dy)
      const R = MAGNET_CORE + p.radius
      if (d < R) {
        // The post is solid: a clack (attract) or a hard bounce (repel).
        const nx = d > 1e-9 ? dx / d : 0
        const ny = d > 1e-9 ? dy / d : -1
        p.x = mx + nx * R
        p.y = my + ny * R
        const vn = p.vx * nx + p.vy * ny
        if (vn < 0) {
          const e = pol > 0 ? MAGNET_STICK : MAGNET_BOUNCE
          p.vx -= (1 + e) * vn * nx
          p.vy -= (1 + e) * vn * ny
          if (pol > 0) { p.vx *= 0.6; p.vy *= 0.6 }
          const hx = mx + nx * MAGNET_CORE
          const hy = my + ny * MAGNET_CORE
          if (-vn > 0.5) {
            ctx.state.hitAt[i] = w.time
            emitEvent(w, { kind: 'magnet', x: hx, y: hy, impact: -vn, attract: pol > 0 })
          }
          touch(w, p, hx, hy)
        }
        dx = p.x - mx; dy = p.y - my; d = R
      }
      if ((p.vx === 0 && p.vy === 0) || d >= F) continue
      // Full strength at the post's surface, nothing at the field's edge.
      const a = S * Math.min(1, (F - d) / (F - R)) * dt
      p.vx -= pol * a * (dx / d)
      p.vy -= pol * a * (dy / d)
    }
  }
  // Magnet units drag their neighbours while they move (and are held back by them).
  for (const m of w.pucks) {
    if (!m.alive || m.falling || !isMagnetUnit(m)) continue
    if (Math.hypot(m.vx, m.vy) <= STOP_SPEED) continue
    for (const q of w.pucks) {
      if (q === m || !q.alive || q.falling || q.id === w.shot?.puckId) continue
      const dx = m.x - q.x
      const dy = m.y - q.y
      const d = Math.hypot(dx, dy)
      const R = m.radius + q.radius
      if (d >= DRAG_FIELD || d < 1e-9) continue
      const k = Math.min(1, (DRAG_FIELD - d) / (DRAG_FIELD - R)) * dt
      const ux = dx / d
      const uy = dy / d
      // Attracting: tether to the magnet's motion. Flipped (Dr. Ohm): shove away.
      let ax: number, ay: number
      if (ctx.state.sign > 0) {
        ax = ((m.vx - q.vx) * DRAG_MATCH + ux * DRAG_PULL) * k
        ay = ((m.vy - q.vy) * DRAG_MATCH + uy * DRAG_PULL) * k
      } else {
        ax = -ux * (DRAG_MATCH * 2 + DRAG_PULL) * k
        ay = -uy * (DRAG_MATCH * 2 + DRAG_PULL) * k
      }
      q.vx += ax
      q.vy += ay
      m.vx -= ax * (q.mass / m.mass)
      m.vy -= ay * (q.mass / m.mass)
      q.trail = Math.max(q.trail, 0.4)
    }
  }
}

export const magnetsMechanic = registerMechanic<MagnetState>({
  id: 'magnets',
  setup: (_w, params) => ({ sign: 1, flippedAt: -9, hitAt: posts(params).map(() => -9), turns: 0 }),
  clone: (s) => ({ sign: s.sign, flippedAt: s.flippedAt, hitAt: s.hitAt.slice(), turns: s.turns }),
  onStep,
  friction(ctx, x, y) {
    const list = posts(ctx.params)
    for (let i = 0; i < list.length; i++) {
      const [mx, my] = list[i]!
      if (polarityOf(ctx, i) > 0 && (x - mx) ** 2 + (y - my) ** 2 <= MAGNET_CATCH * MAGNET_CATCH) return MAGNET_GRIP
    }
    return 1
  },
  onTurnEnd(ctx) {
    if (!P(ctx.params).flip) return
    const due = flipsNext(ctx)
    ctx.state.turns += 1
    if (!due) return
    ctx.state.sign = (ctx.state.sign * -1) as 1 | -1
    ctx.state.flippedAt = ctx.world.time
    emitEvent(ctx.world, { kind: 'polarity', sign: ctx.state.sign })
  },
  castRay(ctx, ox, oy, nx, ny, radius) {
    let best: number | null = null
    for (const [mx, my] of posts(ctx.params)) {
      const t = rayCircle(ox, oy, nx, ny, mx, my, MAGNET_CORE + radius)
      if (t !== null && (best === null || t < best)) best = t
    }
    return best
  },
  overlaps(params, x, y, r) {
    return posts(params).some(([mx, my]) => Math.hypot(x - mx, y - my) < r + MAGNET_CORE)
  },
  draw(g, ctx, view) {
    const F = field(ctx.params) * view.cell
    const core = MAGNET_CORE * view.cell
    const swap = (view.time - ctx.state.flippedAt) / 0.5
    const warn = flipsNext(ctx) && Math.sin(view.time * 7) > 0.2
    posts(ctx.params).forEach(([mx, my], i) => {
      const x = view.x + mx * view.cell
      const y = view.y + my * view.cell
      const attract = polarityOf(ctx, i) > 0
      const [hot, deep] = attract ? ['255, 92, 92', '150, 20, 30'] : ['92, 170, 255', '20, 60, 150']
      g.save()
      // The field: a faint disc and rings that run IN (attract) or OUT (repel).
      const disc = g.createRadialGradient(x, y, core, x, y, F)
      disc.addColorStop(0, `rgba(${hot}, 0.28)`)
      disc.addColorStop(1, `rgba(${hot}, 0)`)
      g.fillStyle = disc
      g.beginPath(); g.arc(x, y, F, 0, Math.PI * 2); g.fill()
      g.lineWidth = Math.max(1, view.cell * 0.03)
      // The painted arrow ring (owner 21 Dec 2026, FX-07): red arrows running in
      // on a pulling post, blue ones running out on a pushing post.
      const arrows = elementArt(attract ? 'fx/field-in' : 'fx/field-out')
      for (let k = 0; k < (arrows ? 2 : 3); k++) {
        let t = (view.time * 0.55 + k / (arrows ? 2 : 3)) % 1
        if (attract) t = 1 - t
        const rr = core + (F - core) * t
        if (arrows) {
          g.globalAlpha = 0.85 * Math.sin(t * Math.PI)
          const d = (rr * 2) / 0.82
          g.drawImage(arrows, x - d / 2, y - d / 2, d, d)
          g.globalAlpha = 1
          continue
        }
        g.strokeStyle = `rgba(${hot}, ${0.55 * Math.sin(t * Math.PI)})`
        g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke()
      }
      g.setLineDash([view.cell * 0.1, view.cell * 0.12])
      g.strokeStyle = `rgba(${hot}, 0.35)`
      g.beginPath(); g.arc(x, y, F, 0, Math.PI * 2); g.stroke()
      g.setLineDash([])
      if (attract) {
        // The gripping ring.
        g.strokeStyle = `rgba(${hot}, 0.4)`
        g.lineWidth = Math.max(1, view.cell * 0.025)
        g.beginPath(); g.arc(x, y, MAGNET_CATCH * view.cell, 0, Math.PI * 2); g.stroke()
      }
      // The post: a steel cap with a coloured pole face, a clack squash on a hit.
      const hit = (view.time - ctx.state.hitAt[i]!) / 0.25
      const sq = hit >= 0 && hit < 1 ? 1 + 0.15 * Math.sin(hit * Math.PI) : 1
      const pr = core * sq
      g.fillStyle = 'rgba(0,0,0,0.3)'
      g.beginPath(); g.ellipse(x + pr * 0.15, y + pr * 0.35, pr * 1.05, pr * 0.7, 0, 0, Math.PI * 2); g.fill()
      // The painted post (EL-03): plus cap pulls, minus cap pushes; about to
      // flip, it blinks to the other cap.
      const art = elementArt(attract !== warn ? 'post-attract' : 'post-repel')
      if (art) drawRound(g, art, x, y, pr * 2.15)
      const steel = g.createRadialGradient(x - pr * 0.35, y - pr * 0.4, pr * 0.1, x, y, pr * 1.1)
      steel.addColorStop(0, '#ffffff')
      steel.addColorStop(0.5, '#b9c4cf')
      steel.addColorStop(1, '#5d6b78')
      if (!art) {
      g.fillStyle = steel
      g.beginPath(); g.arc(x, y, pr, 0, Math.PI * 2); g.fill()
      g.lineWidth = Math.max(1.2, pr * 0.14)
      g.strokeStyle = '#26303a'
      g.stroke()
      // About to flip: the face blinks in its next colour.
      const [fHot, fDeep] = warn ? (attract ? ['92, 170, 255', '20, 60, 150'] : ['255, 92, 92', '150, 20, 30']) : [hot, deep]
      const face = g.createRadialGradient(x - pr * 0.2, y - pr * 0.25, pr * 0.05, x, y, pr * 0.7)
      face.addColorStop(0, `rgb(${fHot})`)
      face.addColorStop(1, `rgb(${fDeep})`)
      g.fillStyle = face
      g.beginPath(); g.arc(x, y, pr * 0.62, 0, Math.PI * 2); g.fill()
      // A plus or a minus on the face (drawn, not lettered).
      g.strokeStyle = 'rgba(255,255,255,0.92)'
      g.lineWidth = Math.max(1.2, pr * 0.16)
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(x - pr * 0.3, y); g.lineTo(x + pr * 0.3, y)
      if (attract !== warn) { g.moveTo(x, y - pr * 0.3); g.lineTo(x, y + pr * 0.3) }
      g.stroke()
      }
      // The swap: a white flash ring bursting out of every post.
      const flash = swap >= 0 && swap < 1 ? elementArt('fx/swap-flash') : null
      if (flash) {
        g.globalAlpha = 1 - swap
        const d = (core + (F - core) * swap) * 2.2
        g.drawImage(flash, x - d / 2, y - d / 2, d, d)
        g.globalAlpha = 1
      } else if (swap >= 0 && swap < 1) {
        g.strokeStyle = `rgba(255, 255, 255, ${1 - swap})`
        g.lineWidth = Math.max(1.5, view.cell * 0.06 * (1 - swap))
        g.beginPath(); g.arc(x, y, core + (F - core) * swap, 0, Math.PI * 2); g.stroke()
      }
      g.restore()
    })
  }
})
