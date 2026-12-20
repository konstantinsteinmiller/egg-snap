import type { PuckOwner } from '../../types'
import type { NpcSpecialId } from '../../stages/types'
import type { World } from '../world'

/** A shot: which puck, launched with which velocity (board units / s). */
export interface Shot {
  puckId: number
  vx: number
  vy: number
  /** Fired as a special puck (#worlds-7: the NPC's stock from world 3 on). */
  special?: NpcSpecialId
}

/**
 * An NPC (or bot) brain. The match calls `begin` when the turn starts,
 * `work` once per fixed step while the NPC "thinks" (so heavy planning is
 * spread over the think pause and freezes with the sim), then `decide`.
 */
export interface Brain {
  begin: (world: World, side: PuckOwner, level: number) => void
  work: (world: World) => void
  decide: (world: World, side: PuckOwner, level: number) => Shot | null
}
