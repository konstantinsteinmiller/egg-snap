// Ice and snow (#worlds-8 "Black Ice", #worlds-9 "Snowdrift", world 3
// "Frozen Pond"): patches of floor with their own friction. Black ice lets a
// puck glide on (a third of the board's friction), snow eats its speed (eight
// times it). Nothing else changes: a puck crosses a patch, it does not bounce
// off it. The sim applies the patch's friction to every puck whose centre is
// over it (`friction` hook); the aim guide integrates it along the path, so
// the stop marker lands where the puck really stops.
import { drawNine, elementArt } from '../render/elementArt'
import { paintButter } from '../render/places'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'

/** A patch: centre (x, y) and full size (w, h), board units; drawn as a rounded slab. */
export type Patch = [number, number, number, number]

export interface PatchParams {
  patches: Patch[]
  /** Friction multiplier over a patch (default: ice 0.32, snow 3). */
  friction?: number
  /** What it looks like: ice (default), a melting pat of butter, or the rink's own floor (nothing more is drawn). */
  look?: 'butter' | 'rink'
}

export const ICE_FRICTION = 0.32
/** Snow must really kill momentum: a drift 1 unit deep eats ~12 of a full
 *  shot's 27 units/s (at 3x a full shot crossed it almost untouched). */
export const SNOW_FRICTION = 8

const patches = (params: Record<string, unknown>): Patch[] => ((params as unknown as PatchParams).patches ?? [])

export const insidePatch = ([cx, cy, w, h]: Patch, x: number, y: number): boolean =>
  Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2

const frictionFor = (fallback: number) => (ctx: MechanicContext, x: number, y: number): number => {
  for (const p of patches(ctx.params)) if (insidePatch(p, x, y)) return (ctx.params as unknown as PatchParams).friction ?? fallback
  return 1
}

/** A deterministic wobble so the patch edges look natural, not ruled. */
const wobble = (i: number, k: number): number => Math.sin(i * 12.9898 + k * 78.233) * 0.5 + 0.5

const outline = (g: CanvasRenderingContext2D, x: number, y: number, W: number, H: number, seed: number, rough: number): void => {
  // A rounded rectangle whose sides bulge a little: a frozen puddle, a drift.
  const r = Math.min(W, H) * 0.32
  const n = 7
  g.beginPath()
  const pts: [number, number][] = []
  const side = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number, k: number): void => {
    for (let i = 0; i < n; i++) {
      const t = i / n
      const b = Math.sin(t * Math.PI) * (wobble(seed, k * 10 + i) - 0.35) * rough
      pts.push([ax + (bx - ax) * t + nx * b, ay + (by - ay) * t + ny * b])
    }
  }
  const l = x - W / 2 + r, R = x + W / 2 - r, t = y - H / 2 + r, B = y + H / 2 - r
  side(l, y - H / 2, R, y - H / 2, 0, -1, 1)
  for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i / 4) * (Math.PI / 2); pts.push([R + Math.cos(a) * r, t + Math.sin(a) * r]) }
  side(x + W / 2, t, x + W / 2, B, 1, 0, 2)
  for (let i = 0; i < 4; i++) { const a = (i / 4) * (Math.PI / 2); pts.push([R + Math.cos(a) * r, B + Math.sin(a) * r]) }
  side(R, y + H / 2, l, y + H / 2, 0, 1, 3)
  for (let i = 0; i < 4; i++) { const a = Math.PI / 2 + (i / 4) * (Math.PI / 2); pts.push([l + Math.cos(a) * r, B + Math.sin(a) * r]) }
  side(x - W / 2, B, x - W / 2, t, -1, 0, 4)
  for (let i = 0; i < 4; i++) { const a = Math.PI + (i / 4) * (Math.PI / 2); pts.push([l + Math.cos(a) * r, t + Math.sin(a) * r]) }
  g.moveTo(pts[0]![0], pts[0]![1])
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1]!
    const b = pts[i % pts.length]!
    g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
  }
  g.closePath()
}


