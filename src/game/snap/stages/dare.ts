import { BOARD_UNITS } from '../physics'
import type { StageDef } from './types'

/**
 * The dare's board (owner 27 Dec 2026, hook 9): the stage's own table with one piece each and nothing else on it. The
 * egg's stands off the straight line but never near a wall of pieces: a clean pull always gets it.
 */
export const dareBoard = (stage: StageDef, rng: () => number): StageDef => {
  const u = stage.units ?? BOARD_UNITS, x = u * (0.32 + 0.36 * rng()), side = x > u / 2 ? -1 : 1
  return { ...stage, mechanics: [], formation: { player: [{ x, y: u - 1.4 }], npc: [{ x: Math.min(u - 1.1, Math.max(1.1, x + side * u * (0.14 + 0.2 * rng()))), y: 1.1 + 1.3 * rng() }] } }
}
