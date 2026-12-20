// The Frost Queen's ice wall (#worlds-12, world 3 boss): a row of ice blocks
// across the board that break like crates (a hit harder than CRATE_HIT_MIN
// costs a point, a blast breaks them) and GROW BACK: every `every` turns
// (shots of either side) each broken block re-freezes, unless a puck sits
// where it would stand. The wall shuts the lanes the player just opened, so
// the fight is: break a gap, shoot through it before it closes.
//
// Telegraph: a broken block leaves a frosted outline that fills one pip per
// turn, so the player sees when it comes back.
import { drawBar, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { emitEvent } from '../sim/world'
import { castBoxes, closestOnBox, collideBoxes } from './crates'
import type { CrateBox } from './crates'

export interface IceWallParams {
  blocks: CrateBox[]
  /** Hits a block takes (default 1). */
  hp?: number
  /** Turns between two regrowths (default 3). */
  every?: number
}

export interface IceWallState {
  hp: number[]
  hitAt: number[]
  brokeAt: number[]
  grewAt: number[]
  /** Turns (settled shots) since the match began. */
  turns: number
}

export const ICE_WALL_HP = 1
export const ICE_WALL_EVERY = 3
/** Grow-back animation (s). */
export const ICE_GROW_S = 0.45

const blocks = (params: Record<string, unknown>): CrateBox[] => ((params as unknown as IceWallParams).blocks ?? [])
const fullHp = (params: Record<string, unknown>): number => (params as unknown as IceWallParams).hp ?? ICE_WALL_HP
const every = (params: Record<string, unknown>): number => Math.max(1, (params as unknown as IceWallParams).every ?? ICE_WALL_EVERY)

/** Turns until the next regrowth (1..every). */
export const turnsToRegrow = (s: IceWallState, params: Record<string, unknown>): number => every(params) - (s.turns % every(params))

const breakBlock = (ctx: MechanicContext<IceWallState>, i: number, x: number, y: number, impact: number): void => {
  const s = ctx.state
  if (s.hp[i]! <= 0) return
  s.hp[i]! -= 1
  s.hitAt[i] = ctx.world.time
  const broken = s.hp[i]! <= 0
  if (broken) s.brokeAt[i] = ctx.world.time
  emitEvent(ctx.world, { kind: 'crate', x, y, impact, broken })
}

export const iceWallMechanic = registerMechanic<IceWallState>({
  id: 'iceWall',
  setup(_world, params) {
    const n = blocks(params).length
    return { hp: Array(n).fill(fullHp(params)), hitAt: Array(n).fill(-1), brokeAt: Array(n).fill(-1), grewAt: Array(n).fill(-1), turns: 0 }
  },
  onStep(ctx) {
    collideBoxes(ctx.world, blocks(ctx.params), (i) => ctx.state.hp[i]! > 0, (i, x, y, impact) => breakBlock(ctx, i, x, y, impact))
  },
  castRay(ctx, ox, oy, nx, ny, radius) {
    return castBoxes(blocks(ctx.params), (i) => ctx.state.hp[i]! > 0, ox, oy, nx, ny, radius)
  },
  onBlast(ctx, x, y, r) {
    blocks(ctx.params).forEach((b, i) => {
      const c = closestOnBox(x, y, b)
      if (Math.hypot(x - c.x, y - c.y) < r) {
        ctx.state.hp[i] = Math.min(ctx.state.hp[i]!, 1)
        breakBlock(ctx, i, c.x, c.y, 10)
      }
    })
  },
  onTurnEnd(ctx) {
    const s = ctx.state
    s.turns += 1
    if (s.turns % every(ctx.params) !== 0) return
    const w = ctx.world
    blocks(ctx.params).forEach((b, i) => {
      if (s.hp[i]! > 0) return
      // Never freeze over a puck: that block waits for the next regrowth.
      const blocked = w.pucks.some((p) => {
        if (!p.alive || p.falling) return false
        const c = closestOnBox(p.x, p.y, b)
        return Math.hypot(p.x - c.x, p.y - c.y) < p.radius
      })
      if (blocked) return
      s.hp[i] = fullHp(ctx.params)
      s.grewAt[i] = w.time
      emitEvent(w, { kind: 'ice', x: b[0], y: b[1], what: 'regrow' })
    })
  },
  overlaps(params, x, y, r) {
    return blocks(params).some((b) => {
      const c = closestOnBox(x, y, b)
      return Math.hypot(x - c.x, y - c.y) < r
    })
  },
  draw(g, ctx, view) {
    const s = ctx.state
    const full = fullHp(ctx.params)
    const n = every(ctx.params)
    const done = n - turnsToRegrow(s, ctx.params)
    blocks(ctx.params).forEach(([cx, cy, w, h], i) => {
      const x = view.x + cx * view.cell
      const y = view.y + cy * view.cell
      const W = w * view.cell
      const H = h * view.cell
      const r = Math.min(W, H) * 0.18
      g.save()
      if (s.hp[i]! <= 0) {
        const t = (view.time - s.brokeAt[i]!) / 0.4
        if (t >= 0 && t < 1) {
          // Shatter: shards burst outward and fade.
          g.globalAlpha = 1 - t
          g.fillStyle = '#dff3ff'
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2 + i
            const d = t * Math.max(W, H) * 0.8
            g.beginPath()
            g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
            g.lineTo(x + Math.cos(a + 0.35) * (d + view.cell * 0.18), y + Math.sin(a + 0.35) * (d + view.cell * 0.18))
            g.lineTo(x + Math.cos(a - 0.35) * (d + view.cell * 0.14), y + Math.sin(a - 0.35) * (d + view.cell * 0.14))
            g.closePath(); g.fill()
          }
          g.globalAlpha = 1
        }
        // The frost ghost: it comes back, and the pips say when.
        g.setLineDash([view.cell * 0.12, view.cell * 0.08])
        g.lineDashOffset = -view.time * view.cell * 0.3
        g.strokeStyle = `rgba(210, 240, 255, ${0.35 + 0.5 * (done / n)})`
        g.lineWidth = Math.max(1.2, view.cell * 0.04)
        g.beginPath(); g.roundRect(x - W / 2, y - H / 2, W, H, r); g.stroke()
        g.setLineDash([])
        g.fillStyle = `rgba(200, 235, 255, ${0.08 + 0.22 * (done / n)})`
        g.fill()
        const pr = Math.min(view.cell * 0.07, W / (n * 3.2))
        for (let k = 0; k < n; k++) {
          const px = x + (k - (n - 1) / 2) * pr * 3
          g.beginPath(); g.arc(px, y, pr, 0, Math.PI * 2)
          g.fillStyle = k < done ? '#e8f7ff' : 'rgba(30, 70, 110, 0.55)'
          g.fill()
          g.strokeStyle = 'rgba(20, 40, 70, 0.8)'
          g.lineWidth = Math.max(1, pr * 0.35)
          g.stroke()
        }
        g.restore()
        return
      }
      const grow = s.grewAt[i]! >= 0 ? Math.min(1, (view.time - s.grewAt[i]!) / ICE_GROW_S) : 1
      const since = view.time - s.hitAt[i]!
      const shake = s.hitAt[i]! >= 0 && since < 0.25 ? Math.sin(since * 70) * (1 - since / 0.25) * W * 0.03 : 0
      g.translate(x + shake, y)
      g.scale(1, 0.25 + 0.75 * (1 - (1 - grow) ** 3))
      // Shadow, a cold translucent body, a bright top rim and inner facets.
      g.fillStyle = 'rgba(10, 30, 60, 0.28)'
      g.beginPath(); g.roundRect(-W / 2 + W * 0.04, -H / 2 + H * 0.12, W, H, r); g.fill()
      // The painted ice-block wall (EL-02), along its long side.
      const art = elementArt('ice-wall')
      if (art) {
        if (H > W) g.rotate(Math.PI / 2)
        const long = Math.max(W, H)
        const thick = Math.min(W, H)
        g.translate(-long / 2, 0)
        drawBar(g, art, long, thick * 1.12, 0.45)
        g.restore()
        return
      }
      const body = g.createLinearGradient(0, -H / 2, 0, H / 2)
      body.addColorStop(0, 'rgba(236, 250, 255, 0.95)')
      body.addColorStop(0.45, 'rgba(150, 210, 240, 0.9)')
      body.addColorStop(1, 'rgba(70, 140, 196, 0.92)')
      g.fillStyle = body
      g.strokeStyle = '#2b1a10'
      g.lineWidth = Math.max(1.5, Math.min(W, H) * 0.06)
      g.beginPath(); g.roundRect(-W / 2, -H / 2, W, H, r); g.fill(); g.stroke()
      g.strokeStyle = 'rgba(255, 255, 255, 0.75)'
      g.lineWidth = Math.max(1, Math.min(W, H) * 0.05)
      g.beginPath(); g.moveTo(-W / 2 + r, -H / 2 + H * 0.2); g.lineTo(W / 2 - r, -H / 2 + H * 0.2); g.stroke()
      g.strokeStyle = 'rgba(255, 255, 255, 0.35)'
      g.lineWidth = Math.max(1, Math.min(W, H) * 0.035)
      g.beginPath()
      g.moveTo(-W * 0.25, -H * 0.3); g.lineTo(-W * 0.05, H * 0.3)
      g.moveTo(W * 0.12, -H * 0.3); g.lineTo(W * 0.3, H * 0.25)
      g.stroke()
      const lost = full - s.hp[i]!
      if (lost > 0) {
        g.strokeStyle = 'rgba(20, 50, 90, 0.9)'
        g.lineWidth = Math.max(1.2, Math.min(W, H) * 0.05)
        g.beginPath(); g.moveTo(-W * 0.3, -H * 0.35); g.lineTo(-W * 0.05, 0); g.lineTo(W * 0.2, -H * 0.1); g.lineTo(W * 0.32, H * 0.35); g.stroke()
      }
      g.restore()
    })
  }
})
