// King Gummy's minions (#worlds-18, world 4's boss): while the king (unit
// 'king') is on the board, every `every` of HIS turns (default 3) a minion puck of
// his side pops out next to him, on the first free spot around him, the side
// facing the player first. At most `max` minions stand at once (default 3).
// Knock the king off and the spawning stops; his minions stay to be cleared.
// A row of pips over the king counts the turns to the next one: chunky painted
// candy sockets above his painting, drawn over the pieces (owner 21 Dec 2026,
// Image 80: the thin dots hid behind his tiara).
import { registerMechanic } from '../sim/mechanics'
import type { MechanicContext } from '../sim/mechanics'
import { emitEvent, makePuck } from '../sim/world'
import type { World } from '../sim/world'
import { unitType } from '../stages/units'
import type { Puck } from '../types'
import { elementArt } from '../render/elementArt'

export interface SpawnerParams {
  every?: number
  max?: number
}

export interface SpawnerState {
  turns: number
  /** Ids of the minions spawned so far. */
  minions: number[]
}

const every = (params: Record<string, unknown>): number => Math.max(1, (params as SpawnerParams).every ?? 3)
const maxMinions = (params: Record<string, unknown>): number => Math.max(1, (params as SpawnerParams).max ?? 3)

export const kingOf = (w: World): Puck | undefined => w.pucks.find((p) => p.unit === 'king' && p.alive && !p.falling)
export const turnsToSpawn = (s: SpawnerState, params: Record<string, unknown>): number => every(params) - (s.turns % every(params))

/** The first free spot around the king for a puck of radius r, facing `toward` (+1: down the board). */
export const spawnSpot = (w: World, king: Puck, r: number, toward: number): { x: number; y: number } | null => {
  const d = king.radius + r + 0.12
  const margin = r + 0.25
  for (let k = 0; k < 16; k++) {
    // 0, +22.5°, -22.5°, +45°, …: fan out from straight at the player.
    const step = Math.ceil(k / 2) * (k % 2 ? 1 : -1)
    const a = Math.atan2(toward, 0) + step * (Math.PI / 8)
    const x = king.x + Math.cos(a) * d
    const y = king.y + Math.sin(a) * d
    if (x < margin || y < margin || x > w.units - margin || y > w.units - margin) continue
    if (w.pucks.some((q) => q.alive && !q.falling && Math.hypot(q.x - x, q.y - y) < q.radius + r + 0.04)) continue
    if (w.mechanics.some((m) => m.def.overlaps?.(m.params, x, y, r))) continue
    return { x, y }
  }
  return null
}

export const spawnerMechanic = registerMechanic<SpawnerState>({
  id: 'spawner',
  setup: (): SpawnerState => ({ turns: 0, minions: [] }),
  clone: (st) => ({ turns: st.turns, minions: [...st.minions] }),
  onTurnEnd(ctx: MechanicContext<SpawnerState>, shooter) {
    const st = ctx.state
    const w = ctx.world
    const king = kingOf(w)
    if (!king || shooter !== king.owner) return
    st.turns += 1
    if (st.turns % every(ctx.params) !== 0) return
    const standing = st.minions.filter((id) => w.pucks.some((p) => p.id === id && p.alive && !p.falling)).length
    if (standing >= maxMinions(ctx.params)) return
    const r = unitType('normal').radius
    const spot = spawnSpot(w, king, r, king.owner === 'npc' ? 1 : -1)
    if (!spot) return
    const q = makePuck(w, king.owner, spot.x, spot.y, king.skin)
    q.bornAt = w.time
    w.pucks.push(q)
    st.minions.push(q.id)
    emitEvent(w, { kind: 'spawn', puck: q })
  },
  drawOver(g, ctx, view) {
    const king = kingOf(ctx.world)
    if (!king || !ctx.state || king.falling) return
    const left = turnsToSpawn(ctx.state, ctx.params)
    const n = every(ctx.params)
    const x = view.x + king.x * view.cell
    // The king's painting stands ~1.9 radii above his centre (tiara
    // included): the pips ride just over its tip.
    const s = view.cell * 0.19
    const y = view.y + (king.y - king.radius * 1.9) * view.cell - s * 0.8
    const off = elementArt('spawn-pip-off')
    const on = elementArt('spawn-pip-on')
    const ready = elementArt('spawn-pip-ready')
    for (let i = 0; i < n; i++) {
      const px = x + (i - (n - 1) / 2) * s * 2.25
      const lit = i < n - left
      const last = left === 1 && i === n - 1
      const art = lit ? on : last ? (ready ?? on) : off
      if (art && off && on) {
        const pulse = last ? 1 + 0.08 * Math.sin(view.time * 7) : 1
        const d = s * 2 * pulse * (art === ready ? 384 / 340 : 1)
        g.save()
        g.shadowColor = 'rgba(30, 14, 4, 0.55)'
        g.shadowBlur = s * 0.4
        g.shadowOffsetY = s * 0.15
        g.drawImage(art, px - d / 2, y - d / 2, d, d)
        g.restore()
        continue
      }
      g.beginPath()
      g.arc(px, y, s, 0, Math.PI * 2)
      // Filled pips are the turns already counted; the last one pulses.
      const pulse = left === 1 && i === n - 1 ? 0.5 + 0.5 * Math.sin(view.time * 7) : 0
      g.fillStyle = lit ? '#ff6fa8' : `rgba(255, 255, 255, ${0.35 + pulse * 0.5})`
      g.fill()
      g.lineWidth = Math.max(1, view.cell * 0.025)
      g.strokeStyle = 'rgba(43, 26, 16, 0.8)'
      g.stroke()
    }
  }
})
