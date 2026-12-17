// The old aim-scoring NPC (old-tech-root useSnapGame.ts): it scores every
// own-puck → enemy-puck line by edge alignment, edge closeness and blockers,
// then shoots the best line with level-scaled aim noise. It never simulates,
// so it cannot see walls, bumpers or bombs. Kept as the 'legacy' profile so
// the balance harness can reproduce the 17 Dec 2026 baseline (77/60 %).

import { MAX_LAUNCH_SPEED } from '../../physics'
import type { PuckOwner } from '../../types'
import { triNoise } from '../rng'
import { livingOnBoard, nearestEdge } from '../world'
import type { World } from '../world'
import type { Brain, Shot } from './types'

export const legacyShot = (world: World, side: PuckOwner, level: number): Shot | null => {
  const mine = livingOnBoard(world, side)
  const foes = livingOnBoard(world, side === 'npc' ? 'player' : 'npc')
  if (!mine.length || !foes.length) return null
  let best: { id: number; dx: number; dy: number; power: number; score: number } | null = null
  for (const P of mine) {
    for (const E of foes) {
      const dx = E.x - P.x
      const dy = E.y - P.y
      const distPE = Math.hypot(dx, dy) || 0.001
      const dirX = dx / distPE
      const dirY = dy / distPE
      const edge = nearestEdge(E.x, E.y, world.units)
      const alignment = dirX * edge.nx + dirY * edge.ny
      const edgeCloseness = 1 - Math.min(edge.dist / 4, 1)
      let blocked = 0
      for (const O of world.pucks) {
        if (!O.alive || O.falling || O === P || O === E) continue
        const ox = O.x - P.x
        const oy = O.y - P.y
        const proj = ox * dirX + oy * dirY
        if (proj <= 0 || proj >= distPE) continue
        if (Math.abs(ox * dirY - oy * dirX) < P.radius + O.radius) blocked += 0.6
      }
      const score = alignment + edgeCloseness * 1.4 - blocked - distPE * 0.03
      const power = Math.max(0.4, Math.min(0.95, 0.42 + distPE * 0.055 + edgeCloseness * 0.22))
      if (!best || score > best.score) best = { id: P.id, dx: dirX, dy: dirY, power, score }
    }
  }
  if (!best) return null
  const errAmt = 0.32 / Math.sqrt(Math.max(1, level))
  const ang = Math.atan2(best.dy, best.dx) + triNoise(world.rng) * errAmt
  const power = Math.max(0.35, Math.min(1, best.power + triNoise(world.rng) * 0.12))
  const speed = power * MAX_LAUNCH_SPEED
  return { puckId: best.id, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed }
}

export const legacyBrain = (): Brain => ({
  begin: () => {},
  work: () => {},
  decide: legacyShot
})
