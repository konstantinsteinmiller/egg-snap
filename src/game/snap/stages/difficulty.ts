// The egg's difficulty (roadmap #6, owner 21 Dec 2026): a switch in Options
// with Easy, Normal and Hard. Normal is the stage balancing with a little
// luck for the player (owner 21 Dec 2026: a 2 % miss, so a round needs no
// tryhard; the first playtest recordings decide the rebalance). Each level is
// a style the planner plays in (sim/ai/planner.ts):
//
//   aimError      every shot lands sideways by this share of the distance it
//                 travels (0.05: 5 cm off over a metre), the same miss the
//                 losing-run handicap uses; the larger of the two applies
//   risky         share of shots aimed to hit a player puck AND one of the
//                 egg's own pieces at the same time
//   friendlyFire  share of shots that bounce off a player puck into one of
//                 the egg's own pucks on purpose (best: knocks it off)
//   bombOne       a bomb is aimed to catch one player puck only; a blast that
//                 would catch two or more is avoided
//   glueDrop      the glue puck is shot hard enough to hit a player puck and
//                 then roll off the board itself
//   levelScale    the stage's planner level is multiplied by this (Hard
//                 thinks sharper: less score blur, less execution noise)
//
// The setting is the shared user difficulty (useUser `difficulty`), whose
// values are easy / medium / hard: medium is Normal.

export type SnapDifficulty = 'easy' | 'normal' | 'hard'

export interface NpcStyle {
  aimError: number
  risky: number
  friendlyFire: number
  bombOne: boolean
  glueDrop: boolean
  levelScale: number
}

export const NPC_STYLES: Readonly<Record<SnapDifficulty, Readonly<NpcStyle>>> = {
  easy: { aimError: 0.12, risky: 0, friendlyFire: 0.25, bombOne: true, glueDrop: true, levelScale: 1 },
  normal: { aimError: 0.02, risky: 0.1, friendlyFire: 0, bombOne: false, glueDrop: false, levelScale: 1 },
  hard: { aimError: 0, risky: 0, friendlyFire: 0, bombOne: false, glueDrop: false, levelScale: 1.4 }
}

export const SNAP_DIFFICULTIES: readonly SnapDifficulty[] = ['easy', 'normal', 'hard']

/** The user setting (easy / medium / hard) as a Snap difficulty. */
export const snapDifficultyOf = (setting: string | null | undefined): SnapDifficulty =>
  setting === 'easy' ? 'easy' : setting === 'hard' ? 'hard' : 'normal'

/** The user setting value for a Snap difficulty (Normal is stored as medium). */
export const settingOf = (d: SnapDifficulty): 'easy' | 'medium' | 'hard' => (d === 'normal' ? 'medium' : d)

export const npcStyleFor = (setting: string | null | undefined): NpcStyle => NPC_STYLES[snapDifficultyOf(setting)]
