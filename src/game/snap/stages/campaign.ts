// Campaign order: progress level N plays stage N. Until worlds 2-6 land
// (#worlds), levels past the last built stage replay world 1 with a tougher
// NPC (+1 level per lap).
import type { StageDef } from './types'
import { WORLD1_STAGES } from './world1'

export const CAMPAIGN: readonly StageDef[] = WORLD1_STAGES

export const campaignStageFor = (level: number): { stage: StageDef; npcLevel: number } => {
  const i = Math.max(0, Math.floor(level) - 1)
  const stage = CAMPAIGN[i % CAMPAIGN.length]!
  const lap = Math.floor(i / CAMPAIGN.length)
  return { stage, npcLevel: stage.ai.level + lap }
}
