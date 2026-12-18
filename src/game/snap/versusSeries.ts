// A local 2-player series (#base-60): best of 3 on one arena. Pure, so the
// scene keeps only a ref to it and the rules are tested on their own.
//
// The two people are P1 and P2. P1 starts at the bottom of the board (the
// engine's 'player' side); "swap sides" moves them to the top. The side that
// did not open the previous match opens the next one (#base-20).
import { openerFor } from './stages/opener'
import type { PuckOwner, SnapResult } from './types'

export type Person = 'p1' | 'p2'

export interface VersusSeries {
  arenaId: string
  bestOf: number
  wins: Record<Person, number>
  /** Matches finished in this series (draws included). */
  played: number
  /** P1 sits at the bottom. */
  p1Bottom: boolean
  /** The last match's winner, null for a draw or before the first match. */
  lastWinner: Person | null
}

export const newSeries = (arenaId: string, p1Bottom = true, bestOf = 3): VersusSeries =>
  ({ arenaId, bestOf, wins: { p1: 0, p2: 0 }, played: 0, p1Bottom, lastWinner: null })

/** Who sits on a board side. */
export const personAt = (s: VersusSeries, side: PuckOwner): Person =>
  (side === 'player') === s.p1Bottom ? 'p1' : 'p2'

/** The board side that opens the next match. */
export const openerSide = (s: VersusSeries): PuckOwner => openerFor('versus', s.played)

/** Record a finished match; `result` is from the bottom side's view, as the engine reports it. */
export const recordMatch = (s: VersusSeries, result: SnapResult): VersusSeries => {
  const winner: Person | null = result === 'draw' ? null : personAt(s, result === 'win' ? 'player' : 'npc')
  const wins = { ...s.wins }
  if (winner) wins[winner] += 1
  return { ...s, wins, played: s.played + 1, lastWinner: winner }
}

const needed = (s: VersusSeries): number => Math.floor(s.bestOf / 2) + 1

/** The series winner once someone has the majority, else null. */
export const seriesWinner = (s: VersusSeries): Person | null =>
  s.wins.p1 >= needed(s) ? 'p1' : s.wins.p2 >= needed(s) ? 'p2' : null

/** Swap seats for the next match (the score stays). */
export const swapSides = (s: VersusSeries): VersusSeries => ({ ...s, p1Bottom: !s.p1Bottom })
