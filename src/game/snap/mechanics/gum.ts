// Gum drops (#worlds-14 "Gumdrops", world 4 "Candy Factory"): round sticky
// patches that stop a puck dead. They are a friction patch like the ice and
// snow of world 3 (`friction` hook), only far stronger: forty times the
// board's friction stops a full-power puck within half a unit of the edge
// it crossed, so a drop catches a shot, and a puck resting on one is hard to
// shift. A puck grazing the rim slows and slides on. The aim guide integrates
// the friction along the path, so its stop marker lands on the drop.
import { drawRound, elementArt } from '../render/elementArt'
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'

/** A drop: centre (x, y) and radius, board units. */
export type Drop = [number, number, number]

export interface GumParams {
  drops: Drop[]
  /** Friction multiplier over a drop (default GUM_FRICTION). */
  friction?: number
}

export interface GumState {
  /** Sim time a moving puck last landed in each drop (its wobble). */
  hitAt: number[]
  /** Ids of the pucks inside each drop last step. */
  inside: number[][]
}

export const GUM_FRICTION = 40

const drops = (params: Record<string, unknown>): Drop[] => ((params as unknown as GumParams).drops ?? [])

export const insideDrop = ([cx, cy, r]: Drop, x: number, y: number): boolean => (x - cx) ** 2 + (y - cy) ** 2 <= r * r

const FLAVOURS = ['strawberry', 'lime', 'orange', 'grape'] as const
const COLORS: [string, string, string][] = [
  ['#ff8fb8', '#e2457f', '#9c1f4f'], // strawberry
  ['#b8f07a', '#6fbf2f', '#3c7a16'], // lime
  ['#ffc46b', '#f08a1c', '#a2520a'], // orange
  ['#c9a2ff', '#8a55e0', '#55289a'] // grape
]

export const gumMechanic = registerMechanic<GumState>({
  id: 'gum',
  setup: (_world, params): GumState => ({ hitAt: drops(params).map(() => -9), inside: drops(params).map(() => []) }),
  clone: (st) => ({ hitAt: [...st.hitAt], inside: st.inside.map((l) => [...l]) }),
  friction(ctx: MechanicContext<GumState>, x, y) {
    for (const d of drops(ctx.params)) if (insideDrop(d, x, y)) return (ctx.params as unknown as GumParams).friction ?? GUM_FRICTION
    return 1
  },
  onStep(ctx) {
    const st = ctx.state
    drops(ctx.params).forEach((d, i) => {
      const now: number[] = []
      for (const p of ctx.world.pucks) {
        if (!p.alive || p.falling || !insideDrop(d, p.x, p.y)) continue
        now.push(p.id)
        // A moving puck landing in it makes the drop wobble.
        if (!st.inside[i]!.includes(p.id) && Math.hypot(p.vx, p.vy) > 1.2) st.hitAt[i] = ctx.world.time
      }
      st.inside[i] = now
    })
  },
  draw(g, ctx, view) {
    const st = ctx.state
    drops(ctx.params).forEach(([cx, cy, r], i) => {
      const [hi, mid, lo] = COLORS[i % COLORS.length]!
      const x = view.x + cx * view.cell
      const y = view.y + cy * view.cell
      const R = r * view.cell
      // A landing squashes the drop and lets it wobble back.
      const since = view.time - (st?.hitAt[i] ?? -9)
      const wob = since >= 0 && since < 0.7 ? Math.sin(since * 26) * Math.exp(-since * 5.5) * 0.09 : 0
      const sx = 1 + wob
      const sy = 1 - wob
      g.save()
      g.translate(x, y)
      g.scale(sx, sy)
      // The painted gumdrop (EL-02/03) in the drop's flavour.
      const art = elementArt(`gum-${FLAVOURS[i % FLAVOURS.length]}`)
      if (art) {
        g.beginPath()
        g.arc(R * 0.05, R * 0.08, R * 1.02, 0, Math.PI * 2)
        g.fillStyle = 'rgba(60, 20, 30, 0.22)'
        g.fill()
        drawRound(g, art, 0, 0, R * 2.06)
        g.restore()
        return
      }
      // Shadow ring, then the jelly body: light from the top left.
      g.beginPath()
      g.arc(R * 0.05, R * 0.08, R * 1.02, 0, Math.PI * 2)
      g.fillStyle = 'rgba(60, 20, 30, 0.22)'
      g.fill()
      const body = g.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R)
      body.addColorStop(0, hi)
      body.addColorStop(0.55, mid)
      body.addColorStop(1, lo)
      g.beginPath()
      g.arc(0, 0, R, 0, Math.PI * 2)
      g.fillStyle = body
      g.globalAlpha = 0.86
      g.fill()
      g.globalAlpha = 1
      g.lineWidth = Math.max(1.5, view.cell * 0.045)
      g.strokeStyle = 'rgba(43, 26, 16, 0.75)'
      g.stroke()
      // Sugar crystals, fixed per drop, glinting in turn.
      for (let k = 0; k < 9; k++) {
        const a = k * 2.399 + i
        const rr = R * (0.25 + ((k * 37 + i * 11) % 10) / 15)
        if (rr > R * 0.86) continue
        const px = Math.cos(a) * rr
        const py = Math.sin(a) * rr
        const tw = 0.45 + 0.55 * Math.max(0, Math.sin(view.time * 2.2 + k * 1.7 + i))
        g.fillStyle = `rgba(255, 255, 255, ${0.35 + tw * 0.45})`
        const s = Math.max(1, view.cell * 0.045)
        g.fillRect(px - s / 2, py - s / 2, s, s)
      }
      // A glossy highlight.
      g.beginPath()
      g.ellipse(-R * 0.36, -R * 0.42, R * 0.32, R * 0.17, -0.6, 0, Math.PI * 2)
      g.fillStyle = 'rgba(255, 255, 255, 0.55)'
      g.fill()
      g.restore()
    })
  }
})
