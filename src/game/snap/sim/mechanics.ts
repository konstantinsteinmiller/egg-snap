// Mechanic registry. A mechanic (a wall, a bumper, a bomb unit, a conveyor…)
// is a module that registers hooks; a stage lists the mechanics it uses by id.
// The sim calls the hooks, the board renderer calls `draw`. Adding a mechanic
// is: write the module, register it, name it in a stage file. The engine, the
// sim step and the renderer never change for it.

import type { Puck, PuckOwner } from '../types'
import type { World } from './world'

/** Where the board sits in the canvas, for `draw` (CSS px). */
export interface BoardView {
  x: number
  y: number
  cell: number
  units: number
  time: number
}

/** What a hook gets: the world, this mechanic's per-match state, its stage params. */
export interface MechanicContext<S = unknown> {
  world: World
  state: S
  params: Record<string, unknown>
}

export interface MechanicDef<S = unknown> {
  id: string
  /** Per-match state, built when the world is created. Must survive structuredClone
   *  (the NPC's lookahead clones the world), or provide `clone`. */
  setup?: (world: World, params: Record<string, unknown>) => S
  clone?: (state: S) => S
  /** Every fixed step, after pucks moved and before collisions. */
  onStep?: (ctx: MechanicContext<S>, dt: number) => void
  /** Two pucks collided (impact = relative normal speed). */
  onCollision?: (ctx: MechanicContext<S>, a: Puck, b: Puck, impact: number) => void
  /** The launched puck's first collision of this shot. */
  onFirstImpact?: (ctx: MechanicContext<S>, shot: Puck, other: Puck, impact: number) => void
  /** A shot has settled, before the outcome is checked and the turn passes. */
  onTurnEnd?: (ctx: MechanicContext<S>, shooter: PuckOwner) => void
  /** The shot has come to rest: start this element's between-turn move (a
   *  conveyor carrying pucks). Return true when
   *  something moves; the match keeps stepping until `busy` is false and the
   *  pucks rest again, then the turn ends. */
  turnMotion?: (ctx: MechanicContext<S>, shooter: PuckOwner) => boolean
  /** Still moving on its own (counts as "something moves" for the settle check). */
  busy?: (ctx: MechanicContext<S>) => boolean
  /** It never rests (Clank's arm): seconds until it stands as it does now. The match goes on around it (it does not
   *  count as `busy`), and whoever plans a shot looks ahead to the moment it leaves (world.ts `ahead`). */
  period?: (ctx: MechanicContext<S>) => number
  /** Floor friction here, as a multiplier on the board's (1 = plain board):
   *  black ice below 1, snow above (#worlds-8/9). The sim applies it to every
   *  sliding puck, the aim preview integrates it along the path. */
  friction?: (ctx: MechanicContext<S>, x: number, y: number) => number
  /** A bomb went off at (x, y) with radius r (breakable crates crumble). */
  onBlast?: (ctx: MechanicContext<S>, x: number, y: number, r: number) => void
  /** The element swallows a puck (a hole): the aim preview ends there as a fall. */
  fallsInto?: boolean
  /** Aim preview: distance along the unit ray (ox, oy) → (nx, ny) at which a
   *  puck of `radius` first touches this element, or null if never. The guide
   *  dots stop there (walls, bumpers). */
  castRay?: (ctx: MechanicContext<S>, ox: number, oy: number, nx: number, ny: number, radius: number) => number | null
  /** Stage validator: does a unit of radius r spawned at (x, y) overlap this element? */
  overlaps?: (params: Record<string, unknown>, x: number, y: number, r: number) => boolean
  /** Board canvas, "elements" layer (above the board, below the units). */
  draw?: (g: CanvasRenderingContext2D, ctx: MechanicContext<S>, view: BoardView) => void
  /** Board canvas, over the units: counters and markers a piece's painting
   *  must never hide (King Gummy's spawn pips, owner 21 Dec 2026). */
  drawOver?: (g: CanvasRenderingContext2D, ctx: MechanicContext<S>, view: BoardView) => void
}

export interface MechanicInstance {
  def: MechanicDef<any>
  state: unknown
  params: Record<string, unknown>
}

const registry = new Map<string, MechanicDef<any>>()

export const registerMechanic = <S>(def: MechanicDef<S>): MechanicDef<S> => {
  registry.set(def.id, def as MechanicDef<any>)
  return def
}
export const getMechanic = (id: string): MechanicDef<any> | undefined => registry.get(id)
export const hasMechanic = (id: string): boolean => registry.has(id)
export const listMechanics = (): string[] => [...registry.keys()]
/** Test only. */
export const __unregisterMechanic = (id: string): void => { registry.delete(id) }

export const ctxOf = (world: World, m: MechanicInstance): MechanicContext<unknown> => ({ world, state: m.state, params: m.params })
