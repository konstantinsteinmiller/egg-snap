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
 * Rubber-banding after the player's losses (owner 2026-12-20,
 * stages/rubberBand.ts): the egg aims worse and, on a longer losing run,
 * swings for the fences.
 */
export interface NpcHandicap {
  /** Extra aim error as the sideways miss per distance travelled
   *  (0.05: 5 cm off over a metre, about 2.9°). Always applied, either side. */
  aimError: number
  /** Chance (0..1) that the egg only considers full-power shots this turn. */
  fullPower: number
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
