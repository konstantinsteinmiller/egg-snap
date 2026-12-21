// Thin ice (#worlds-10 "Thin Ice", world 3 "Frozen Pond"): tiles of thin ice
// that crack the first time a sliding puck crosses onto them and break into
// open water once they have been crossed twice. The break happens when that
// shot has come to rest (the between-turn move), so the puck that made the
// second crossing is not dropped mid-slide, but whatever RESTS on the tile
// then goes in. Open water swallows any puck afterwards, like a hole: the aim
// guide ends there as a fall. Pucks that start the match on a tile have not
// crossed it.
import { drawNine, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { emitEvent } from '../sim/world'

/** A tile: centre (x, y) and full size (w, h), board units. */
export type IceTile = [number, number, number, number]

export interface ThinIceParams {
  tiles: IceTile[]
  /** Crossings a tile takes before it breaks (default 2). */
  crossings?: number
}

export interface ThinIceState {
  crossed: number[]
  /** Sim time of the last crack and of the break, -1 never. */
  crackAt: number[]
  brokeAt: number[]
  /** Tile each puck's centre was over at the last step (-1 none), by puck id. */
  inside: Record<number, number>
}

export const THIN_ICE_CROSSINGS = 2
/** Break animation (s): the slab shatters, then water shows. */
export const THIN_ICE_BREAK_S = 0.5

const tiles = (params: Record<string, unknown>): IceTile[] => ((params as unknown as ThinIceParams).tiles ?? [])
const limit = (params: Record<string, unknown>): number => (params as unknown as ThinIceParams).crossings ?? THIN_ICE_CROSSINGS

const tileAt = (list: IceTile[], x: number, y: number): number =>
  list.findIndex(([cx, cy, w, h]) => Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2)

/** Ray from (ox, oy) along (nx, ny) to where a point first enters box b, or null. */
export const rayBox = (ox: number, oy: number, nx: number, ny: number, [cx, cy, w, h]: IceTile): number | null => {
  let t0 = -Infinity
  let t1 = Infinity
  for (const [o, n, lo, hi] of [[ox, nx, cx - w / 2, cx + w / 2], [oy, ny, cy - h / 2, cy + h / 2]] as const) {
    if (Math.abs(n) < 1e-12) { if (o < lo || o > hi) return null; continue }
    let a = (lo - o) / n
    let b = (hi - o) / n
    if (a > b) [a, b] = [b, a]
    t0 = Math.max(t0, a)
    t1 = Math.min(t1, b)
  }
  if (t1 < Math.max(0, t0)) return null
  return t0 > 0 ? t0 : 0
}

const sink = (ctx: MechanicContext<ThinIceState>, i: number): void => {
  const w = ctx.world
  const [cx, cy, tw, th] = tiles(ctx.params)[i]!
  for (const p of w.pucks) {
    if (!p.alive || p.falling) continue
    if (Math.abs(p.x - cx) > tw / 2 || Math.abs(p.y - cy) > th / 2) continue
    p.falling = true
    p.holed = true
    p.fallT = 0
    // Sink where it is, drifting a little towards the middle of the water.
    p.fallDirX = (cx - p.x) * 0.8
    p.fallDirY = (cy - p.y) * 0.8
    p.vx = 0
    p.vy = 0
    p.spinVel = (w.rng() - 0.5) * 20
    emitEvent(w, { kind: 'fall', puck: p, x: p.x, y: p.y })
  }
}

export const thinIceMechanic = registerMechanic<ThinIceState>({
  id: 'thinIce',
  fallsInto: true,
  setup(world, params) {
    const list = tiles(params)
    const inside: Record<number, number> = {}
    for (const p of world.pucks) inside[p.id] = tileAt(list, p.x, p.y)
    return { crossed: list.map(() => 0), crackAt: list.map(() => -1), brokeAt: list.map(() => -1), inside }
  },
  onStep(ctx) {
    const w = ctx.world
    const list = tiles(ctx.params)
    const s = ctx.state
    for (const p of w.pucks) {
      if (!p.alive || p.falling) continue
      const i = tileAt(list, p.x, p.y)
      if (i >= 0 && s.brokeAt[i]! >= 0) { sink(ctx, i); s.inside[p.id] = -1; continue }
      const was = s.inside[p.id] ?? -1
      if (i !== was && i >= 0 && (p.vx !== 0 || p.vy !== 0)) {
        s.crossed[i]! += 1
        s.crackAt[i] = w.time
        emitEvent(w, { kind: 'ice', x: list[i]![0], y: list[i]![1], what: 'crack' })
      }
      s.inside[p.id] = i
    }
  },
  turnMotion(ctx) {
    const s = ctx.state
    let broke = false
    tiles(ctx.params).forEach(([cx, cy], i) => {
      if (s.brokeAt[i]! >= 0 || s.crossed[i]! < limit(ctx.params)) return
      s.brokeAt[i] = ctx.world.time
      broke = true
      emitEvent(ctx.world, { kind: 'ice', x: cx, y: cy, what: 'break' })
      sink(ctx, i)
    })
    return broke
  },
  castRay(ctx, ox, oy, nx, ny) {
    let best: number | null = null
    tiles(ctx.params).forEach((t, i) => {
      if (ctx.state.brokeAt[i]! < 0) return
      const d = rayBox(ox, oy, nx, ny, t)
      if (d !== null && d > 0 && (best === null || d < best)) best = d
    })
    return best
  },
  draw(g, ctx, view) {
    const full = limit(ctx.params)
    tiles(ctx.params).forEach(([cx, cy, w, h], i) => {
      const x = view.x + cx * view.cell
      const y = view.y + cy * view.cell
      const W = w * view.cell
      const H = h * view.cell
      const s = ctx.state
      const inset = view.cell * 0.04
      g.save()
      if (s.brokeAt[i]! >= 0) {
        const t = view.time - s.brokeAt[i]!
        const waterArt = elementArt('fx/open-water')
        if (waterArt) {
          // The painted hole in the ice (owner 21 Dec 2026, FX-06): dark water in a
          // jagged ice rim, a painted ripple drifting out, painted shards flying
          // out to the rim in the break.
          const fly = Math.min(1, t / THIN_ICE_BREAK_S)
          const grow = 0.86 + 0.14 * fly
          g.drawImage(waterArt, x - (W / 2) * grow, y - (H / 2) * grow, W * grow, H * grow)
          const ripple = elementArt('fx/ripple')
          if (ripple) {
            for (let k = 0; k < 2; k++) {
              const ph = ((view.time * 0.5 + k * 0.5 + i * 0.3) % 1)
              const rw = W * (0.25 + ph * 0.45)
              g.globalAlpha = (1 - ph) * 0.8
              g.drawImage(ripple, x - rw / 2, y - rw / 4, rw, rw / 2)
            }
            g.globalAlpha = 1
          }
          const shard = fly < 1 ? elementArt('fx/ice-shard') : null
          if (shard) {
            g.globalAlpha = 1 - fly
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2 + i
              const px = x + Math.cos(a) * (W / 2) * (0.3 + 0.9 * fly)
              const py = y + Math.sin(a) * (H / 2) * (0.3 + 0.9 * fly)
              const r = view.cell * 0.2
              g.save(); g.translate(px, py); g.rotate(a + fly * 3)
              g.drawImage(shard, -r / 2, -r / 2, r, r)
              g.restore()
            }
            g.globalAlpha = 1
          }
          g.restore()
          return
        }
        // Open water: deep blue with a slow ripple, a ring of ice shards.
        const water = g.createRadialGradient(x, y, view.cell * 0.05, x, y, Math.max(W, H) * 0.7)
        water.addColorStop(0, '#0b2a44')
        water.addColorStop(1, '#174b70')
        g.fillStyle = water
        g.beginPath()
        g.roundRect(x - W / 2 + inset, y - H / 2 + inset, W - inset * 2, H - inset * 2, view.cell * 0.12)
        g.fill()
        g.strokeStyle = 'rgba(200, 236, 255, 0.35)'
        g.lineWidth = Math.max(1, view.cell * 0.03)
        for (let k = 0; k < 2; k++) {
          const ph = ((view.time * 0.5 + k * 0.5 + i * 0.3) % 1)
          g.globalAlpha = 1 - ph
          g.beginPath(); g.ellipse(x, y, W * 0.12 + ph * W * 0.3, H * 0.08 + ph * H * 0.22, 0, 0, Math.PI * 2); g.stroke()
        }
        g.globalAlpha = 1
        // Shards: in the break, they fly out and settle on the rim.
        const fly = Math.min(1, t / THIN_ICE_BREAK_S)
        g.fillStyle = 'rgba(225, 244, 255, 0.92)'
        g.strokeStyle = 'rgba(43, 26, 16, 0.6)'
        g.lineWidth = Math.max(1, view.cell * 0.025)
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + i
          const rx = (W / 2 - inset) * (0.4 + 0.6 * fly)
          const ry = (H / 2 - inset) * (0.4 + 0.6 * fly)
          const px = x + Math.cos(a) * rx
          const py = y + Math.sin(a) * ry
          const r = view.cell * 0.09
          g.beginPath()
          g.moveTo(px + Math.cos(a) * r, py + Math.sin(a) * r)
          g.lineTo(px + Math.cos(a + 2.2) * r * 0.8, py + Math.sin(a + 2.2) * r * 0.8)
          g.lineTo(px + Math.cos(a - 2.2) * r * 0.8, py + Math.sin(a - 2.2) * r * 0.8)
          g.closePath(); g.fill(); g.stroke()
        }
        g.restore()
        return
      }
      // Intact: a pale, see-through slab with a frosted rim.
      const since = view.time - s.crackAt[i]!
      const jolt = s.crackAt[i]! >= 0 && since < 0.2 ? Math.sin(since * 80) * (1 - since / 0.2) * view.cell * 0.025 : 0
      g.translate(jolt, 0)
      // The painted ice tile (EL-02): clear, then cracked once crossed.
      const art = elementArt(s.crossed[i]! > 0 ? 'thin-ice-cracked' : 'thin-ice')
      if (art) {
        drawNine(g, art, x - W / 2 + inset, y - H / 2 + inset, W - inset * 2, H - inset * 2, 0.16)
        g.restore()
        return
      }
      const slab = g.createLinearGradient(x - W / 2, y - H / 2, x + W / 2, y + H / 2)
      // Opaque enough that light and dark squares underneath read as one kind of tile.
      slab.addColorStop(0, 'rgba(236, 248, 255, 0.9)')
      slab.addColorStop(1, 'rgba(176, 218, 240, 0.86)')
      g.fillStyle = slab
      g.beginPath()
      g.roundRect(x - W / 2 + inset, y - H / 2 + inset, W - inset * 2, H - inset * 2, view.cell * 0.1)
      g.fill()
      g.strokeStyle = 'rgba(255, 255, 255, 0.9)'
      g.lineWidth = Math.max(1, view.cell * 0.04)
      g.stroke()
      // Cracks: one star of cracks per crossing; the last one before it breaks is red-edged.
      const crossed = s.crossed[i]!
      for (let k = 0; k < crossed; k++) {
        const ox = x + (k ? -1 : 1) * W * 0.12
        const oy = y + (k ? 1 : -1) * H * 0.1
        g.strokeStyle = k === full - 1 || crossed >= full - 1 ? 'rgba(30, 60, 90, 0.95)' : 'rgba(40, 80, 110, 0.75)'
        g.lineWidth = Math.max(1, view.cell * 0.035)
        g.lineJoin = 'round'
        for (let r = 0; r < 4; r++) {
          const a = r * 1.65 + k * 0.8 + i
          g.beginPath()
          g.moveTo(ox, oy)
          g.lineTo(ox + Math.cos(a) * W * 0.18, oy + Math.sin(a) * H * 0.18)
          g.lineTo(ox + Math.cos(a + 0.4) * W * 0.36, oy + Math.sin(a + 0.4) * H * 0.36)
          g.stroke()
        }
      }
      g.restore()
    })
  }
})
