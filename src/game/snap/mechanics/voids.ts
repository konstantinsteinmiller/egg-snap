// Voids (world 6 "The Masters' Table", #worlds-26..28): parts of the square
// where there is no board, so a puck whose centre crosses into one falls, the
// same rule as the board's outer edge. Three uses in one module:
//   · Cross Board   static cut-outs (the four corners of a plus-shaped board)
//   · Island Hop    a gap across the middle with one narrow bridge over it
//   · Shrinking     the outer ring of tiles falls away every `every` turns
//                   (after a shot has rested, before the turn passes), up to
//                   `steps` rings; the next ring cracks a whole turn ahead
//                   and pips count the turns down
// The aim preview ends where a shot's centre would cross into a void (like the
// edge). Drawn: the void is cut out of the board canvas so the table shows
// through, a painted wooden lip runs along every edge where the board ends,
// and a falling ring crumbles away tile by tile.
import { drawBar, elementArt } from '../render/elementArt'
import { FRAME_UNITS } from '../physics'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { emitEvent } from '../sim/world'
import type { World } from '../sim/world'
import type { Puck } from '../types'

/** A void: [x0, y0, x1, y1] in board units (may reach past the board, over the frame). */
export type VoidRect = [number, number, number, number]

export interface VoidParams {
  rects?: VoidRect[]
  /** The outer ring falls away every `every` turns, `width` units at a time, `steps` times. */
  shrink?: { every: number; steps: number; width: number }
}

export interface VoidState {
  /** Rings fallen so far. */
  ring: number
  /** Turns played (shots that came to rest). */
  turns: number
  /** World time the last ring fell (-1: none yet). */
  fellAt: number
}

/** How long a falling ring crumbles (s); the turn waits for it. */
export const RING_FALL_S = 0.7

const P = (params: Record<string, unknown>): VoidParams => params as unknown as VoidParams

/** The ring band as four rects (the frame band included). */
export const ringRects = (units: number, inset: number): VoidRect[] => {
  if (inset <= 0) return []
  const f = FRAME_UNITS + 0.5
  return [
    [-f, -f, units + f, inset],
    [-f, units - inset, units + f, units + f],
    [-f, inset, inset, units - inset],
    [units - inset, inset, units + f, units - inset]
  ]
}

/** Every void standing now. */
export const voidRects = (params: Record<string, unknown>, units: number, ring: number): VoidRect[] => {
  const p = P(params)
  const out = [...(p.rects ?? [])]
  if (p.shrink && ring > 0) out.push(...ringRects(units, ring * p.shrink.width))
  return out
}

const inRect = (x: number, y: number, r: VoidRect): boolean => x > r[0] && x < r[2] && y > r[1] && y < r[3]

/** Is board point (x, y) over a void? */
export const isVoidAt = (params: Record<string, unknown>, units: number, ring: number, x: number, y: number): boolean =>
  voidRects(params, units, ring).some((r) => inRect(x, y, r))

/** Turns until the next ring falls (null when no more will). */
export const turnsToFall = (params: Record<string, unknown>, s: VoidState): number | null => {
  const sh = P(params).shrink
  if (!sh || s.ring >= sh.steps) return null
  return sh.every - (s.turns % sh.every)
}

const drop = (w: World, p: Puck, cx: number, cy: number): void => {
  p.falling = true
  p.fallT = 0
  const vmag = Math.hypot(p.vx, p.vy)
  // Slip on the way it was going (a resting puck drops straight down).
  p.fallDirX = vmag > 0.05 ? (p.vx / vmag) * 0.8 : 0
  p.fallDirY = vmag > 0.05 ? (p.vy / vmag) * 0.8 : 0
  p.spinVel = (w.rng() - 0.5) * 22
  emitEvent(w, { kind: 'fall', puck: p, x: cx, y: cy })
}

const sweep = (ctx: MechanicContext<VoidState>): boolean => {
  const w = ctx.world
  const rects = voidRects(ctx.params, w.units, ctx.state.ring)
  let any = false
  for (const p of w.pucks) {
    if (!p.alive || p.falling) continue
    if (rects.some((r) => inRect(p.x, p.y, r))) { drop(w, p, p.x, p.y); any = true }
  }
  return any
}

/** Ray (centre) entering an axis-aligned rect: distance, or null. */
const rayRect = (ox: number, oy: number, nx: number, ny: number, r: VoidRect): number | null => {
  let t0 = -Infinity
  let t1 = Infinity
  for (const [o, n, lo, hi] of [[ox, nx, r[0], r[2]], [oy, ny, r[1], r[3]]] as const) {
    if (Math.abs(n) < 1e-9) { if (o <= lo || o >= hi) return null; continue }
    let a = (lo - o) / n
    let b = (hi - o) / n
    if (a > b) [a, b] = [b, a]
    t0 = Math.max(t0, a)
    t1 = Math.min(t1, b)
  }
  return t1 > Math.max(t0, 0) ? Math.max(t0, 0) : null
}

