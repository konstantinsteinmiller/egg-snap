/**
 * First-timer relief (owner 22 Dec 2026, roadmap #rec-1..#rec-6): what the first campaign stages cost a beginner, in
 * ONE place. The stages say what the board holds; this says how much slack a player who has not won much yet gets.
 *
 * The Poki playtest videos of 0.1.2 (#playtest-recordings-readout) showed both players tapping pucks for 10-20 s
 * instead of pulling, firing short tugs that ended the turn, and losing stage 1 while still learning, then leaving on
 * the result card. The answers:
 *
 *   - stage 1 until it is first won: the egg THROWS the match (`NpcHandicap.throwing`, sim/ai/planner.ts): it never
 *     takes a player puck, knocks its own off by "accident" (recoils first) to stay behind the player, and throws
 *     its last one too once the player's own misses have left them two; and the own-loss guard covers every shot
 *     of the match, not just the first two (still never more than two refusals in a row, the #base-82 soft-lock).
 *     Measured 22 Dec 2026, 120 seeds, stage 1 won as tuned → thrown: a fumbler (rough aim, weak) 2 % → 100 %,
 *     random shots 5 → 99 %, a hard-pulling wild beginner 8 → 100 %, straight shots 75 → 100 %, the lookahead
 *     94 → 100 %. Stage 2 on is the game as tuned (the floor, tests/snap/onboarding.test.ts)
 *   - the first three stages, until stage 3 is won: a tap on a puck without a pull answers at once (the pull-back hand
 *     at that puck, then the lesson from it); a tap on an egg's puck answers with the ✕ and the lesson from one of the
 *     player's own; a pull weaker than `minPower` is not a shot but the same answer as a tap
 *   - the result card while stage 3 is not won yet: no stage-map button (a loss offers only the rematch), and a win
 *     goes on to the next stage by itself after a short count (any press on the card keeps it)
 *
 * Gated on campaign stages WON (`clearedStages`, unlocks.ts), the high-water mark a campaign reset keeps, which the
 * portal's save mirror carries to a returning player's new device: a player who has won stage 3 once never sees any
 * of it again. Versus, hot seat and online matches get none of it.
 */

/** Stages that must be won before the relief is gone (the result card's map button returns with it). */
export const ONBOARDING_STAGES = 3
/** The stage whose egg throws the match until the player first wins it. */
export const THROWN_STAGE = 'w1-1'
/** The weakest pull that still fires on the first stages (share of full power): the 0.1.2 players' short tugs were
 *  about 0.12 and ended their turn with a dribble. */
export const ONBOARDING_MIN_POWER = 0.2
/** How long a won result card counts before it goes on to the next stage by itself (ms, after the card arms). */
export const AUTO_NEXT_MS = 4000

export interface OnboardingRelief {
  /** The egg throws the match (sim/ai/types.ts `NpcHandicap.throwing`). */
  throwing: boolean
  /** The own-loss guard covers every shot of the match. */
  guardAllShots: boolean
  /** A tap (or a too-weak pull) on a puck answers with the pull-back hand and the lesson. */
  tapLesson: boolean
  /** Pulls below this share of full power do not fire (0 = any pull past the puck's rim fires). */
  minPower: number
}

const NONE: OnboardingRelief = Object.freeze({ throwing: false, guardAllShots: false, tapLesson: false, minPower: 0 })

/** The relief for a match of `stageId` by a player who has won `cleared` campaign stages. */
export const onboardingRelief = (stageId: string, cleared: number, campaign: boolean): OnboardingRelief => {
  if (!campaign || !(cleared < ONBOARDING_STAGES)) return NONE
  const thrown = stageId === THROWN_STAGE && cleared === 0
  return { throwing: thrown, guardAllShots: thrown, tapLesson: true, minPower: ONBOARDING_MIN_POWER }
}

/** The result card shows the stage-map button (owner 22 Dec 2026: not on the first three stages' cards). */
export const resultShowsMap = (cleared: number): boolean => cleared >= ONBOARDING_STAGES

/** A won result card goes on by itself: the stage just won is one of the first three (`cleared` counts it). */
export const resultAutoNext = (cleared: number, campaign: boolean): boolean => campaign && cleared <= ONBOARDING_STAGES