export const iceMechanic = registerMechanic({
  id: 'ice',
  friction: frictionFor(ICE_FRICTION),
  draw(g, ctx, view) {
    const look = (ctx.params as unknown as PatchParams).look
    if (look === 'rink') return
    if (look === 'butter') { for (const [cx, cy, w, h] of patches(ctx.params)) paintButter(g, view.x + cx * view.cell, view.y + cy * view.cell, w * view.cell, h * view.cell); return }
    patches(ctx.params).forEach(([cx, cy, w, h], i) => {
      const x = view.x + cx * view.cell
      const y = view.y + cy * view.cell
      const W = w * view.cell
      const H = h * view.cell
      g.save()
      // The painted black-ice patch (EL-02), with the drawn shine sweeping over it.
      const art = elementArt('ice')
      if (art) {
        g.globalAlpha = 0.92
        drawNine(g, art, x - W / 2, y - H / 2, W, H, 0.2)
        g.globalAlpha = 1
        g.beginPath(); g.roundRect(x - W / 2, y - H / 2, W, H, Math.min(W, H) * 0.12); g.clip()
        const t = ((view.time * 0.18 + i * 0.37) % 1.6) - 0.3
        const sx = x - W / 2 + t * W
        const shine = g.createLinearGradient(sx - view.cell * 0.5, 0, sx + view.cell * 0.5, 0)
        shine.addColorStop(0, 'rgba(255,255,255,0)')
        shine.addColorStop(0.5, 'rgba(255,255,255,0.22)')
        shine.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = shine
        g.fillRect(x - W / 2, y - H / 2, W, H)
        g.restore()
        return
      }
      outline(g, x, y, W, H, i + 1, view.cell * 0.12)
      // Dark, glassy ice: the board shows through, deep blue at the edges.
      const body = g.createLinearGradient(x - W / 2, y - H / 2, x + W / 2, y + H / 2)
      body.addColorStop(0, 'rgba(160, 214, 240, 0.72)')
      body.addColorStop(0.5, 'rgba(70, 134, 184, 0.62)')
      body.addColorStop(1, 'rgba(36, 82, 132, 0.72)')
      g.fillStyle = body
      g.fill()
      g.strokeStyle = 'rgba(235, 250, 255, 0.85)'
      g.lineWidth = Math.max(1.5, view.cell * 0.05)
      g.stroke()
      g.clip()
      // Long glints, all at the same slant: it is slick.
      g.strokeStyle = 'rgba(255, 255, 255, 0.5)'
      g.lineCap = 'round'
      const n = Math.max(2, Math.round((W + H) / view.cell))
      for (let k = 0; k < n; k++) {
        const ox = x - W / 2 + (k + 0.5) * ((W + H) / n) - H * 0.4
        const len = view.cell * (0.35 + wobble(i, k) * 0.5)
        g.lineWidth = Math.max(1, view.cell * (0.03 + wobble(k, i) * 0.03))
        g.beginPath()
        g.moveTo(ox, y + H * 0.25)
        g.lineTo(ox + len, y + H * 0.25 - len)
        g.stroke()
      }
      // A slow shine sweeping across.
      const t = ((view.time * 0.18 + i * 0.37) % 1.6) - 0.3
      const sx = x - W / 2 + t * W
      const shine = g.createLinearGradient(sx - view.cell * 0.5, 0, sx + view.cell * 0.5, 0)
      shine.addColorStop(0, 'rgba(255,255,255,0)')
      shine.addColorStop(0.5, 'rgba(255,255,255,0.22)')
      shine.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = shine
      g.fillRect(x - W / 2, y - H / 2, W, H)
      g.restore()
    })
  }
})

export const snowMechanic = registerMechanic({
  id: 'snow',
  friction: frictionFor(SNOW_FRICTION),
  draw(g, ctx, view) {
    patches(ctx.params).forEach(([cx, cy, w, h], i) => {
      const x = view.x + cx * view.cell
      const y = view.y + cy * view.cell
      const W = w * view.cell
      const H = h * view.cell
      g.save()
      const art = elementArt('snow')
      if (art) {
        g.fillStyle = 'rgba(40, 50, 70, 0.2)'
        g.beginPath(); g.roundRect(x - W / 2 + view.cell * 0.05, y - H / 2 + view.cell * 0.08, W, H, Math.min(W, H) * 0.2); g.fill()
        drawNine(g, art, x - W / 2, y - H / 2, W, H, 0.22)
        g.restore()
        return
      }
      // A soft drift: shadow, then a heaped white body with blue-grey shading.
      g.fillStyle = 'rgba(40, 50, 70, 0.22)'
      outline(g, x + view.cell * 0.05, y + view.cell * 0.08, W, H, i + 7, view.cell * 0.2)
      g.fill()
      outline(g, x, y, W, H, i + 7, view.cell * 0.2)
      const body = g.createRadialGradient(x - W * 0.15, y - H * 0.2, Math.min(W, H) * 0.1, x, y, Math.max(W, H) * 0.7)
      body.addColorStop(0, '#ffffff')
      body.addColorStop(0.6, '#eef4fa')
      body.addColorStop(1, '#b9c9dc')
      g.fillStyle = body
      g.fill()
      g.strokeStyle = 'rgba(43, 26, 16, 0.55)'
      g.lineWidth = Math.max(1.2, view.cell * 0.035)
      g.stroke()
      g.clip()
      // Lumps and a sparkle or two: thick, soft snow.
      for (let k = 0; k < 6; k++) {
        const lx = x - W / 2 + wobble(i, k) * W
        const ly = y - H / 2 + wobble(k, i + 3) * H
        const R = view.cell * (0.16 + wobble(i + k, 2) * 0.14)
        g.fillStyle = 'rgba(150, 172, 200, 0.28)'
        g.beginPath(); g.arc(lx + R * 0.25, ly + R * 0.3, R, 0, Math.PI * 2); g.fill()
        g.fillStyle = 'rgba(255, 255, 255, 0.9)'
        g.beginPath(); g.arc(lx, ly, R * 0.9, 0, Math.PI * 2); g.fill()
      }
      g.fillStyle = 'rgba(255,255,255,0.95)'
      for (let k = 0; k < 4; k++) {
        const tw = 0.5 + 0.5 * Math.sin(view.time * 2.4 + k * 1.7 + i)
        if (tw < 0.6) continue
        const sx = x - W / 2 + wobble(i + 11, k) * W
        const sy = y - H / 2 + wobble(k + 5, i) * H
        const s = view.cell * 0.05 * tw
        g.fillRect(sx - s, sy - s * 0.25, s * 2, s * 0.5)
        g.fillRect(sx - s * 0.25, sy - s, s * 0.5, s * 2)
      }
      g.restore()
    })
  }
})
