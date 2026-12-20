// Crates (#worlds-2, world 2 "Workshop"): wooden boxes that block like walls
// but crack and break. Every hit harder than CRATE_HIT_MIN costs a crate one
// point; at 0 it bursts and the lane is open. A bomb blast that reaches a
// crate breaks it outright. Hits from either side count, so opening a lane
// also opens it for the opponent.
//
// Collision is circle against box (closest point), like the wall bars, and
// just as tunnel-proof: one fixed step moves a puck less than its radius.
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { rayCapsule } from '../sim/geom'
import { emitEvent } from '../sim/world'
import type { World } from '../sim/world'
import { touch } from '../sim/explosion'
import { drawNine, elementArt } from '../render/elementArt'

/** The painted debris of a burst (owner 2026-12-20, FX-04): kind per piece. */
const DEBRIS = ['splinter', 'chip', 'nail', 'splinter', 'chip', 'splinter', 'nail', 'chip'] as const
const DEBRIS_SIZE: Record<(typeof DEBRIS)[number], number> = { splinter: 0.5, chip: 0.28, nail: 0.17 }

/** A crate: centre (x, y) and full size (w, h), board units. */
export type CrateBox = [number, number, number, number]

export interface CrateParams {
  crates: CrateBox[]
  /** Hits a crate takes (default 2). */
  hp?: number
}

export interface CrateState {
  hp: number[]
  /** Sim time of each crate's last hit (shake) and its break (burst), -1 never. */
  hitAt: number[]
  brokeAt: number[]
}

export const CRATE_HP = 2
/** Slower contacts (a puck resting against it, a nudge) do not count as a hit. */
export const CRATE_HIT_MIN = 1.6
export const CRATE_RESTITUTION = 0.62
/** Burst animation length (s). */
export const CRATE_BURST_S = 0.45

const boxes = (params: Record<string, unknown>): CrateBox[] => ((params as unknown as CrateParams).crates ?? [])

/** Closest point of box b to (px, py). */
const closestOnBox = (px: number, py: number, b: CrateBox): { x: number; y: number } => {
  const [cx, cy, w, h] = b
  return { x: Math.max(cx - w / 2, Math.min(cx + w / 2, px)), y: Math.max(cy - h / 2, Math.min(cy + h / 2, py)) }
}

const hit = (ctx: MechanicContext<CrateState>, i: number, x: number, y: number, impact: number): void => {
  const s = ctx.state
  if (s.hp[i]! <= 0) return
  s.hp[i]! -= 1
  s.hitAt[i] = ctx.world.time
  const broken = s.hp[i]! <= 0
  if (broken) s.brokeAt[i] = ctx.world.time
  emitEvent(ctx.world, { kind: 'crate', x, y, impact, broken })
}

/**
 * Circle-against-box collision for every standing box (`alive(i)`), shared by
 * the crates and the Frost Queen's ice wall (#worlds-12). A contact at or
 * above CRATE_HIT_MIN calls `onHit`.
 */
export const collideBoxes = (
  w: World, list: CrateBox[], alive: (i: number) => boolean, onHit: (i: number, x: number, y: number, impact: number) => void
): void => {
  for (const p of w.pucks) {
    if (!p.alive || p.falling) continue
    for (let i = 0; i < list.length; i++) {
      if (!alive(i)) continue
      const b = list[i]!
      const c = closestOnBox(p.x, p.y, b)
      let dx = p.x - c.x
      let dy = p.y - c.y
      let d = Math.hypot(dx, dy)
      if (d >= p.radius) continue
      let nx: number, ny: number
      let cx = c.x, cy = c.y
      if (d > 1e-9) { nx = dx / d; ny = dy / d } else {
        // Centre inside the box: leave by the nearest face.
        const [bx, by, bw, bh] = b
        const pen = [p.x - (bx - bw / 2), bx + bw / 2 - p.x, p.y - (by - bh / 2), by + bh / 2 - p.y]
        const k = pen.indexOf(Math.min(...pen))
        nx = k === 0 ? -1 : k === 1 ? 1 : 0
        ny = k === 2 ? -1 : k === 3 ? 1 : 0
        cx = k === 0 ? bx - bw / 2 : k === 1 ? bx + bw / 2 : p.x
        cy = k === 2 ? by - bh / 2 : k === 3 ? by + bh / 2 : p.y
        dx = 0; dy = 0; d = 0
      }
      p.x = cx + nx * p.radius
      p.y = cy + ny * p.radius
      const vn = p.vx * nx + p.vy * ny
      if (vn < 0) {
        p.vx -= (1 + CRATE_RESTITUTION) * vn * nx
        p.vy -= (1 + CRATE_RESTITUTION) * vn * ny
        if (-vn > 0.4) emitEvent(w, { kind: 'wall', puck: p, x: cx, y: cy, impact: -vn })
        if (-vn >= CRATE_HIT_MIN) onHit(i, cx, cy, -vn)
        touch(w, p, cx, cy)
      }
    }
  }
}

