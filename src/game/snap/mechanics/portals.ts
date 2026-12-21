// Wormholes (#worlds-16, world 4 "Candy Factory"): paired portals. A moving
// puck whose centre enters one mouth comes out of the other with the same
// speed and heading. It can't go straight back in: a puck that came out of a
// mouth is ignored by both mouths of that pair until its centre has left the
// one it came out of. A resting puck is never pulled in, so a puck may sit on
// a mouth; it is carried through only when something knocks it in.
//
// The aim guide ends at a mouth (the path changes there); the hint and the
// egg plan through the sim, so they see the jump.
import { drawRound, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { emitEvent } from '../sim/world'

/** A pair: mouth A (ax, ay) and mouth B (bx, by), board units. */
export type PortalPair = [number, number, number, number]

export interface PortalParams {
  pairs: PortalPair[]
  /** Mouth radius (default PORTAL_RADIUS). */
  radius?: number
}

export interface PortalState {
  /** Puck id → the mouth it came out of (pair * 2 + 0 for A, + 1 for B). */
  out: Record<number, number>
  /** Sim time each mouth last let a puck through (its flash), per mouth. */
  usedAt: number[]
}

export const PORTAL_RADIUS = 0.42
/** Below this speed a puck is not carried through (a puck nudged onto a mouth stays). */
export const PORTAL_MIN_SPEED = 0.6

const pairs = (params: Record<string, unknown>): PortalPair[] => ((params as unknown as PortalParams).pairs ?? [])
const radius = (params: Record<string, unknown>): number => (params as unknown as PortalParams).radius ?? PORTAL_RADIUS

export const mouth = (pair: PortalPair, end: number): [number, number] => (end === 0 ? [pair[0], pair[1]] : [pair[2], pair[3]])

/** Distance along (nx, ny) from (ox, oy) to where a centre enters a circle of radius r at (cx, cy), or null. */
const rayCircle = (ox: number, oy: number, nx: number, ny: number, cx: number, cy: number, r: number): number | null => {
  const wx = cx - ox
  const wy = cy - oy
  const t = wx * nx + wy * ny
  if (t <= 0) return null
  const perp2 = wx * wx + wy * wy - t * t
  if (perp2 >= r * r) return null
  return Math.max(0, t - Math.sqrt(r * r - perp2))
}

// Each pair has its own candy colour; both mouths of a pair match.
const PAIR_COLORS: [string, string][] = [
  ['#ff7ac0', '#7a2a8f'], // bubblegum → plum
  ['#5fe0d0', '#1f5f8f'], // mint → blueberry
  ['#ffd25f', '#b0461f'] // lemon → toffee
]

export const portalMechanic = registerMechanic<PortalState>({
  id: 'portals',
  setup: (_world, params): PortalState => ({ out: {}, usedAt: pairs(params).flatMap(() => [-9, -9]) }),
  clone: (st) => ({ out: { ...st.out }, usedAt: [...st.usedAt] }),
  // Nothing spawns on a mouth.
  overlaps: (params, x, y, r) => pairs(params).some((p) => [0, 1].some((e) => {
    const [mx, my] = mouth(p, e)
    return Math.hypot(x - mx, y - my) < radius(params) + r
  })),
  onStep(ctx: MechanicContext<PortalState>) {
    const st = ctx.state
    const r = radius(ctx.params)
    const list = pairs(ctx.params)
    for (const p of ctx.world.pucks) {
      if (!p.alive || p.falling) continue
      // Out of the mouth it came from: free to use the pair again.
      const came = st.out[p.id]
      if (came !== undefined) {
        const [mx, my] = mouth(list[Math.floor(came / 2)]!, came % 2)
        if (Math.hypot(p.x - mx, p.y - my) > r + p.radius * 0.2) delete st.out[p.id]
        else continue
      }
      if (Math.hypot(p.vx, p.vy) < PORTAL_MIN_SPEED) continue
      for (let i = 0; i < list.length; i++) {
        const pair = list[i]!
        let hit = -1
        for (const e of [0, 1]) {
          const [mx, my] = mouth(pair, e)
          if (Math.hypot(p.x - mx, p.y - my) <= r) { hit = e; break }
        }
        if (hit < 0) continue
        const other = 1 - hit
        const [fx, fy] = mouth(pair, hit)
        const [tx, ty] = mouth(pair, other)
        // Keep the offset from the centre, so a glancing entry exits glancing.
        p.x = tx + (p.x - fx)
        p.y = ty + (p.y - fy)
        p.trail = 1
        st.out[p.id] = i * 2 + other
        st.usedAt[i * 2 + hit] = ctx.world.time
        st.usedAt[i * 2 + other] = ctx.world.time
        emitEvent(ctx.world, { kind: 'portal', puck: p, x: fx, y: fy, tx, ty })
        break
      }
    }
  },
  castRay(ctx, ox, oy, nx, ny) {
    const r = radius(ctx.params)
    let best: number | null = null
    for (const pair of pairs(ctx.params)) {
      for (const e of [0, 1]) {
        const [mx, my] = mouth(pair, e)
        if (Math.hypot(ox - mx, oy - my) <= r) continue // starting on a mouth: it is not taken
        const d = rayCircle(ox, oy, nx, ny, mx, my, r)
        if (d != null && (best === null || d < best)) best = d
      }
    }
    return best
  },
  draw(g, ctx, view) {
    const st = ctx.state
    const r = radius(ctx.params) * view.cell
    pairs(ctx.params).forEach((pair, i) => {
      const [light, dark] = PAIR_COLORS[i % PAIR_COLORS.length]!
      for (const e of [0, 1]) {
        const [mx, my] = mouth(pair, e)
        const x = view.x + mx * view.cell
        const y = view.y + my * view.cell
        const since = view.time - (st?.usedAt[i * 2 + e] ?? -9)
        const flash = since >= 0 && since < 0.5 ? 1 - since / 0.5 : 0
        g.save()
        g.translate(x, y)
        // The painted swirl (EL-02): one colour per pair (teal, then orange),
        // the two mouths turning opposite ways so the pair reads as in and out.
        const art = elementArt(i % 2 ? 'portal-b' : 'portal-a')
        if (art) {
          g.save()
          g.rotate(view.time * (e === 0 ? 1.6 : -1.6))
          drawRound(g, art, 0, 0, r * 2.4)
          g.restore()
          // the painted portal burst (FX-07) plays as the hit ring; the drawn ring only without it
          if (flash > 0 && !elementArt('fx/portal-flash')) {
            g.beginPath()
            g.arc(0, 0, r * (1.15 + (1 - flash) * 0.6), 0, Math.PI * 2)
            g.strokeStyle = `rgba(255, 255, 255, ${flash * 0.8})`
            g.lineWidth = Math.max(2, view.cell * 0.08) * flash
            g.stroke()
          }
          g.restore()
          continue
        }
        // The swirl: a dark well ringed in candy, its arms turning (A one
        // way, B the other, so the pair reads as in and out).
        const well = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.15)
        well.addColorStop(0, '#1a0a20')
        well.addColorStop(0.55, dark)
        well.addColorStop(1, light)
        g.beginPath()
        g.arc(0, 0, r * 1.15, 0, Math.PI * 2)
        g.fillStyle = well
        g.fill()
        g.lineWidth = Math.max(1.5, view.cell * 0.05)
        g.strokeStyle = 'rgba(43, 26, 16, 0.8)'
        g.stroke()
        const spin = view.time * (e === 0 ? 2.4 : -2.4)
        g.strokeStyle = 'rgba(255, 255, 255, 0.55)'
        g.lineCap = 'round'
        for (let k = 0; k < 3; k++) {
          g.lineWidth = Math.max(1, view.cell * 0.04)
          g.beginPath()
          for (let s = 0; s <= 14; s++) {
            const t = s / 14
            const a = spin + k * ((Math.PI * 2) / 3) + t * 2.6 * (e === 0 ? 1 : -1)
            const rr = r * (0.15 + t * 0.85)
            const px = Math.cos(a) * rr
            const py = Math.sin(a) * rr
            if (s === 0) g.moveTo(px, py)
            else g.lineTo(px, py)
          }
          g.stroke()
        }
        // A pip in the pair's colour marks the match, and a flash when used.
        if (flash > 0) {
          g.beginPath()
          g.arc(0, 0, r * (1.15 + (1 - flash) * 0.6), 0, Math.PI * 2)
          g.strokeStyle = `rgba(255, 255, 255, ${flash * 0.8})`
          g.lineWidth = Math.max(2, view.cell * 0.08) * flash
          g.stroke()
        }
        g.restore()
      }
    })
  }
})
