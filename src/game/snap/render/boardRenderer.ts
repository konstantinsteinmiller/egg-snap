// The board canvas, drawn as ordered layers:
//   board    → frame, squares, rim vignette
//   elements → each stage mechanic's `draw` hook (walls, bumpers, …)
//   units    → resting pucks, then falling ones on top
//   vfx      → dust, rings, sparks
//   aim      → the old in-canvas pull indicator, until #base-11 moves aiming
//              into a DOM/SVG overlay (lessons are DOM already)
// Draws in CSS px: the caller has applied the devicePixelRatio transform.
// Reads the sim, never changes it.

import type { BoardRect, Puck } from '../types'
import { getBoardSkin, getPuckSkin } from '../cosmetics'
import { ctxOf } from '../sim/mechanics'
import type { World } from '../sim/world'
import type { Vfx } from './vfx'

export interface BoardScene {
  rect: BoardRect
  /** Board side in units (8 for the classic board). */
  units: number
  world: World | null
  vfx: Vfx
  boardSkin: string
  /** Seconds, for pulses. */
  time: number
  /** The drag lesson's puck (board units), or null. */
  hint: { x: number; y: number } | null
  /** The puck being pulled, or -1. */
  selectedId: number
  /** Pull point (board units) and power 0..1 while dragging. */
  drag: { x: number; y: number; power: number } | null
}

type Layer = (ctx: CanvasRenderingContext2D, s: BoardScene) => void

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

const toPx = (s: BoardScene, ux: number, uy: number): { x: number; y: number } => ({
  x: s.rect.x + ux * s.rect.cell,
  y: s.rect.y + uy * s.rect.cell
})

const drawBoard: Layer = (ctx, s) => {
  const skin = getBoardSkin(s.boardSkin)
  const { x, y, size, cell } = s.rect
  const units = s.units
  const pad = cell * 0.32
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = cell * 0.45
  ctx.shadowOffsetY = cell * 0.15
  const fg = ctx.createLinearGradient(x, y - pad, x, y + size + pad)
  fg.addColorStop(0, skin.frameLight)
  fg.addColorStop(1, skin.frame)
  ctx.fillStyle = fg
  roundRect(ctx, x - pad, y - pad, size + pad * 2, size + pad * 2, pad * 0.8)
  ctx.fill()
  ctx.restore()

  for (let r = 0; r < units; r++) {
    for (let c = 0; c < units; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? skin.light : skin.dark
      ctx.fillRect(x + c * cell, y + r * cell, cell + 0.5, cell + 0.5)
    }
  }
  if (s.boardSkin === 'neon') {
    ctx.strokeStyle = 'rgba(10,200,230,0.5)'
    ctx.lineWidth = Math.max(1, cell * 0.03)
    for (let i = 0; i <= units; i++) {
      ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell, y + size); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(x, y + i * cell); ctx.lineTo(x + size, y + i * cell); ctx.stroke()
    }
  }
  // Edge vignette sells the drop at the rim.
  for (const horizontal of [false, true]) {
    const g = horizontal ? ctx.createLinearGradient(x, y, x + size, y) : ctx.createLinearGradient(x, y, x, y + size)
    g.addColorStop(0, 'rgba(0,0,0,0.28)')
    g.addColorStop(0.12, 'rgba(0,0,0,0)')
    g.addColorStop(0.88, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.28)')
    ctx.fillStyle = g
    ctx.fillRect(x, y, size, size)
  }
}

const drawElements: Layer = (ctx, s) => {
  const w = s.world
  if (!w) return
  const view = { x: s.rect.x, y: s.rect.y, cell: s.rect.cell, units: s.units, time: s.time }
  for (const m of w.mechanics) {
    if (!m.def.draw) continue
    ctx.save()
    m.def.draw(ctx, ctxOf(w, m), view)
    ctx.restore()
  }
}

