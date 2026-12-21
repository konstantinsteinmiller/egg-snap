// Campaign order and the world map (#base-31).
//
// `level` is the campaign FRONTIER: progress level N plays stage N. Until
// worlds 3-6 land (#worlds), levels past the last built stage replay the
// campaign from stage 1 with a tougher NPC (+1 level per lap, a "round").
// Worlds follow each other: beating a world's boss opens the next world.
//
// The map lets a player replay any unlocked stage. A replay plays at the
// stage's own NPC level and never moves the frontier; only a win on the
// frontier stage does.
import type { StageDef } from './types'
import { WORLD1_STAGES } from './world1'
import { WORLD2_STAGES } from './world2'
import { WORLD3_STAGES } from './world3'
import { WORLD4_STAGES } from './world4'
import { WORLD5_STAGES } from './world5'
import { WORLD6_STAGES } from './world6'

export const CAMPAIGN: readonly StageDef[] = [...WORLD1_STAGES, ...WORLD2_STAGES, ...WORLD3_STAGES, ...WORLD4_STAGES, ...WORLD5_STAGES, ...WORLD6_STAGES]
/** Worlds with stages built so far (1..BUILT_WORLDS). */
export const BUILT_WORLDS = Math.max(...CAMPAIGN.map((s) => s.world))
/** Stages per world; the last one of each world is its boss. */
export const WORLD_SIZE = 5

export const campaignStageFor = (level: number): { stage: StageDef; npcLevel: number } => {
  const i = Math.max(0, Math.floor(level) - 1)
  const stage = CAMPAIGN[i % CAMPAIGN.length]!
  const lap = Math.floor(i / CAMPAIGN.length)
  return { stage, npcLevel: stage.ai.level + lap }
}

/** 0 on the first time through the built stages, then 1, 2, … */
export const lapOf = (level: number): number => Math.floor(Math.max(0, Math.floor(level) - 1) / CAMPAIGN.length)

export const isBossStage = (s: Pick<StageDef, 'index'>): boolean => s.index > 0 && s.index % WORLD_SIZE === 0

export interface MapNode {
  stage: StageDef
  stars: number
  unlocked: boolean
  cleared: boolean
  /** The stage the campaign plays next ("you are here"). */
  frontier: boolean
  boss: boolean
}

export const mapNodes = (level: number, stars: Readonly<Record<string, number>>): MapNode[] => {
  const frontier = campaignStageFor(level).stage.id
  const reached = Math.max(0, Math.floor(level) - 1)
  return CAMPAIGN.map((stage, i) => {
    const prev = i > 0 ? CAMPAIGN[i - 1]! : null
    const s = stars[stage.id] ?? 0
    return {
      stage,
      stars: s,
      cleared: s > 0,
      // Saves from before the map have a level but no stars: the level counts.
      unlocked: i === 0 || reached >= i || (prev ? (stars[prev.id] ?? 0) > 0 : false),
      frontier: stage.id === frontier,
      boss: isBossStage(stage)
    }
  })
}

/** How a stage picked on the map is played. */
export const playFor = (stageId: string, level: number): { stage: StageDef; npcLevel: number; frontier: boolean } => {
  const c = campaignStageFor(level)
  if (c.stage.id === stageId) return { ...c, frontier: true }
  const stage = CAMPAIGN.find((s) => s.id === stageId)
  if (!stage) return { ...c, frontier: true }
  return { stage, npcLevel: stage.ai.level, frontier: false }
}

/** The stage after this one: the next in its world, after a boss the next
 *  world's first stage; null after the last built boss. */
export const stageAfter = (stageId: string): StageDef | null => {
  const i = CAMPAIGN.findIndex((s) => s.id === stageId)
  if (i < 0) return null
  return CAMPAIGN[i + 1] ?? null
}

/** The map's worlds, in order, each with its nodes. */
export const mapWorlds = (level: number, stars: Readonly<Record<string, number>>): { world: number; nodes: MapNode[] }[] => {
  const nodes = mapNodes(level, stars)
  const out: { world: number; nodes: MapNode[] }[] = []
  for (const n of nodes) {
    const last = out[out.length - 1]
    if (last && last.world === n.stage.world) last.nodes.push(n)
    else out.push({ world: n.stage.world, nodes: [n] })
  }
  return out
}
