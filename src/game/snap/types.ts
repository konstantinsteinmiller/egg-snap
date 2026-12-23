// ─── Egg Snap — core game types ────────────────────────────────────
//
// Coordinate convention: all puck physics happens in BOARD UNITS where the
// 8×8 board spans [0,8] × [0,8] (1 unit = 1 chess cell). This is fully
// viewport-independent — the renderer maps board units → canvas pixels each
// frame, and pointer pixels map back the same way. A puck "falls off" exactly
// when its CENTER crosses a board boundary (x<0 || x>8 || y<0 || y>8), i.e.
// more than 50% of it is past the edge.

import type { StageDef, UnitTypeId } from './stages/types'

export type PuckOwner = 'player' | 'npc'

/**
 * Special puck behaviours. `normal` is the standard elastic puck. The rest are
 * unlocked via the Shop and consumed per match:
 *   • glue   — sticks where it stops; cannot be knocked further (anchor).
 *   • bomb   — on first impact, detonates and shoves all pucks in a small radius.
 *   • orbit  — after first impact, curves in a small ellipse, sweeping pucks.
 * A special is put on the shot puck at launch (#base-43..46) and stays on it.
 */
export type SpecialPuckType = 'normal' | 'glue' | 'bomb' | 'orbit'

export interface Puck {
  id: number
  owner: PuckOwner
  /** Board-unit position of the puck centre (0..8 on board; outside = falling). */
  x: number
  y: number
  /** Board-unit velocity (units per second). */
  vx: number
  vy: number
  /** Board-unit radius (~0.4 of a cell). */
  radius: number
  mass: number
  alive: boolean
  special: SpecialPuckType
  /** Unit type from the stage formation (default 'normal'). */
  unit?: UnitTypeId
  /** Friction divisor while it slides off a hard hit (UnitType.hardHitSlide); cleared when it stops. */
  slick?: number
  /** Cosmetic skin id (drives tint/decal at render). */
  skin: string
  // ── Fall animation ──
  falling: boolean
  /** 0→1 fall progress; at 1 the puck is removed. */
  fallT: number
  /** Direction the puck tumbles as it drops (set when it leaves the board). */
  fallDirX: number
  fallDirY: number
  // ── Visual flourish ──
  spin: number
  spinVel: number
  /** Frames-remaining of the post-launch glow trail. */
  trail: number
  /** A bomb unit that has been set off (#base-21). */
  lit?: boolean
  /** Destroyed by a blast: it pops instead of falling off. */
  blasted?: boolean
  /** Dropped into a hole (#worlds-3): it sinks in place instead of falling off. */
  holed?: boolean
  /** Orbit puck (#base-46): seconds of curving left, and the turn direction (±1). */
  orbitT?: number
  orbitDir?: number
  /** Bumper boosts taken during the current shot (#base-23). */
  boosts?: number
  /** Frozen by a freezer unit (#worlds-11): its owner's turns it still sits
   *  out. It cannot be picked while above 0. */
  frozen?: number
  /** Sim time it was last frozen (the frost burst). */
  frozenAt?: number
  /** Sim time it was spawned mid-match (King Gummy's minions, #worlds-18): its pop-in. */
  bornAt?: number
}

export type SnapPhase =
  | 'idle'
  | 'tap_to_start'
  | 'deciding_turn'
  | 'player_turn'
  | 'player_launched'
  | 'npc_turn'
  | 'npc_launched'
  | 'game_over'

export type SnapResult = 'win' | 'lose' | 'draw'

/** Layout of the board inside the canvas, recomputed on every resize. */
export interface BoardRect {
  /** Top-left of the playable 8×8 square, in canvas px. */
  x: number
  y: number
  /** Side length of the square in px. */
  size: number
  /** One cell in px (size / 8). */
  cell: number
}

export interface SnapInitOptions {
  /** Stage id or data (defaults to the classic board). */
  stage?: string | StageDef
  /** Classic board with this many pucks per side (ignored when `stage` is set). */
  perSide?: number
  /** Seeded random source for the sim (tests); the game uses Math.random. */
  rng?: () => number
  /** Whether the player takes the first turn (defaults to true). */
  playerFirst?: boolean
  /** Skin id for the player's pucks. */
  playerSkin?: string
  /** Skin id for the NPC's pucks. */
  npcSkin?: string
  /** Board theme id. */
  boardSkin?: string
  /** NPC difficulty tier (1 = easiest; defaults to the stage's level). */
  /** Rubber-banding after the player's losses (stages/rubberBand.ts): the
   *  egg's extra aim error and full-power habit. */
  npcHandicap?: { aimError: number; fullPower: number; throwing?: boolean } | null
  /** The difficulty's style (roadmap #6, stages/difficulty.ts): aim error,
   *  deliberate mistakes, and a factor on the planner level. */
  npcStyle?: import('./stages/difficulty').NpcStyle | null
  npcLevel?: number
  /** The egg's special pucks for this match, instead of the stage's own
   *  (Mirror Match, #worlds-29: it carries what the player owns). */
  npcSpecials?: Partial<Record<'bomb' | 'glue' | 'orbit', number>>
  /** Skip the tap-to-start screen and go straight into the first turn. */
  autoStart?: boolean
  /** First-time player guard (#base-16): a release that would lose one of the
   *  player's own pucks does not fire; the lesson shows the right way. */
  guardOwnLoss?: boolean
  /** First-timer relief on the first campaign stages (game/snap/onboarding.ts). */
  relief?: { guardAllShots?: boolean; tapLesson?: boolean; minPower?: number; firstKnockBeat?: boolean; clickShoots?: boolean; ghostShow?: import('./stages/ghostShow').GhostShowShot | null }
  /** Local 2-player (#base-58): a person plays the top side too. No hint,
   *  no guard; both sides drag their own pucks on their own turn. */
  hotSeat?: boolean
  /** Online 1v1 (#base-62): this device plays `localSide`, the other side's
   *  shots arrive through the duel; `seed` is the shared match seed. */
  online?: {
    localSide: PuckOwner
    seed: number
    send: (msg: import('@/game/snap/net/protocol').SnapNetMessage) => void
    hooks?: import('@/game/snap/net/protocol').DuelHooks
  }
}