/** Aim preview against every standing box: distance to the first touch, or null. */
export const castBoxes = (
  list: CrateBox[], alive: (i: number) => boolean, ox: number, oy: number, nx: number, ny: number, radius: number
): number | null => {
  let best: number | null = null
  list.forEach(([cx, cy, w, h], i) => {
    if (!alive(i)) return
    const l = cx - w / 2, r = cx + w / 2, t = cy - h / 2, b = cy + h / 2
    // The box swollen by the puck's radius: its four edges as capsules.
    for (const [ax, ay, bx, by] of [[l, t, r, t], [r, t, r, b], [r, b, l, b], [l, b, l, t]] as const) {
      const d = rayCapsule(ox, oy, nx, ny, ax, ay, bx, by, radius)
      if (d !== null && (best === null || d < best)) best = d
    }
  })
  return best
}

export { closestOnBox }

const onStep = (ctx: MechanicContext<CrateState>, _dt: number): void =>
  collideBoxes(ctx.world, boxes(ctx.params), (i) => ctx.state.hp[i]! > 0, (i, x, y, impact) => hit(ctx, i, x, y, impact))

const castRay = (ctx: MechanicContext<CrateState>, ox: number, oy: number, nx: number, ny: number, radius: number): number | null =>
  castBoxes(boxes(ctx.params), (i) => ctx.state.hp[i]! > 0, ox, oy, nx, ny, radius)

const PLANK = '#c98a4b'
const PLANK_HI = '#e9b878'
const PLANK_LO = '#8a5228'
const INK = '#2b1a10'

