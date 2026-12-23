// Rubber-banding after campaign losses (owner 2026-12-20): some stages get
// frustratingly hard, which is fine as such, but a losing run should loosen
// its grip. Stronger since 22 Dec 2026 (owner: "stronger rubber banding the more
// the player loses in a row"): the slack grows with every loss up to the fifth.
//
//   1 loss in a row   the player opens the next match, and the egg aims with
//                     ~6 % more error (its shots land sideways by about 6 % of
//                     the distance they travel) and swings at full power a third
//                     of the time, so a miss often sends its own puck off
//   2 in a row        +12 % error, full power 80 % of the time
//   3 in a row        +20 %, 85 %
//   4 in a row        +30 %, 90 %
//   5+ in a row       +42 %, 95 %
//
// On a stage that is eased for everyone (stages/ease.ts) the run's slack is
// ADDED to the stage's own (`bandOver`), so it loosens there too. A win ends the
// run; a draw leaves it as it is. Only the campaign counts (versus play is two
// people). The run is kept in the snap save (`SnapProgress.lossStreak`), so a
// reload does not re-roll it.

import type { NpcHandicap } from '../sim/ai/types'
import type { PuckOwner } from '../types'

export interface RubberBand {
  /** The side that opens: the player whenever a loss is behind them. */
  opener: PuckOwner
  handicap: NpcHandicap | null
}

/** The slack after 1, 2, 3, 4 and 5+ losses in a row. */
export const RUBBER_BAND_STEPS: readonly NpcHandicap[] = Object.freeze([
  { aimError: 0.06, fullPower: 0.3 },
  { aimError: 0.12, fullPower: 0.8 },
  { aimError: 0.2, fullPower: 0.85 },
  { aimError: 0.3, fullPower: 0.9 },
  { aimError: 0.42, fullPower: 0.95 }
])
export const HANDICAP_ONE_LOSS: NpcHandicap = RUBBER_BAND_STEPS[0]!
export const HANDICAP_TWO_LOSSES: NpcHandicap = RUBBER_BAND_STEPS[1]!

/** The next campaign match after `lossStreak` losses in a row. */
export const rubberBand = (lossStreak: number, opener: PuckOwner): RubberBand => {
  if (lossStreak <= 0) return { opener, handicap: null }
  return { opener: 'player', handicap: RUBBER_BAND_STEPS[Math.min(lossStreak, RUBBER_BAND_STEPS.length) - 1]! }
}

/** The run after a result. */
export const nextLossStreak = (lossStreak: number, result: 'win' | 'lose' | 'draw'): number =>
  result === 'win' ? 0 : result === 'lose' ? lossStreak + 1 : lossStreak
