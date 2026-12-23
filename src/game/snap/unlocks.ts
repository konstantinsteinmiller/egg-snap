/**
 * Menus that arrive one at a time (roadmap #16, owner 21 Dec 2026).
 *
 * A first-time player starts with the board, the stage badge, the mute and
 * the options button, and nothing else. Each menu shows up after the campaign
 * stage that unlocks it is WON, so the player can look at each new button on
 * its own instead of facing every menu at once:
 *
 *   stage 1 won  → the stage map (level selector), the game-mode picker and the special pucks bar (owner
 *                  22 Dec 2026: stage 2 brings two free Bomb Pucks and shows how one upgrades a puck)
 *   stage 2 won  → the rank badge
 *   stage 3 won  → the duel pass (owner 21 Dec 2026)
 *   stage 4 won  → the shop (skins, boards, specials)
 *   stage 6 won  → daily rewards
 *   stage 7 won  → achievements
 *
 * Pure: the scene feeds the stages won so far (`clearedStages`) and gets the
 * answer. The treasure chest by the coins is never gated: it is there from the
 * first match (owner 21 Dec 2026). What is unlocked stays unlocked: a campaign reset keeps the high-water
 * mark (`UNLOCK_MARK_KEY` in the progress `misc` numbers).
 */

export type SnapUnlockId = 'map' | 'modes' | 'specials' | 'rank' | 'pass' | 'shop' | 'daily' | 'achievements'

/** Campaign stages that must be won before each menu shows. */
export const UNLOCK_AFTER: Readonly<Record<SnapUnlockId, number>> = Object.freeze({
  map: 1,
  modes: 1,
  specials: 1,
  rank: 2,
  pass: 3,
  shop: 4,
  daily: 6,
  achievements: 7
})

export const SNAP_UNLOCK_IDS = Object.keys(UNLOCK_AFTER) as SnapUnlockId[]

/** `misc` key: the highest number of stages ever won (survives a campaign reset). */
export const UNLOCK_MARK_KEY = 'unlockCleared'

/** Stages won from the campaign level (level 1 = nothing won yet) and the kept mark. */
export const clearedStages = (level: number, mark = 0): number =>
  Math.max(0, Math.floor(level) - 1, Math.floor(Number.isFinite(mark) ? mark : 0))

export const isUnlocked = (id: SnapUnlockId, cleared: number): boolean => cleared >= UNLOCK_AFTER[id]

/** The menus that a step from `before` to `after` stages won brings in. */
export const newlyUnlocked = (before: number, after: number): SnapUnlockId[] =>
  after <= before ? [] : SNAP_UNLOCK_IDS.filter((id) => !isUnlocked(id, before) && isUnlocked(id, after))
