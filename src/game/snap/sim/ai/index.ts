import type { NpcProfile } from '../../stages/types'
import { legacyBrain } from './legacy'
import { plannerBrain } from './planner'
import type { Brain, NpcHandicap } from './types'

/** The NPC brain for a stage's profile (default: the planner). A handicap
 *  (rubber-banding after losses) applies to the planner, which every stage uses. */
export const brainFor = (profile: NpcProfile | undefined, handicap?: NpcHandicap | null): Brain =>
  profile === 'legacy' ? legacyBrain() : plannerBrain(handicap ?? undefined)

export type { Brain, NpcHandicap, Shot } from './types'
