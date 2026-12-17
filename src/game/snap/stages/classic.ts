// The board the game shipped with: one full back row per side on an 8×8
// board, nothing else. The balance baseline of 17 Dec 2026 was measured here.
import type { StageDef, UnitSpawn } from './types'

/** `count` pucks spread evenly along row `y` of a `units`-wide board. */
export const backRow = (count: number, y: number, units = 8): UnitSpawn[] =>
  Array.from({ length: count }, (_, i) => ({ x: (i + 0.5) * (units / count), y }))

export const classicStage = (perSide = 8): StageDef => ({
  id: perSide === 8 ? 'classic' : `classic-${perSide}`,
  world: 0,
  index: 0,
  units: 8,
  formation: {
    player: backRow(perSide, 7.5),
    npc: backRow(perSide, 0.5)
  },
  mechanics: [],
  ai: { level: 1, profile: 'planner' }
})