export const cratesMechanic = registerMechanic<CrateState>({
  id: 'crates',
  setup(_world, params) {
    const n = boxes(params).length
    const hp = (params as unknown as CrateParams).hp ?? CRATE_HP
    return { hp: Array(n).fill(hp), hitAt: Array(n).fill(-1), brokeAt: Array(n).fill(-1) }
  },
  onStep,
  castRay,
  onBlast(ctx, x, y, r) {
    boxes(ctx.params).forEach((b, i) => {
      const c = closestOnBox(x, y, b)
      if (Math.hypot(x - c.x, y - c.y) < r) {
        ctx.state.hp[i] = Math.min(ctx.state.hp[i]!, 1)
        hit(ctx, i, c.x, c.y, 10)
      }
    })
  },
  overlaps(params, x, y, r) {
    return boxes(params).some((b) => {
      const c = closestOnBox(x, y, b)
      return Math.hypot(x - c.x, y - c.y) < r
    })
  },
  draw(g, ctx, view) {
    const full = (ctx.params as unknown as CrateParams).hp ?? CRATE_HP
    boxes(ctx.params).forEach(([cx, cy, w, h], i) => {
      const hp = ctx.state.hp[i]!
      const x = view.x + cx * view.cell
      const y = view.y + cy * view.cell
      const W = w * view.cell
      const H = h * view.cell
      if (hp <= 0) {
        // Burst: planks fly apart and fade.
        const t = (view.time - ctx.state.brokeAt[i]!) / CRATE_BURST_S
        if (t < 0 || t >= 1) return
        const dust = elementArt('fx/dust')
        const pieces = DEBRIS.map((k) => elementArt(`fx/${k}`))
        if (dust && pieces.every(Boolean)) {
          // Painted: a dust puff, the broken heap for a blink, then splinters,
          // chips and nails thrown out on an easing arc, turning as they go.
          const ease = 1 - (1 - t) * (1 - t)
          g.save()
          g.globalAlpha = (1 - t) * 0.85
          const dw = Math.max(W, H) * (0.9 + ease * 0.8)
          g.drawImage(dust, x - dw / 2, y - dw / 2, dw, dw * (dust.naturalHeight / dust.naturalWidth))
          const heap = elementArt('crate-broken')
          if (heap && t < 0.45) {
            g.globalAlpha = 1 - t / 0.45
            g.drawImage(heap, x - W / 2, y - H / 2, W, H)
          }
          const size = Math.min(W, H)
          DEBRIS.forEach((kind, k) => {
            const img = pieces[k]!
            const a = (k / DEBRIS.length) * Math.PI * 2 + i * 1.7 + (k % 3) * 0.21
            const dist = ease * size * (0.75 + (k % 4) * 0.12)
            const pw = size * DEBRIS_SIZE[kind]
            g.save()
            g.globalAlpha = 1 - t * t
            g.translate(x + Math.cos(a) * dist, y + Math.sin(a) * dist)
            g.rotate(a + t * (k % 2 ? 5 : -4))
            g.drawImage(img, -pw / 2, -pw / 2, pw, pw * (img.naturalHeight / img.naturalWidth))
            g.restore()
          })
          g.restore()
          return
        }
        g.save()
        g.globalAlpha = 1 - t
        g.fillStyle = PLANK
        g.strokeStyle = INK
        g.lineWidth = Math.max(1, W * 0.04)
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + i
          const r = t * W * 0.9
          g.save()
          g.translate(x + Math.cos(a) * r, y + Math.sin(a) * r)
          g.rotate(a + t * 4)
          g.beginPath()
          g.rect(-W * 0.18, -H * 0.06, W * 0.36, H * 0.12)
          g.fill(); g.stroke()
          g.restore()
        }
        g.restore()
        return
      }
      const since = view.time - ctx.state.hitAt[i]!
      const shake = ctx.state.hitAt[i]! >= 0 && since < 0.25 ? Math.sin(since * 70) * (1 - since / 0.25) * W * 0.04 : 0
      g.save()
      g.translate(x + shake, y)
      // Shadow on the board.
      g.fillStyle = 'rgba(0,0,0,0.3)'
      g.beginPath()
      g.roundRect(-W / 2 + W * 0.06, -H / 2 + H * 0.1, W, H, W * 0.06)
      g.fill()
      // The painted crate (ui-todo EL-01): whole, then cracked once it has
      // taken a hit; corners kept on long crates (9-slice).
      // A crate with more than two points shows half-broken on its last one.
      const art = (full > 2 && hp === 1 ? elementArt('crate-half') : null) ?? elementArt(full - hp > 0 ? 'crate-cracked' : 'crate')
      if (art) {
        drawNine(g, art, -W / 2, -H / 2, W, H, 0.2)
        g.restore()
        return
      }
      // Box body: planks with a frame and a cross brace.
      const grad = g.createLinearGradient(0, -H / 2, 0, H / 2)
      grad.addColorStop(0, PLANK_HI)
      grad.addColorStop(0.5, PLANK)
      grad.addColorStop(1, PLANK_LO)
      g.fillStyle = grad
      g.strokeStyle = INK
      g.lineWidth = Math.max(1.5, Math.min(W, H) * 0.06)
      g.beginPath()
      g.roundRect(-W / 2, -H / 2, W, H, Math.min(W, H) * 0.08)
      g.fill()
      g.stroke()
      const f = Math.min(W, H) * 0.14
      g.strokeStyle = 'rgba(43,26,16,0.55)'
      g.lineWidth = Math.max(1, Math.min(W, H) * 0.035)
      g.strokeRect(-W / 2 + f, -H / 2 + f, W - 2 * f, H - 2 * f)
      g.strokeStyle = PLANK_LO
      g.lineWidth = Math.max(1.5, Math.min(W, H) * 0.09)
      g.beginPath()
      g.moveTo(-W / 2 + f, -H / 2 + f); g.lineTo(W / 2 - f, H / 2 - f)
      g.stroke()
      g.strokeStyle = 'rgba(255,230,180,0.35)'
      g.lineWidth = Math.max(1, Math.min(W, H) * 0.03)
      g.beginPath()
      g.moveTo(-W / 2 + f, -H / 2 + f * 0.9); g.lineTo(W / 2 - f, H / 2 - f * 1.1)
      g.stroke()
      // Nails in the corners.
      g.fillStyle = '#d8d2c4'
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        g.beginPath(); g.arc(sx! * (W / 2 - f * 0.55), sy! * (H / 2 - f * 0.55), f * 0.18, 0, Math.PI * 2); g.fill()
      }
      // Damage: a jagged crack per lost point.
      const lost = full - hp
      if (lost > 0) {
        g.strokeStyle = INK
        g.lineWidth = Math.max(1.5, Math.min(W, H) * 0.05)
        g.lineJoin = 'round'
        for (let k = 0; k < lost; k++) {
          const s = k ? -1 : 1
          g.beginPath()
          g.moveTo(s * W * 0.42, -H * 0.38)
          g.lineTo(s * W * 0.12, -H * 0.1)
          g.lineTo(s * W * 0.22, H * 0.05)
          g.lineTo(-s * W * 0.06, H * 0.38)
          g.stroke()
        }
      }
      g.restore()
    })
  }
})
