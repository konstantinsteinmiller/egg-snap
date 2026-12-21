// Conveyor belts (#worlds-5, "Conveyor"): strips that carry resting pucks.
// During a shot a belt is plain board. When the shot has come to rest, every
// puck whose centre is on a belt rides it CONVEYOR_STEP units along its
// direction over CONVEYOR_MOVE_S (the match waits for it, then the turn
// passes). A belt that runs to the board edge carries pucks off it, so a puck
// left on a belt is a puck in danger, for both sides. A stuck glue puck holds
// fast (#base-45). Carried pucks bump the pucks in their way like any slow puck.
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { isAnchored } from '../physics'
import { drawBar, elementArt } from '../render/elementArt'

/** A belt from (x1, y1) to (x2, y2): it carries towards (x2, y2). */
export type Belt = [number, number, number, number]

export interface ConveyorParams {
  belts: Belt[]
  /** Strip width (units, default 1). */
  width?: number
  /** How far a puck rides per turn (units, default CONVEYOR_STEP). */
  step?: number
}

export interface ConveyorState {
  /** Seconds into the current move, or -1 while the belts stand. */
  t: number
  /** Belt travel so far (units), for the moving chevrons. */
  travel: number
}

export const CONVEYOR_STEP = 1
export const CONVEYOR_MOVE_S = 0.7
export const CONVEYOR_WIDTH = 1

const belts = (params: Record<string, unknown>): Belt[] => ((params as unknown as ConveyorParams).belts ?? [])
const widthOf = (params: Record<string, unknown>): number => (params as unknown as ConveyorParams).width ?? CONVEYOR_WIDTH
const stepOf = (params: Record<string, unknown>): number => (params as unknown as ConveyorParams).step ?? CONVEYOR_STEP

/** The belt under (x, y), as its unit direction, or null. */
export const beltAt = (params: Record<string, unknown>, x: number, y: number): { ux: number; uy: number } | null => {
  const half = widthOf(params) / 2
  for (const [ax, ay, bx, by] of belts(params)) {
    const ex = bx - ax, ey = by - ay
    const len = Math.hypot(ex, ey)
    if (len < 1e-9) continue
    const ux = ex / len, uy = ey / len
    const along = (x - ax) * ux + (y - ay) * uy
    const across = -(x - ax) * uy + (y - ay) * ux
    if (along >= 0 && along <= len && Math.abs(across) <= half) return { ux, uy }
  }
  return null
}

const onStep = (ctx: MechanicContext<ConveyorState>, dt: number): void => {
  const s = ctx.state
  if (s.t < 0) return
  const speed = stepOf(ctx.params) / CONVEYOR_MOVE_S
  s.t += dt
  s.travel += speed * dt
  const running = s.t < CONVEYOR_MOVE_S
  for (const p of ctx.world.pucks) {
    if (!p.alive || p.falling || isAnchored(p)) continue
    const b = beltAt(ctx.params, p.x, p.y)
    if (!b) continue
    if (running) {
      // The belt sets the pace: a riding puck moves with it, friction or not.
      p.vx = b.ux * speed
      p.vy = b.uy * speed
    } else {
      p.vx = 0
      p.vy = 0
    }
  }
  if (!running) s.t = -1
}

export const conveyorMechanic = registerMechanic<ConveyorState>({
  id: 'conveyor',
  setup: () => ({ t: -1, travel: 0 }),
  onStep,
  turnMotion(ctx) {
    const riders = ctx.world.pucks.some((p) => p.alive && !p.falling && !isAnchored(p) && beltAt(ctx.params, p.x, p.y))
    if (!riders) return false
    ctx.state.t = 0
    return true
  },
  busy: (ctx) => ctx.state.t >= 0,
  draw(g, ctx, view) {
    const W = widthOf(ctx.params) * view.cell
    const travel = ctx.state.travel
    for (const [ax, ay, bx, by] of belts(ctx.params)) {
      const x1 = view.x + ax * view.cell
      const y1 = view.y + ay * view.cell
      const x2 = view.x + bx * view.cell
      const y2 = view.y + by * view.cell
      const len = Math.hypot(x2 - x1, y2 - y1)
      g.save()
      g.translate(x1, y1)
      g.rotate(Math.atan2(y2 - y1, x2 - x1))
      // Rubber strip in a steel frame: the painted plain belt (EL-04) when it ships.
      g.fillStyle = 'rgba(0,0,0,0.28)'
      g.fillRect(W * 0.05, -W / 2 + W * 0.08, len, W)
      const beltArt = elementArt('belt')
      if (beltArt) drawBar(g, beltArt, len, W * 1.08, 0.45)
      else {
        const grad = g.createLinearGradient(0, -W / 2, 0, W / 2)
        grad.addColorStop(0, '#4a4440')
        grad.addColorStop(0.5, '#2e2a27')
        grad.addColorStop(1, '#1f1c1a')
        g.fillStyle = grad
        g.fillRect(0, -W / 2, len, W)
        g.strokeStyle = '#2b1a10'
        g.lineWidth = Math.max(1.5, W * 0.05)
        g.strokeRect(0, -W / 2, len, W)
        g.fillStyle = '#9aa0a6'
        g.fillRect(0, -W / 2, len, W * 0.09)
        g.fillRect(0, W / 2 - W * 0.09, len, W * 0.09)
      }
      // Chevrons that move with the belt: they show which way it carries.
      g.save()
      g.beginPath()
      g.rect(0, -W / 2 + W * 0.1, len, W * 0.8)
      g.clip()
      // painted amber arrows riding the belt (owner 21 Dec 2026, FX-08)
      const beltArrow = elementArt('fx/belt-arrow')
      if (beltArrow) {
        const gap = view.cell * 0.55
        const off = ((travel * view.cell) % gap + gap) % gap
        const aw = W * 0.5
        for (let s = -gap + off; s < len + gap; s += gap) g.drawImage(beltArrow, s - aw / 2, -aw * 0.43, aw, aw * 0.85)
        g.restore()
        g.restore()
        continue
      }
      g.strokeStyle = '#f2b23a'
      g.lineWidth = Math.max(2, W * 0.11)
      g.lineJoin = 'round'
      g.lineCap = 'round'
      const gap = view.cell * 0.55
      const off = ((travel * view.cell) % gap + gap) % gap
      for (let s = -gap + off; s < len + gap; s += gap) {
        g.beginPath()
        g.moveTo(s - W * 0.16, -W * 0.24)
        g.lineTo(s + W * 0.08, 0)
        g.lineTo(s - W * 0.16, W * 0.24)
        g.stroke()
      }
      g.restore()
      g.restore()
    }
  }
})
