// Stage data. A stage is a plain object: board size, both formations, the
// mechanics it switches on (with parameters), the NPC profile and the one new
// idea it teaches. Adding a stage never touches the engine.

export type UnitTypeId = 'normal' | 'bomb' | 'heavy' | 'light' | 'freezer' | 'splitter' | 'shard' | 'king' | 'magnet' | 'ohm' | 'master'

/** The specials an NPC may fire (#worlds-7). */
export type NpcSpecialId = 'bomb' | 'glue' | 'orbit'

/** What the board is (roadmap "Places and formations", owner 28 Dec 2026): its floor and what stands round it
 *  (render/places.ts, view3d/places.ts). Its rule (gutters, ice, walls, holes, a pigeon) is in `mechanics` like any other.
 *  None: the chessboard. */
export type PlaceId = 'bowling' | 'kitchen' | 'rink' | 'bench' | 'harbour' | 'golf' | 'pitch' | 'checkout' | 'forge'

export interface UnitSpawn {
  /** Board units; the board spans [0, units]². */
  x: number
  y: number
  /** Unit type (default 'normal'). */
  unit?: UnitTypeId
}

export interface StageMechanic {
  id: string
  params?: Record<string, unknown>
  /** Loose placement (owner 2026-12-20: rows of crates and holes read as a
   *  separation line): each entry of `params[key]` (an array whose entries
   *  start with x, y) moves by up to `amount` units, seeded from the match's
   *  random source, so every match lays the board out a little differently.
   *  An entry never moves closer to a puck or to another entry than authored
   *  (beyond a small slack) and stays on the board. */
  scatter?: { key: string; amount: number }
  /** Turned bars (owner 22 Dec 2026, stage 3's walls): each entry of
   *  `params[key]` (a segment x1, y1, x2, y2) turns about its middle by its own
   *  angle between `minDeg` and `maxDeg`, seeded from the match's random source
   *  (both sides of an online match draw the same). */
  turn?: { key: string; minDeg: number; maxDeg: number }
}

export type NpcProfile = 'planner' | 'legacy'

export interface StageDef {
  id: string
  /** 1..6, 0 for the classic board and test boards. */
  world: number
  /** Campaign order 1..30, 0 outside the campaign. */
  index: number
  /** Board side in units (default 8). */
  units?: number
  /** What the board is (default: the chessboard). */
  place?: PlaceId
  formation: { player: UnitSpawn[]; npc: UnitSpawn[] }
  mechanics?: StageMechanic[]
  ai: {
    /** Base NPC level (1 = easiest); the player's progression may raise it. */
    level: number
    /** 'planner' simulates candidate shots (#base-6); 'legacy' is the old
     *  aim-scoring NPC, kept to reproduce the 17 Dec 2026 balance baseline. */
    profile?: NpcProfile
    /** Special pucks the NPC carries into the match (#worlds-7, world 3 on):
     *  it fires one when that beats its best plain shot, telegraphed on the
     *  puck before the launch. */
    specials?: Partial<Record<NpcSpecialId, number>>
    /** Mirror Match (#worlds-29): the egg carries the specials the player owns
     *  (each capped at `cap`), never fewer than `specials`. The host passes
     *  them in (`mirrorSpecials`); headless runs use `specials`. */
    mirror?: { cap: number }
  }
  /** Who opens when the host does not say. The campaign scene passes its own
   *  opener, which switches every match (#base-20, stages/opener.ts). */
  opener?: 'player' | 'npc'
  /** i18n key of the one new idea, shown by the "New!" card (#base-29). */
  newIdea?: string
  /** Star thresholds (#base-32): the 2nd star for winning with at least
   *  `pucksLeft` own pucks on the board, the 3rd for winning in at most
   *  `shots` of your own shots. Measured from the lookahead bot's wins
   *  (`pnpm balance <stage>` prints the spread). Campaign stages need them. */
  stars?: { pucksLeft: number; shots: number }
}
