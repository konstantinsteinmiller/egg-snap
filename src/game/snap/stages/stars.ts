// Stars per stage (#base-32): 1 for the win, +1 for winning with enough of
// your own pucks left, +1 for winning in few shots. Pure, so the result card,
// the save, the harness and the tests agree.
import type { StageDef } from './types'

export interface StarInput {
  won: boolean
  /** Own pucks still on the board at the end. */
  pucksLeft: number
  /** Own shots taken this match. */
  shots: number
}

export interface StarBreakdown {
  stars: 0 | 1 | 2 | 3
  win: boolean
  keep: boolean
  quick: boolean
}

export const starsFor = (stage: Pick<StageDef, 'stars'>, r: StarInput): StarBreakdown => {
  if (!r.won) return { stars: 0, win: false, keep: false, quick: false }
  const t = stage.stars
  const keep = !!t && r.pucksLeft >= t.pucksLeft
  const quick = !!t && r.shots <= t.shots
  return { stars: (1 + (keep ? 1 : 0) + (quick ? 1 : 0)) as 1 | 2 | 3, win: true, keep, quick }
}