const drawPuck = (ctx: CanvasRenderingContext2D, s: BoardScene, p: Puck): void => {
  const { cell } = s.rect
  const c = toPx(s, p.x, p.y)
  const skin = getPuckSkin(p.skin)
  const pal = p.owner === 'player' ? skin.player : skin.npc
  const r = p.radius * cell
  let scale = 1
  let alpha = 1
  let dropY = 0
  if (p.falling) {
    scale = 1 - p.fallT * 0.8
    alpha = 1 - p.fallT
    dropY = p.fallT * p.fallT * cell * 3.2
  }
  if (scale <= 0.02 || alpha <= 0) return

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(c.x, c.y + dropY)
  ctx.scale(scale, scale)
  if (!p.falling) {
    ctx.save()
    ctx.globalAlpha = alpha * 0.3
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.ellipse(r * 0.12, r * 0.34, r * 0.95, r * 0.55, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const hinted = s.hint && !p.falling && p.owner === 'player' && p.x === s.hint.x && p.y === s.hint.y
  if (p.id === s.selectedId || hinted) {
    const pulse = 1 + Math.sin(s.time * 6) * 0.12
    ctx.save()
    ctx.globalAlpha = alpha * 0.5
    ctx.strokeStyle = pal.glow
    ctx.lineWidth = r * 0.14
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.25 * pulse, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  const g = ctx.createRadialGradient(-r * 0.32, -r * 0.36, r * 0.12, 0, 0, r * 1.05)
  g.addColorStop(0, pal.light)
  g.addColorStop(0.5, pal.base)
  g.addColorStop(1, pal.dark)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = pal.ring
  ctx.lineWidth = r * 0.12
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2)
  ctx.stroke()
  ctx.save()
  ctx.rotate(p.spin)
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  ctx.lineWidth = r * 0.06
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  ctx.fillStyle = 'rgba(255,255,255,0.4)'
  ctx.beginPath()
  ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.34, r * 0.22, -0.5, 0, Math.PI * 2)
  ctx.fill()
  if (p.special !== 'normal') {
    ctx.strokeStyle = p.special === 'glue' ? '#7cd66b' : p.special === 'bomb' ? '#ff7a3c' : '#6bb8ff'
    ctx.globalAlpha = alpha * 0.7
    ctx.lineWidth = r * 0.1
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

const drawUnits: Layer = (ctx, s) => {
  const pucks = s.world?.pucks
  if (!pucks) return
  for (const p of pucks) if (p.alive && !p.falling) drawPuck(ctx, s, p)
  for (const p of pucks) if (p.alive && p.falling) drawPuck(ctx, s, p)
}

const drawVfx: Layer = (ctx, s) => {
  const { cell } = s.rect
  const { dust, rings, sparks } = s.vfx
  ctx.save()
  ctx.fillStyle = '#cfc4ad'
  for (const d of dust) {
    const c = toPx(s, d.x, d.y)
    ctx.globalAlpha = Math.max(0, d.life / d.max) * 0.5
    ctx.beginPath()
    ctx.arc(c.x, c.y, d.r * cell, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.lineWidth = cell * 0.06
  for (const r of rings) {
    const c = toPx(s, r.x, r.y)
    ctx.globalAlpha = Math.max(0, r.life / 0.4) * 0.6
    ctx.strokeStyle = r.color
    ctx.beginPath()
    ctx.arc(c.x, c.y, r.r * cell, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (const sp of sparks) {
    const c = toPx(s, sp.x, sp.y)
    ctx.globalAlpha = Math.max(0, sp.life / sp.max)
    ctx.fillStyle = sp.color
    ctx.beginPath()
    ctx.arc(c.x, c.y, sp.size * cell, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** The old in-canvas pull indicator (replaced by the DOM/SVG overlay in #base-11..14). */
const drawAim: Layer = (ctx, s) => {
  if (!s.drag || !s.world) return
  const p = s.world.pucks.find((q) => q.id === s.selectedId)
  if (!p) return
  const pc = toPx(s, p.x, p.y)
  const cur = toPx(s, s.drag.x, s.drag.y)
  const r = p.radius * s.rect.cell
  const pullDx = cur.x - pc.x
  const pullDy = cur.y - pc.y
  const pullMag = Math.hypot(pullDx, pullDy)
  const inCancel = pullMag < r
  ctx.save()
  ctx.strokeStyle = `rgba(255,80,80,${inCancel ? 0.7 : 0.25})`
  ctx.lineWidth = inCancel ? 3 : 1.5
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.arc(pc.x, pc.y, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  if (inCancel) {
    const k = r * 0.4
    ctx.strokeStyle = 'rgba(255,80,80,0.85)'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(pc.x - k, pc.y - k); ctx.lineTo(pc.x + k, pc.y + k)
    ctx.moveTo(pc.x + k, pc.y - k); ctx.lineTo(pc.x - k, pc.y + k)
    ctx.stroke()
  }
  ctx.restore()
  if (pullMag < 3) return
  const ratio = s.drag.power
  ctx.save()
  ctx.strokeStyle = 'rgba(255,190,40,0.5)'
  ctx.lineWidth = 2
  ctx.setLineDash([6, 5])
  ctx.beginPath()
  ctx.moveTo(pc.x, pc.y)
  ctx.lineTo(cur.x, cur.y)
  ctx.stroke()
  ctx.setLineDash([])
  const nx = -pullDx / pullMag
  const ny = -pullDy / pullMag
  const rayLen = s.rect.cell * (1.2 + ratio * 5)
  ctx.strokeStyle = `rgba(255,255,255,${0.25 + ratio * 0.3})`
  ctx.lineWidth = 2
  ctx.setLineDash([3, 7])
  ctx.beginPath()
  ctx.moveTo(pc.x + nx * r, pc.y + ny * r)
  ctx.lineTo(pc.x + nx * rayLen, pc.y + ny * rayLen)
  ctx.stroke()
  ctx.setLineDash([])
  const arrowLen = r * (1.1 + ratio * 2.2)
  const ex = pc.x + nx * arrowLen
  const ey = pc.y + ny * arrowLen
  const col = `rgb(${Math.floor(255 * ratio)},${Math.floor(220 * (1 - ratio * 0.6))},40)`
  ctx.strokeStyle = col
  ctx.fillStyle = col
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(pc.x, pc.y)
  ctx.lineTo(ex, ey)
  ctx.stroke()
  const head = r * 0.5
  const ang = Math.atan2(ny, nx)
  ctx.beginPath()
  ctx.moveTo(ex + nx * head, ey + ny * head)
  ctx.lineTo(ex + Math.cos(ang + 2.5) * head, ey + Math.sin(ang + 2.5) * head)
  ctx.lineTo(ex + Math.cos(ang - 2.5) * head, ey + Math.sin(ang - 2.5) * head)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export const BOARD_LAYERS = ['board', 'elements', 'units', 'vfx', 'aim'] as const
export type BoardLayerId = (typeof BOARD_LAYERS)[number]

const LAYER_FNS: Record<BoardLayerId, Layer> = {
  board: drawBoard,
  elements: drawElements,
  units: drawUnits,
  vfx: drawVfx,
  aim: drawAim
}

/** Draw one frame into a W×H CSS-px canvas. `skip` leaves layers out (tests, video). */
export const renderBoard = (ctx: CanvasRenderingContext2D, W: number, H: number, s: BoardScene, skip?: ReadonlySet<BoardLayerId>): void => {
  ctx.clearRect(0, 0, W, H)
  for (const id of BOARD_LAYERS) if (!skip?.has(id)) LAYER_FNS[id](ctx, s)
}
