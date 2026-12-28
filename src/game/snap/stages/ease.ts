// Stages 6-30 for everyone (owner 22 Dec 2026, #rec-23: "make stages 6-30 easier, with stronger rubber banding the
// more the player loses in a row"). The 0.2.3 Player Fit Test won world 2's matches 39-49 % of the time (stage 6,
// Crates, 39 %, right after the boss's 84 %) and lost half of the players who reached it, the 5-minute cohort. World 1's
// relieved stages 2-5 (onboarding.ts SOFT_EGG) were won 64-84 %.
//
// Each stage's egg plays with an aim slack (`NpcHandicap`: a wider aim and mostly full-power swings, so its misses fly
// off its own edge), measured 22 Dec 2026 with scripts/balance/stage-ease.mjs (20 seeds, the opener alternating) for
// the lesson follower (copies the lookahead shot every other turn with ±12° / ±20 % power, else shoots the nearest foe
// roughly) and the fumbler (the floor). As tuned the follower won 0-30 % of these stages; real players won world 2 at
// about the follower's rate + 30 points. Each stage's slack below puts the follower at ~65-80 % and the fumbler at
// ~25-65 %; world 2's first board is its easiest. Numbers per stage: follower / fumbler at the chosen slack.
//
// 27 Dec 2026: the egg minds walls and crates (sim/ai/planner.ts `mindWalls`) and lives longer on boards with solids.
// 20 seeds with PLAY=1, follower before → after: Ice Wall 85 → 40, Magnet stage 4 75 → 35, Mirror Match 70 → 20, the
// Grandmaster 85 → 35; their slack went up (30 seeds, the numbers at the stages). The others kept theirs (±10 points).
//
// 28 Dec 2026: from two pieces behind on the egg never misses, whatever its slack (sim/ai/planner.ts `behindBy`); that cost
// the follower 12 points and the fumbler 6. The slack, which still counts while the egg is ahead, level or one behind, went up to
// make up for it (owner: "bring stages 6-30 back to old win rates"). With PLAY=1, all 25 stages, 40 seeds that were not tuned on:
// follower 73 → 67, fumbler 43 → 52, both together 58 → 60. The follower is ahead more often, so the rule hits it harder, and
// past ~0.6 more slack hardly helps it. The numbers at the stages are the new ones, 40-100 seeds each.
//
// The loss run (rubberBand.ts) adds its own slack ON TOP of this one (`bandOver`): an eased stage still loosens with
// every loss in a row.

import type { NpcHandicap } from '../sim/ai/types'

const h = (aimError: number, fullPower: number): NpcHandicap => Object.freeze({ aimError, fullPower })

export const STAGE_EASE: Readonly<Record<string, NpcHandicap>> = Object.freeze({
  // World 2: the Workshop
  // (line-ups, crates and rails of their own since 28 Dec 2026; the numbers of all five are those boards', 30-36 seeds)
  'w2-1': h(0.7, 0.9), // 80 / 63 (the first board of world 2: the easiest)
  'w2-2': h(0.7, 1), // 62 / 42 (90 seeds; 61 / 31 with 0.9)
  'w2-3': h(0.4, 0.85), // 67 / 48 (the football pitch with its goal; 60 seeds)
  'w2-4': h(0.6, 0.85), // 75 / 53
  'w2-5': h(0.6, 0.95), // 64 / 39 (Clank; its arm turns all the time since 27 Dec 2026)
  // World 3: ice
  'w3-1': h(0.45, 0.85), // 73 / 64
  'w3-2': h(0.35, 0.85), // 69 / 38
  'w3-3': h(0.7, 0.9), // 74 / 32
  'w3-4': h(0.5, 0.85), // 69 / 54
  'w3-5': h(0.55, 0.9), // 54 / 55 (the Frost Queen: was 63 / 85; no slack brings that back)
  // World 4: candy
  'w4-1': h(0.4, 0.85), // 75 / 32
  'w4-2': h(0.35, 0.85), // 82 / 54
  'w4-3': h(0.6, 0.85), // 67 / 59
  'w4-4': h(0.45, 0.85), // 70 / 44
  'w4-5': h(0.5, 0.9), // 90 / 41 (King Gummy)
  // World 5: the lab
  'w5-1': h(0.4, 0.85), // 70 / 54
  'w5-2': h(0.6, 0.9), // 44 / 54
  'w5-3': h(0.55, 0.9), // 79 / 56
  'w5-4': h(0.8, 1), // 58 / 64
  'w5-5': h(0.5, 0.9), // 72 / 54 (Dr. Ohm)
  // World 6: the Grandmaster's hall
  'w6-1': h(0.5, 0.9), // 79 / 52
  'w6-2': h(0.25, 0.8), // 59 / 30
  'w6-3': h(0.8, 1), // 46 / 44
  'w6-4': h(0.8, 1), // 59 / 78 (the Mirror Match)
  'w6-5': h(0.55, 0.9) // 78 / 61 (the Grandmaster)
})

/** The egg's slack on a campaign stage for everyone (null: as tuned, stages 1-5 and the remixes). */
export const stageEase = (stageId: string): NpcHandicap | null => STAGE_EASE[stageId] ?? null

/** The most aim error any stack of slack reaches (the egg still aims roughly at something). */
export const MAX_AIM_ERROR = 0.85

/** A base slack with the loss run's on top: aim errors add (capped), the full-power share takes the larger. */
export const bandOver = (base: NpcHandicap | null | undefined, band: NpcHandicap | null | undefined): NpcHandicap | null => {
  if (!base || !band) return base ?? band ?? null
  return { ...base, ...band, aimError: Math.min(MAX_AIM_ERROR, base.aimError + band.aimError), fullPower: Math.max(base.fullPower, band.fullPower) }
}
