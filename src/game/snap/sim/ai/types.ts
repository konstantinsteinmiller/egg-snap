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
  /**
   * A first-timer's stage 1 (owner 22 Dec 2026, game/snap/onboarding.ts): the egg throws the match. It never takes a
   * player puck while a shot that takes none exists, knocks its OWN pucks off on purpose where it can (recoils off the
   * player's pucks, hits on its own neighbours), never its last one, and fires that plan without aim noise.
   */
  throwing?: boolean
  /** The first matches (owner 27 Dec 2026): a shot of the egg's that misses everything anyway passes close by one of
   *  the player's pieces instead of anywhere, so every win feels close. */
  nearMiss?: boolean
}

/**
 * An NPC (or bot) brain. The match calls `begin` when the turn starts,
 * `work` once per fixed step while the NPC "thinks" (so heavy planning is
 * spread over the think pause and freezes with the sim), then `decide`.
 */
export interface Brain {
  /** `leaves`: in how many seconds its shot will fly, and one with a special (it is shown first): boards that never
   *  stand still (world.ts `ahead`) are planned as they will be then. */
  begin: (world: World, side: PuckOwner, level: number, leaves?: { plain: number; special: number }) => void
  work: (world: World) => void
  /** Has it made up its mind? Until then the match gives it a little longer than the think pause. */
  ready?: () => boolean
  decide: (world: World, side: PuckOwner, level: number) => Shot | null
}
