import type { NpcProfile } from '../../stages/types'
import { legacyBrain } from './legacy'
import { plannerBrain } from './planner'
import type { Brain } from './types'

/** The NPC brain for a stage's profile (default: the planner). */
export const brainFor = (profile: NpcProfile | undefined): Brain =>
  profile === 'legacy' ? legacyBrain() : plannerBrain()

export type { Brain, Shot } from './types'
