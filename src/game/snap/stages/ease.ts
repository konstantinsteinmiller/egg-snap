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
// The loss run (rubberBand.ts) adds its own slack ON TOP of this one (`bandOver`): an eased stage still loosens with
// every loss in a row.

import type { NpcHandicap } from '../sim/ai/types'

const h = (aimError: number, fullPower: number): NpcHandicap => Object.freeze({ aimError, fullPower })

export const STAGE_EASE: Readonly<Record<string, NpcHandicap>> = Object.freeze({
  // World 2: the Workshop
  'w2-1': h(0.4, 0.9), //   65-70 / 45-65 (the first board of world 2: the easiest)
  'w2-2': h(0.3, 0.85), //  65 / 65
  'w2-3': h(0.25, 0.8), //  65-80 / 20-55
  'w2-4': h(0.35, 0.85), // 60-90 / 30-40
  'w2-5': h(0.38, 0.88), // 64 / 51 (Clank; its arm turns all the time since 27 Dec 2026)
  // World 3: ice
  'w3-1': h(0.3, 0.85), //  75-80 / 30
  'w3-2': h(0.3, 0.85), //  75 / 20
  'w3-3': h(0.45, 0.9), //  65 / 35
  'w3-4': h(0.3, 0.85), //  70 / 35
  'w3-5': h(0.55, 0.9), //  63 / 83
  // World 4: candy
  'w4-1': h(0.3, 0.85), //  70 / 25
  'w4-2': h(0.3, 0.85), //  80 / 20
  'w4-3': h(0.3, 0.85), //  85 / 35
  'w4-4': h(0.3, 0.85), //  85 / 30
  'w4-5': h(0.35, 0.9), //  70 / 35 (King Gummy)
  // World 5: the lab
  'w5-1': h(0.35, 0.85), // 65-80 / 25-65
  'w5-2': h(0.4, 0.9), //   60-80 / 45-60
  'w5-3': h(0.35, 0.9), //  50-95 / 20-35
  'w5-4': h(0.5, 0.9), //   70 / 73
  'w5-5': h(0.35, 0.9), //  65-85 / 55-65 (Dr. Ohm)
  // World 6: the Grandmaster's hall
  'w6-1': h(0.45, 0.9), //  65 / 35
  'w6-2': h(0.25, 0.8), //  75-95 / 25-45
  'w6-3': h(0.5, 0.9), //   55 / 20
  'w6-4': h(0.5, 0.9), //   67 / 67 (the Mirror Match)
  'w6-5': h(0.4, 0.9) //   83 / 57 (the Grandmaster)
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
