// Snap economy (#base-40): match coins, pass XP and the first-win gift, in one
// pure place so the scene, the tests and the economy simulation agree.
//
// Targets (simulated in tests/snap/economy.test.ts, report: `pnpm economy`):
//   • the first shop purchase is reachable by match 3 (two wins and a loss)
//   • nothing in the shop is out of reach: a median player owns the whole
//     catalogue within world 1's replay rounds
import type { SnapResult } from './types'

export const COINS = {
  winBase: 45,
  /** Later stages pay a little more. */
  perStage: 5,
  /** Each replay round of world 1 (a tougher NPC) pays more. */
  perLap: 10,
  perKnockOff: 4,
  /** Only stars above the stage's best pay, so replays cannot farm them. */
  perNewStar: 20,
  draw: 20,
  loseBase: 8,
  losePerKnockOff: 2
} as const

export interface MatchSummary {
  result: SnapResult
  knockedOff: number
  /** Campaign stage number, 1-based (0 outside the campaign). */
  stageIndex: number
  lap: number
  /** Stars gained over the stage's previous best. */
  newStars: number
  /** Multi-kill bonuses earned in the match (#base-41), paid whatever the result. */
  multiBonus?: number
  /** Given up by the white flag: no loss base, so surrender → rematch can't farm coins. */
  surrendered?: boolean
}

/** Multi-kills (#base-41): enemies one shot knocks off → its callout tier. */
export type MultiKill = 'double' | 'triple' | 'mega'
export const multiKillOf = (kills: number): MultiKill | null =>
  kills >= 4 ? 'mega' : kills === 3 ? 'triple' : kills === 2 ? 'double' : null
/** The bonus a shot earns for its tier (the best tier it reached, not a sum). */
export const MULTI_KILL_BONUS: Record<MultiKill, number> = { double: 10, triple: 25, mega: 50 }
export const multiKillBonus = (kills: number): number => {
  const k = multiKillOf(kills)
  return k ? MULTI_KILL_BONUS[k] : 0
}

export const matchCoins = (m: MatchSummary): number => Math.max(0, m.multiBonus ?? 0) + baseCoins(m)

const baseCoins = (m: MatchSummary): number => {
  if (m.result === 'win') {
    return COINS.winBase + COINS.perStage * Math.max(0, m.stageIndex) + COINS.perLap * Math.max(0, m.lap)
      + COINS.perKnockOff * m.knockedOff + COINS.perNewStar * Math.max(0, m.newStars)
  }
  if (m.result === 'draw') return COINS.draw
  return (m.surrendered ? 0 : COINS.loseBase) + COINS.losePerKnockOff * m.knockedOff
}

/** Pass XP (#base-36): per win, per enemy knocked off, per star of the match. */
export const SNAP_XP = { win: 10, knockOff: 1, star: 5 } as const

export const matchXp = (m: { result: SnapResult; knockedOff: number; stars: number }): number =>
  (m.result === 'win' ? SNAP_XP.win + SNAP_XP.star * Math.max(0, m.stars) : 0) + SNAP_XP.knockOff * Math.max(0, m.knockedOff)

/** The egg skin the first win gives away (#base-39): the Frog, good all year (it was Santa's Elf until 27 Dec 2026).
 *  It goes straight into the shop's Eggs tab; nobody is asked and it is never put on by itself (owner 27 Dec 2026). */
export const FIRST_WIN_GIFT = 'egg-frog'
