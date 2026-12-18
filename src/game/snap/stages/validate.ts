// Stage validator: catches broken stage data before it reaches a player.
// Every stage file is run through it by the stage tests.
import { getMechanic, hasMechanic } from '../sim/mechanics'
import type { StageDef, UnitSpawn } from './types'
import { isUnitType, unitType } from './units'

const EPS = 1e-6

export const validateStage = (s: StageDef): string[] => {
  const errors: string[] = []
  const units = s.units ?? 8
  if (!s.id) errors.push('missing id')
  if (!(units >= 4 && units <= 16)) errors.push(`board size ${units} out of range 4..16`)
  if (!s.formation.player.length) errors.push('player formation is empty')
  if (!s.formation.npc.length) errors.push('npc formation is empty')
  if (!(s.ai.level >= 1)) errors.push(`ai level ${s.ai.level} < 1`)
  if (s.index > 0 && !s.stars) errors.push('campaign stage without star thresholds')
  if (s.stars) {
    if (!(s.stars.pucksLeft >= 1 && s.stars.pucksLeft <= s.formation.player.length)) errors.push(`star pucksLeft ${s.stars.pucksLeft} out of 1..${s.formation.player.length}`)
    if (!(s.stars.shots >= 1)) errors.push(`star shots ${s.stars.shots} < 1`)
  }

  const all: { side: string; i: number; u: UnitSpawn; r: number }[] = []
  for (const side of ['player', 'npc'] as const) {
    s.formation[side].forEach((u, i) => {
      if (u.unit !== undefined && !isUnitType(u.unit)) {
        errors.push(`${side}[${i}] unknown unit "${u.unit}"`)
        return
      }
      const r = unitType(u.unit).radius
      if (!Number.isFinite(u.x) || !Number.isFinite(u.y)) errors.push(`${side}[${i}] has no position`)
      else if (u.x - r < -EPS || u.x + r > units + EPS || u.y - r < -EPS || u.y + r > units + EPS) {
        errors.push(`${side}[${i}] at (${u.x}, ${u.y}) is not fully on the board`)
      }
      all.push({ side, i, u, r })
    })
  }
  for (let a = 0; a < all.length; a++) {
    for (let b = a + 1; b < all.length; b++) {
      const A = all[a]!, B = all[b]!
      if (Math.hypot(A.u.x - B.u.x, A.u.y - B.u.y) < A.r + B.r - EPS) {
        errors.push(`${A.side}[${A.i}] overlaps ${B.side}[${B.i}]`)
      }
    }
  }
  const seen = new Set<string>()
  for (const m of s.mechanics ?? []) {
    if (!hasMechanic(m.id)) errors.push(`unknown mechanic "${m.id}"`)
    if (seen.has(m.id)) errors.push(`mechanic "${m.id}" listed twice`)
    seen.add(m.id)
    const def = getMechanic(m.id)
    for (const A of all) {
      if (def?.overlaps?.(m.params ?? {}, A.u.x, A.u.y, A.r)) errors.push(`${A.side}[${A.i}] overlaps ${m.id}`)
    }
  }
  return errors
}
