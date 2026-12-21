// Switch plates and gates (#worlds-23 "Trapdoors", world 5 "Magnet Lab").
// Steel gates stand across the board like walls, in two sets: amber gates are
// up at the start, cyan gates are sunk into their floor slots. Whenever a
// puck (either side's) rolls onto a switch plate, the sets swap: the standing
// gates drop through their trapdoors and the sunk ones rise. A gate never
// rises into a puck: it waits until its slot is clear. A shot that crosses a
// plate on its way changes the board in flight, so the lanes are a puzzle:
// which gates stand when the puck gets there?
//
// A gate bounces a puck exactly like a wall (mechanics/walls); the aim guide
// stops at a standing gate. The hint and the egg plan through the sim, so
// they see the swap.
import { drawBar, drawRound, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { closestOnSegment } from '../sim/geom'
import { emitEvent } from '../sim/world'
import { castSegments, collideSegments } from './walls'
import type { WallSegment } from './walls'

/** A gate: a bar from (ax, ay) to (bx, by) and its set (0 starts up, 1 starts sunk). */
export type Gate = [number, number, number, number, 0 | 1]

export interface PlateParams {
  plates: [number, number][]
  gates: Gate[]
  /** Plate radius (units); a puck whose centre enters it flips the gates. */
  radius?: number
}

export interface PlateState {
  /** The set that should be standing. */
  phase: 0 | 1
  raised: boolean[]
  /** Sim time each gate last rose or sank (its slide), -9 never. */
  movedAt: number[]
  /** Ids of the pucks on each plate last step. */
  on: number[][]
  /** Sim time of the last swap (the plates' flash), -9 never. */
  flippedAt: number
}

export const PLATE_RADIUS = 0.36
export const GATE_HALF = 0.15
/** Gate slide animation (s). */
export const GATE_SLIDE_S = 0.22
const SET_COLOR = ['255, 196, 58', '70, 225, 240'] as const

const P = (params: Record<string, unknown>): PlateParams => params as unknown as PlateParams
const plates = (params: Record<string, unknown>): [number, number][] => P(params).plates ?? []
const gates = (params: Record<string, unknown>): Gate[] => P(params).gates ?? []
const radius = (params: Record<string, unknown>): number => P(params).radius ?? PLATE_RADIUS
const seg = (g: Gate): WallSegment => [g[0], g[1], g[2], g[3]]

const slotBlocked = (ctx: MechanicContext<PlateState>, g: Gate): boolean =>
  ctx.world.pucks.some((p) => {
    if (!p.alive || p.falling) return false
    const c = closestOnSegment(p.x, p.y, g[0], g[1], g[2], g[3])
    return Math.hypot(p.x - c.x, p.y - c.y) < p.radius + GATE_HALF
  })

export const platesMechanic = registerMechanic<PlateState>({
  id: 'plates',
  setup: (_w, params) => ({
    phase: 0,
    raised: gates(params).map((g) => g[4] === 0),
    movedAt: gates(params).map(() => -9),
    on: plates(params).map(() => []),
    flippedAt: -9
  }),
  clone: (s) => ({ phase: s.phase, raised: s.raised.slice(), movedAt: s.movedAt.slice(), on: s.on.map((l) => l.slice()), flippedAt: s.flippedAt }),
  onStep(ctx) {
    const s = ctx.state
    const w = ctx.world
    const R = radius(ctx.params)
    let flip = false
    plates(ctx.params).forEach(([px, py], i) => {
      const now: number[] = []
      for (const p of w.pucks) {
        if (!p.alive || p.falling || (p.x - px) ** 2 + (p.y - py) ** 2 > R * R) continue
        now.push(p.id)
        if (!s.on[i]!.includes(p.id)) flip = true
      }
      s.on[i] = now
    })
    if (flip) {
      s.phase = s.phase === 0 ? 1 : 0
      s.flippedAt = w.time
      emitEvent(w, { kind: 'gate', open: s.phase === 1 })
    }
    gates(ctx.params).forEach((g, i) => {
      const want = g[4] === s.phase
      if (want === s.raised[i]) return
      if (want && slotBlocked(ctx, g)) return
      s.raised[i] = want
      s.movedAt[i] = w.time
    })
    collideSegments(w, gates(ctx.params).map(seg), GATE_HALF, (i) => s.raised[i]!)
  },
  castRay(ctx, ox, oy, nx, ny, r) {
    return castSegments(gates(ctx.params).map(seg), GATE_HALF, (i) => ctx.state.raised[i]!, ox, oy, nx, ny, r)
  },
  overlaps(params, x, y, r) {
    return gates(params).some(([ax, ay, bx, by]) => {
      const c = closestOnSegment(x, y, ax, ay, bx, by)
      return Math.hypot(x - c.x, y - c.y) < r + GATE_HALF
    })
  },
  draw(g, ctx, view) {
    const s = ctx.state
    const cell = view.cell
    const R = radius(ctx.params) * cell
    const flash = (view.time - s.flippedAt) / 0.35
    // Plates: a hazard ring around a pad split amber/cyan; the colour of the
    // set standing now is on top, and the pad turns over on a swap.
    plates(ctx.params).forEach(([px, py], i) => {
      const x = view.x + px * cell
      const y = view.y + py * cell
      g.save()
      // The painted hazard ring (EL-03) under the drawn two-set pad, which
      // still says which set of gates stands.
      const art = elementArt(s.on[i]!.length ? 'plate-on' : 'plate')
      if (art) {
        drawRound(g, art, x, y, R * 2.1)
      } else {
        g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2)
        g.fillStyle = '#23272e'
        g.fill()
        g.lineWidth = R * 0.22
        for (let k = 0; k < 10; k++) {
          g.strokeStyle = k % 2 ? '#15171b' : '#f4f1e6'
          g.beginPath(); g.arc(x, y, R * 0.86, (k / 10) * Math.PI * 2, ((k + 1) / 10) * Math.PI * 2); g.stroke()
        }
      }
      const turn = flash >= 0 && flash < 1 ? Math.PI * (1 - flash) : 0
      const pr = R * (art ? 0.4 : s.on[i]!.length ? 0.56 : 0.62)
      g.translate(x, y)
      g.rotate(turn + view.time * 0.4)
      for (const k of [0, 1] as const) {
        const top = k === s.phase
        g.beginPath()
        g.arc(0, 0, pr, k * Math.PI, k * Math.PI + Math.PI)
        g.closePath()
        g.fillStyle = `rgba(${SET_COLOR[k]}, ${top ? 1 : 0.45})`
        g.fill()
      }
      g.lineWidth = Math.max(1, R * 0.08)
      g.strokeStyle = '#15171b'
      g.beginPath(); g.arc(0, 0, pr, 0, Math.PI * 2); g.stroke()
      g.beginPath(); g.moveTo(-pr, 0); g.lineTo(pr, 0); g.stroke()
      g.restore()
      if (flash >= 0 && flash < 1) {
        g.strokeStyle = `rgba(255, 255, 255, ${1 - flash})`
        g.lineWidth = Math.max(1.5, cell * 0.05)
        g.beginPath(); g.arc(x, y, R * (1 + flash * 1.4), 0, Math.PI * 2); g.stroke()
      }
    })
    // Gates: steel bars striped in their set's colour; a sunk gate leaves its
    // trapdoor slot with lights in that colour.
    gates(ctx.params).forEach(([ax, ay, bx, by, set], i) => {
      const x1 = view.x + ax * cell
      const y1 = view.y + ay * cell
      const len = Math.hypot((bx - ax) * cell, (by - ay) * cell)
      const ang = Math.atan2(by - ay, bx - ax)
      const h = GATE_HALF * cell
      const t = Math.min(1, Math.max(0, (view.time - s.movedAt[i]!) / GATE_SLIDE_S))
      const up = s.raised[i] ? t : 1 - t
      const col = SET_COLOR[set]
      // Painted gate and its open trapdoor slot (EL-04), amber or the cyan copy
      // (scripts/art/hue-variants.py, +143°) so the set still shows.
      const tint = set === 1 ? '-cyan' : ''
      const barArt = elementArt('gate' + tint)
      const slotArt = elementArt('gate-open' + tint)
      g.save()
      g.translate(x1, y1)
      g.rotate(ang)
      if (slotArt) {
        g.save(); g.translate(-h * 0.7, 0)
        drawBar(g, slotArt, len + h * 1.4, h * 1.4, 0.9)
        g.restore()
      } else {
        g.fillStyle = 'rgba(18, 22, 28, 0.78)'
        g.beginPath(); g.roundRect(-h * 0.7, -h * 0.7, len + h * 1.4, h * 1.4, h * 0.5); g.fill()
        g.strokeStyle = `rgba(${col}, 0.8)`
        g.lineWidth = Math.max(1, h * 0.16)
        g.stroke()
      }
      const lights = Math.max(2, Math.round(len / (cell * 0.45)))
      for (let k = 0; k < lights; k++) {
        g.fillStyle = `rgba(${col}, ${0.45 + 0.4 * Math.sin(view.time * 5 + k)})`
        g.beginPath(); g.arc(((k + 0.5) / lights) * len, 0, h * 0.26, 0, Math.PI * 2); g.fill()
      }
      if (up > 0.01 && barArt) {
        // the painted bar rises out of its slot
        g.globalAlpha = up
        const hh = h * (0.45 + 0.55 * up)
        g.fillStyle = 'rgba(0,0,0,0.3)'
        g.beginPath(); g.roundRect(-h + h * 0.3, -hh + h * 0.6, len + h * 2, hh * 2, hh * 0.6); g.fill()
        g.save(); g.translate(-h, 0)
        drawBar(g, barArt, len + h * 2, hh * 2.3, 0.5)
        g.restore()
      } else if (up > 0.01) {
        g.globalAlpha = up
        const hh = h * (0.45 + 0.55 * up)
        g.fillStyle = 'rgba(0,0,0,0.3)'
        g.beginPath(); g.roundRect(-h + h * 0.3, -hh + h * 0.6, len + h * 2, hh * 2, hh * 0.6); g.fill()
        const steel = g.createLinearGradient(0, -hh, 0, hh)
        steel.addColorStop(0, '#eef2f6')
        steel.addColorStop(0.5, '#a9b5c1')
        steel.addColorStop(1, '#5a6672')
        g.fillStyle = steel
        g.beginPath(); g.roundRect(-h, -hh, len + h * 2, hh * 2, hh * 0.5); g.fill()
        g.save()
        g.clip()
        g.fillStyle = `rgba(${col}, 0.9)`
        for (let sx = -h * 2; sx < len + h * 2; sx += h * 2.4) {
          g.beginPath()
          g.moveTo(sx, hh); g.lineTo(sx + h * 1.2, -hh); g.lineTo(sx + h * 2, -hh); g.lineTo(sx + h * 0.8, hh)
          g.closePath(); g.fill()
        }
        g.restore()
        g.lineWidth = Math.max(1.2, h * 0.22)
        g.strokeStyle = '#1b2129'
        g.beginPath(); g.roundRect(-h, -hh, len + h * 2, hh * 2, hh * 0.5); g.stroke()
      }
      g.restore()
    })
  }
})
