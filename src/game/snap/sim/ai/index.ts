import type { NpcProfile } from '../../stages/types'
import { legacyBrain } from './legacy'
import { plannerBrain } from './planner'
import type { Brain, NpcHandicap } from './types'
import type { NpcStyle } from '../../stages/difficulty'

/** The NPC brain for a stage's profile (default: the planner). A handicap
 *  (rubber-banding after losses) and the difficulty's style (roadmap #6)
 *  apply to the planner, which every stage uses. */
export const brainFor = (profile: NpcProfile | undefined, handicap?: NpcHandicap | null, style?: NpcStyle | null): Brain =>
  profile === 'legacy' ? legacyBrain() : plannerBrain(handicap ?? undefined, style ?? undefined)

export type { Brain, NpcHandicap, Shot } from './types'