export const voidsMechanic = registerMechanic<VoidState>({
  id: 'voids',
  fallsInto: true,
  setup: () => ({ ring: 0, turns: 0, fellAt: -1 }),
  onStep(ctx) { sweep(ctx) },
  turnMotion(ctx) {
    const sh = P(ctx.params).shrink
    if (!sh) return false
    const s = ctx.state
    s.turns += 1
    if (s.ring >= sh.steps || s.turns % sh.every !== 0) return false
    s.ring += 1
    s.fellAt = ctx.world.time
    emitEvent(ctx.world, { kind: 'ring', ring: s.ring })
    sweep(ctx)
    return true
  },
  busy(ctx) { return ctx.state.fellAt >= 0 && ctx.world.time - ctx.state.fellAt < RING_FALL_S },
  castRay(ctx, ox, oy, nx, ny) {
    let best: number | null = null
    for (const r of voidRects(ctx.params, ctx.world.units, ctx.state.ring)) {
      const d = rayRect(ox, oy, nx, ny, r)
      if (d !== null && d > 0 && (best === null || d < best)) best = d
    }
    return best
  },
  overlaps(params, x, y, r) {
    // Validation: a unit must stand clear of every static void (rings start whole).
    return (P(params).rects ?? []).some((v) => x + r > v[0] && x - r < v[2] && y + r > v[1] && y - r < v[3])
  },
  draw(g, ctx, view) {
    const { world: w, state: s, params } = ctx
    const units = w.units
    const c = view.cell
    const X = (u: number): number => view.x + u * c
    const Y = (u: number): number => view.y + u * c
    const rects = voidRects(params, units, s.ring)
    const lim = FRAME_UNITS
    const clampRect = (r: VoidRect): VoidRect => [Math.max(r[0], -lim), Math.max(r[1], -lim), Math.min(r[2], units + lim), Math.min(r[3], units + lim)]

    // 1. Cut the voids out of the board: the table shows through.
    for (const r0 of rects) {
      const r = clampRect(r0)
      if (r[2] <= r[0] || r[3] <= r[1]) continue
      g.clearRect(X(r[0]), Y(r[1]), (r[2] - r[0]) * c, (r[3] - r[1]) * c)
    }

    // 2. A falling ring crumbles away tile by tile.
    const sh = P(params).shrink
    const since = s.fellAt >= 0 ? w.time - s.fellAt : Infinity
    if (sh && since < RING_FALL_S) {
      const crumble = elementArt('w6/tile-crumble')
      const dust = elementArt('w6/dust-cloud')
      const inner = (s.ring - 1) * sh.width
      const outer = s.ring * sh.width
      const u = since / RING_FALL_S
      for (let a = 0; a < units; a++) {
        for (let b = 0; b < units; b++) {
          const cx = a + 0.5, cy = b + 0.5
          const inOuter = cx > inner && cx < units - inner && cy > inner && cy < units - inner
          const inInner = cx > outer && cx < units - outer && cy > outer && cy < units - outer
          if (!inOuter || inInner) continue
          const k = 1 - u * 0.75
          const jitter = ((a * 7 + b * 13) % 5) / 5
          const cxp = X(cx), cyp = Y(cy) + u * u * c * 0.35
          if (crumble) {
            g.save()
            g.globalAlpha = Math.max(0, 1 - u * 1.1)
            g.translate(cxp, cyp)
            g.rotate((jitter - 0.5) * u * 1.2)
            g.drawImage(crumble, -c * k / 2, -c * k / 2, c * k, c * k)
            g.restore()
          } else {
            g.save()
            g.globalAlpha = Math.max(0, 1 - u)
            g.fillStyle = (a + b) % 2 ? '#7a4a28' : '#d9b27a'
            g.fillRect(cxp - c * k / 2, cyp - c * k / 2, c * k, c * k)
            g.restore()
          }
          if (dust && u < 0.8) {
            g.save()
            g.globalAlpha = 0.7 * (1 - u)
            const d = c * (0.5 + u * 0.8)
            g.drawImage(dust, cxp - d / 2, cyp - d / 2, d, d)
            g.restore()
          }
        }
      }
    }

    // 3. The wooden lip along every edge where the board ends next to a void.
    const strip = elementArt('w6/edge-strip')
    const corner = elementArt('w6/edge-corner')
    const t = c * 0.2
    const floorAt = (x: number, y: number): boolean =>
      x > -lim && x < units + lim && y > -lim && y < units + lim && !rects.some((r) => inRect(x, y, r))
    const STEP = 0.125
    const eps = 0.02
    const ends: [number, number][] = []
    const lip = (x0: number, y0: number, x1: number, y1: number): void => {
      const horizontal = y0 === y1
      const len = (horizontal ? x1 - x0 : y1 - y0) * c
      if (len <= 1) return
      if (strip) {
        g.save()
        g.translate(X(x0), Y(y0))
        if (!horizontal) g.rotate(Math.PI / 2)
        drawBar(g, strip, len, t)
        g.restore()
      } else {
        g.save()
        g.fillStyle = '#4a2414'
        g.strokeStyle = '#2b1a10'
        g.lineWidth = Math.max(1, t * 0.18)
        if (horizontal) { g.fillRect(X(x0), Y(y0) - t / 2, len, t); g.strokeRect(X(x0), Y(y0) - t / 2, len, t) } else { g.fillRect(X(x0) - t / 2, Y(y0), t, len); g.strokeRect(X(x0) - t / 2, Y(y0), t, len) }
        g.restore()
      }
      ends.push([x0, y0], [x1, y1])
    }
    for (const r0 of rects) {
      const r = clampRect(r0)
      if (r[2] <= r[0] || r[3] <= r[1]) continue
      // each side: walk it and draw the runs where the other side is board
      const sides: [number, number, number, number, number, number][] = [
        [r[0], r[1], r[2], r[1], 0, -1], [r[0], r[3], r[2], r[3], 0, 1],
        [r[0], r[1], r[0], r[3], -1, 0], [r[2], r[1], r[2], r[3], 1, 0]
      ]
      for (const [ax, ay, bx, by, ox, oy] of sides) {
        const horizontal = ay === by
        const L = horizontal ? bx - ax : by - ay
        let runStart: number | null = null
        const n = Math.max(1, Math.ceil(L / STEP))
        for (let i = 0; i <= n; i++) {
          const d = Math.min(L, i * STEP)
          const mid = Math.min(L, d + STEP / 2)
          const px = horizontal ? ax + mid : ax
          const py = horizontal ? ay : ay + mid
          const board = i < n && floorAt(px + ox * eps, py + oy * eps)
          if (board && runStart === null) runStart = d
          if ((!board || i === n) && runStart !== null) {
            const end = board ? L : d
            if (horizontal) lip(ax + runStart, ay, ax + end, ay)
            else lip(ax, ay + runStart, ax, ay + end)
            runStart = null
          }
        }
      }
    }
    // Corner blocks where the lips meet.
    if (corner) {
      const seen = new Set<string>()
      for (const [ex, ey] of ends) {
        const key = `${ex.toFixed(2)},${ey.toFixed(2)}`
        if (seen.has(key)) continue
        seen.add(key)
        g.drawImage(corner, X(ex) - t * 0.65, Y(ey) - t * 0.65, t * 1.3, t * 1.3)
      }
    }

    // 4. The next ring cracks a turn ahead; pips count the turns down.
    const left = turnsToFall(params, s)
    if (sh && left !== null && since >= RING_FALL_S) {
      const inner = s.ring * sh.width
      const outer = (s.ring + 1) * sh.width
      const warn = left <= 1
      const cracked = elementArt('w6/tile-cracked')
      if (warn) {
        const shake = Math.sin(view.time * 38) * c * 0.012
        for (let a = 0; a < units; a++) {
          for (let b = 0; b < units; b++) {
            const cx = a + 0.5, cy = b + 0.5
            const inOuter = cx > inner && cx < units - inner && cy > inner && cy < units - inner
            const inInner = cx > outer && cx < units - outer && cy > outer && cy < units - outer
            if (!inOuter || inInner) continue
            if (cracked) {
              g.save()
              g.globalAlpha = 0.85
              g.drawImage(cracked, X(a) + shake, Y(b), c, c)
              g.restore()
            } else {
              g.save()
              g.strokeStyle = 'rgba(43,26,16,0.7)'
              g.lineWidth = Math.max(1, c * 0.03)
              g.beginPath()
              g.moveTo(X(a + 0.2) + shake, Y(b + 0.3)); g.lineTo(X(a + 0.5), Y(b + 0.5)); g.lineTo(X(a + 0.8), Y(b + 0.35))
              g.moveTo(X(a + 0.5), Y(b + 0.5)); g.lineTo(X(a + 0.45), Y(b + 0.85))
              g.stroke()
              g.restore()
            }
          }
        }
      }
      // pips: one per turn left, in each corner tile of the next ring
      const pip = elementArt('w6/pip')
      const pr = c * 0.12
      for (const [qx, qy] of [[inner + 0.5, inner + 0.5], [units - inner - 0.5, inner + 0.5], [inner + 0.5, units - inner - 0.5], [units - inner - 0.5, units - inner - 0.5]] as const) {
        for (let i = 0; i < left; i++) {
          const px = X(qx) + (i - (left - 1) / 2) * pr * 2.3
          const py = Y(qy)
          if (pip) g.drawImage(pip, px - pr, py - pr, pr * 2, pr * 2)
          else {
            g.save()
            g.fillStyle = warn ? '#e0782a' : '#f5a524'
            g.strokeStyle = '#2b1a10'
            g.lineWidth = Math.max(1, pr * 0.25)
            g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill(); g.stroke()
            g.restore()
          }
        }
      }
    }
  }
})
