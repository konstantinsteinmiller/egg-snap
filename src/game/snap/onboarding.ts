import type { NpcHandicap } from './sim/ai/types'
import { ghostShowFor } from './stages/ghostShow'
import type { GhostShowShot } from './stages/ghostShow'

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
 *     94 → 100 %. From stage 2 on the egg does not throw (the floor, tests/snap/onboarding.test.ts)
 *   - stages 2-5, until stage 5 is won (#rec-9, #Event-Analysis): the egg plays from the first try with a per-stage
 *     slack (`SOFT_EGG`: a wider aim, mostly full power, like the rubber band after losses). The 0.1.4 Player Fit
 *     Test (549 players) lost 40-50 % of the first tries of stages 2-5 and half its players between stage 3 and 4.
 *     Measured 22 Dec 2026, 20 seeds, first try as tuned → relieved, for a player who copies the lesson hand every
 *     other shot (±12°, ±20 % power): stage 2 25 → 80 %, stage 3 35 → 60 %, stage 4 30 → 70 %, stage 5 0 → 48 %
 *     (#rec-16, 40 seeds; bots are poor at the boss; real players won 52 % of its matches); a fumbler (the floor) 0 → 20 / 20 / 45 / 15 %.
 *     Stage 3 keeps the mild slack: a wider aim there let the fumbler win 60 % (the egg's own full-power misses fly
 *     off past the walls)
 *   - the first three stages, until stage 3 is won: a tap on a puck without a pull answers at once (the pull-back hand
 *     at that puck, then the lesson from it); a tap on an egg's puck answers with the ✕ and the lesson from one of the
 *     player's own; a pull weaker than `minPower` is not a shot but the same answer as a tap
 *   - the result card while stage 3 is not won yet: no stage-map button (a loss offers only "Continue", the stage
 *     again; no card has a rematch since #rec-13), and a win goes on to the next stage by itself after a short count
 *     (any press on the card keeps it). The first win (stage 1) shows no card at all: paper over the board, then
 *     stage 2 (#rec-12); its skin waits in the shop, nobody is asked (owner 27 Dec 2026)
 *
 * Gated on campaign stages WON (`clearedStages`, unlocks.ts), the high-water mark a campaign reset keeps, which the
 * portal's save mirror carries to a returning player's new device: a player who has won stage 3 once never sees any
 * of it again. Versus, hot seat and online matches get none of it.
 */

/** Stages that must be won before the relief is gone (the result card's map button returns with it). */
export const ONBOARDING_STAGES = 3
/** Stages that must be won before the egg plays as tuned from the first try (#rec-9, #Event-Analysis). */
export const SOFT_EGG_STAGES = 5
/** The egg's slack per stage for a player who has not won stage 5 yet (the measured numbers are in the header). */
export const SOFT_EGG: Readonly<Record<string, NpcHandicap>> = Object.freeze({
  // 28 Dec 2026: stages 1-5 became places with line-ups of their own (stages/world1.ts), so every number below this note is
  // of an older board. The new ones, 36 seeds each, one that only shoots hard at the nearest | follower / fumbler, without specials:
  // stage 3 17 | 77 / 27 (48 seeds, the player opens), stage 4 13 | 65 / 44 (48 seeds), stage 5 17 | 55 / 40 (40 seeds at 0.6;
  // the pigeon helps the clumsy one).
  // Stage 2 with both bombs, 40 seeds: fumbler 45, rough aimer 63, follower 55 % (the bow of five on the plain board: 40, 70, 77)
  // 27 Dec 2026, later: from two pieces behind on the egg never misses (sim/ai/planner.ts `behindBy`), so it is looser
  // until then. First tries, 40 seeds, follower / fumbler, old slack → this one:
  // stage 2 68 / 33 → 80 / 53, stage 3 50 / 38 → 45 / 48, stage 4 43 / 38 → 50 / 48
  // Stage 2 is ten pins against a bow of five, the first shot loaded with a bomb (owner 27 Dec 2026). With both bombs
  // and this slack, 60 seeds (scripts/balance/stage2-lineups.mjs): follower 90 %, rough aimer 90 %, fumbler 68 %
  'w1-2': { aimError: 0.65, fullPower: 0.9 },
  // Stages 3 and 4 again with an egg that minds its walls (27 Dec 2026), 40 seeds, follower / fumbler:
  // stage 3 55 / 43 % (was 45 / 45), stage 4 70 / 48 % (was 70 / 40)
  'w1-3': { aimError: 0.4, fullPower: 0.8 },
  'w1-4': { aimError: 0.5, fullPower: 0.75 },
  // Big Yolk (#rec-16): a 0.2.2 playtester lost its first try after a clean 4-min run and left. 0.2 → 0.5 aim
  // slack, 40 seeds: lesson follower 10 → 48 %, fumbler 5 → 15 % (scripts/balance/boss-first-try.mjs)
  'w1-5': { aimError: 0.6, fullPower: 0.95 }
})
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
  /** The egg's aim slack (merged with the rubber band's, the larger of each), or null for the egg as tuned. */
  eggHandicap: NpcHandicap | null
  /** The first egg piece the player knocks off lands with a bigger moment (slow motion, the egg's yelp). */
  firstKnockBeat: boolean
  /** Stage 1 brings a free Air Strike, announced by the airship crossing the table (the early hook). */
  freeAirstrike: boolean
  /** A click on a puck (a press and release without a pull) fires the lesson's shot from it, and a click on one of the
   *  egg's fires the lesson's shot (#rec-22, 0.2.3 events: 8.5 % reached stage 1's first turn and never shot; desktop
   *  won stage 1 60 % against phones' 72 %, its players clicking). The thrown stage 1 only. */
  clickShoots: boolean
  /** The ghost player (owner 23 Dec 2026, stages/ghostShow.ts): on stage 1 and stage 2 until each is won, a
   *  see-through player shows a shot on the player's first turn (stage 2's with a bomb), or null. */
  ghostShow: GhostShowShot | null
}

const NONE: OnboardingRelief = Object.freeze({ throwing: false, guardAllShots: false, tapLesson: false, minPower: 0, eggHandicap: null, firstKnockBeat: false, freeAirstrike: false, clickShoots: false, ghostShow: null })

/** The relief for a match of `stageId` by a player who has won `cleared` campaign stages. */
export const onboardingRelief = (stageId: string, cleared: number, campaign: boolean): OnboardingRelief => {
  if (!campaign || !(cleared < SOFT_EGG_STAGES)) return NONE
  const thrown = stageId === THROWN_STAGE && cleared === 0
  const eggHandicap = SOFT_EGG[stageId] ?? null
  // #Event-Analysis, the early hook (owner 22 Dec 2026): 13 % were gone by 15 s.
  const hook = { firstKnockBeat: true, freeAirstrike: stageId === THROWN_STAGE }
  if (!(cleared < ONBOARDING_STAGES)) return { ...NONE, eggHandicap, ...hook }
  return { throwing: thrown, guardAllShots: thrown, tapLesson: true, minPower: ONBOARDING_MIN_POWER, eggHandicap, ...hook, clickShoots: thrown, ghostShow: ghostShowFor(stageId, cleared, campaign) }
}

/** Two handicaps at once (the rubber band and the first-timer slack): the larger of each. */
export const mergeHandicap = (a: NpcHandicap | null | undefined, b: NpcHandicap | null | undefined): NpcHandicap | null => {
  if (!a || !b) return a ?? b ?? null
  return { ...a, ...b, aimError: Math.max(a.aimError, b.aimError), fullPower: Math.max(a.fullPower, b.fullPower) }
}

/** The result card shows the stage-map button (owner 22 Dec 2026: not on the first three stages' cards). */
export const resultShowsMap = (cleared: number): boolean => cleared >= ONBOARDING_STAGES

/** A won result card goes on by itself: the stage just won is one of the first three (`cleared` counts it). */
export const resultAutoNext = (cleared: number, campaign: boolean): boolean => campaign && cleared <= ONBOARDING_STAGES
