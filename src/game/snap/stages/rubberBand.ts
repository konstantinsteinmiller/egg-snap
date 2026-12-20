// Rubber-banding after campaign losses (owner 2026-12-20): some stages get
// frustratingly hard, which is fine as such, but a losing run should loosen
// its grip.
//
//   1 loss in a row   the player opens the next match, and the egg aims with
//                     ~5 % error (its shots land sideways by about 5 % of the
//                     distance they travel, so it wins fewer of them)
//   2+ in a row       the player opens, the egg aims with ~12 % error and
//                     mostly (80 %) swings at full power, so a miss often
//                     sends its own puck off the far edge
//
// A win ends the run; a draw leaves it as it is. Only the campaign counts
// (versus play is two people). The run is kept in the snap save
// (`SnapProgress.lossStreak`), so a reload does not re-roll it.

import type { NpcHandicap } from '../sim/ai/types'
import type { PuckOwner } from '../types'

export interface RubberBand {
  /** The side that opens: the player whenever a loss is behind them. */
  opener: PuckOwner
  handicap: NpcHandicap | null
}

export const HANDICAP_ONE_LOSS: NpcHandicap = { aimError: 0.05, fullPower: 0 }
export const HANDICAP_TWO_LOSSES: NpcHandicap = { aimError: 0.12, fullPower: 0.8 }

/** The next campaign match after `lossStreak` losses in a row. */
export const rubberBand = (lossStreak: number, opener: PuckOwner): RubberBand => {
  if (lossStreak >= 2) return { opener: 'player', handicap: HANDICAP_TWO_LOSSES }
  if (lossStreak === 1) return { opener: 'player', handicap: HANDICAP_ONE_LOSS }
  return { opener, handicap: null }
}

/** The run after a result. */
export const nextLossStreak = (lossStreak: number, result: 'win' | 'lose' | 'draw'): number =>
  result === 'win' ? 0 : result === 'lose' ? lossStreak + 1 : lossStreak
