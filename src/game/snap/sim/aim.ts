// Aiming math, DOM-free: how far a pull may go before it is full power, and
// where a shot's path ends (the guide dots and their stop marker).
//
// Pull room (#base-11): a full-power pull used to need MAX_PULL board units,
// which ran off the screen for corner pucks and on landscape phones. The full
// pull is now the shorter of MAX_PULL and the room the finger has in that
// direction (to the edge of the stage, minus a margin), never shorter than
// MIN_FULL_PULL so power does not get twitchy. Full power is therefore always
// reachable without leaving the viewport.

import { FRAME_UNITS, FRICTION_K, MAX_LAUNCH_SPEED, MAX_PULL, STOP_SPEED } from '../physics'
import type { Puck } from '../types'
import { ctxOf } from './mechanics'
import { unitType } from '../stages/units'
import type { UnitTypeId } from '../stages/types'
import { frictionAt } from './world'
import type { World } from './world'

/** The stage box, in the same px space as the puck (canvas css px). */
export interface StageBounds {
  left: number
  top: number
  right: number
  bottom: number
}

/** Finger room kept free at the screen edge (css px). */
export const PULL_EDGE_MARGIN_PX = 10
/** Shortest full-power pull, in board cells. */
export const MIN_FULL_PULL = 0.9

/** Distance from (x, y) along the unit vector (dx, dy) to the box edge. */
export const roomAlong = (x: number, y: number, dx: number, dy: number, b: StageBounds): number => {
  let t = Infinity
  if (dx > 1e-9) t = Math.min(t, (b.right - x) / dx)
  else if (dx < -1e-9) t = Math.min(t, (b.left - x) / dx)
  if (dy > 1e-9) t = Math.min(t, (b.bottom - y) / dy)
  else if (dy < -1e-9) t = Math.min(t, (b.top - y) / dy)
  return Math.max(0, t)
}

/**
 * Pull length (board units) that gives full power for a puck at (px, py) css
 * px pulled along the unit vector (dx, dy), with `cell` css px per unit.
 */
export const fullPullUnits = (
  px: number, py: number, dx: number, dy: number, cell: number, bounds: StageBounds | null
): number => {
  if (!bounds || cell <= 0) return MAX_PULL
  const room = (roomAlong(px, py, dx, dy, bounds) - PULL_EDGE_MARGIN_PX) / cell
  return Math.max(MIN_FULL_PULL, Math.min(MAX_PULL, room))
}

/** How far a unit launched at `power` (0..1) slides on plain board (units). */
export const travelDistance = (power: number, unit?: UnitTypeId): number => {
  const u = unitType(unit)
  const v = power * MAX_LAUNCH_SPEED * (u.launch ?? 1)
  return v <= STOP_SPEED ? 0 : (v - STOP_SPEED) / (FRICTION_K * u.friction)
}

export type PathEnd = 'puck' | 'element' | 'edge' | 'rest'

export interface ShotPath {
  /** Distance (units) from the puck centre to where the path ends. */
  d: number
  end: PathEnd
  /** Where the puck's centre is at the end (units). */
  x: number
  y: number
  /** For `puck`: whose puck it meets, and which. */
  owner?: Puck['owner']
  hitId?: number
}

/**
 * Follow a shot from puck `p` along the unit vector (nx, ny) at `power`: the
 * path ends at the first puck it touches, the first element (wall, bumper:
 * a mechanic's `castRay`), the board edge (the puck falls) or where it comes
 * to rest, whichever is first.
 */
/** March step (units) for the stop point over ice and snow. */
const FRICTION_STEP = 0.04

/**
 * How far a unit launched at `power` from (x, y) along (nx, ny) slides when
 * the floor's friction changes along the way (#worlds-8/9). Under exponential
 * drag the speed falls linearly with distance (dv/ds = -k), so the stop point
 * is where the friction integrated along the path has eaten the launch speed.
 */
export const travelDistanceOver = (world: World, x: number, y: number, nx: number, ny: number, power: number, unit?: UnitTypeId): number => {
  const u = unitType(unit)
  let v = power * MAX_LAUNCH_SPEED * (u.launch ?? 1)
  if (v <= STOP_SPEED) return 0
  const k0 = FRICTION_K * u.friction
  const limit = world.units * 2
  let s = 0
  while (s < limit) {
    const k = k0 * frictionAt(world, x + nx * (s + FRICTION_STEP / 2), y + ny * (s + FRICTION_STEP / 2))
    const dv = k * FRICTION_STEP
    if (v - dv <= STOP_SPEED) return s + (k > 0 ? (v - STOP_SPEED) / k : FRICTION_STEP)
    v -= dv
    s += FRICTION_STEP
  }
  return limit
}

export const castShot = (world: World, p: Puck, nx: number, ny: number, power: number, /** Elements to look through (their ids). */ through?: ReadonlySet<string>): ShotPath => {
  let d = world.mechanics.some((m) => m.def.friction)
    ? travelDistanceOver(world, p.x, p.y, nx, ny, power, p.unit)
    : travelDistance(power, p.unit)
  let end: PathEnd = 'rest'
  let owner: Puck['owner'] | undefined
  let hitId: number | undefined

  // Field edge (the frame's outer edge): the centre crossing it is a fall.
  const lo = -FRAME_UNITS
  const u = world.units + FRAME_UNITS
  let edge = Infinity
  if (nx > 1e-9) edge = Math.min(edge, (u - p.x) / nx)
  else if (nx < -1e-9) edge = Math.min(edge, (lo - p.x) / nx)
  if (ny > 1e-9) edge = Math.min(edge, (u - p.y) / ny)
  else if (ny < -1e-9) edge = Math.min(edge, (lo - p.y) / ny)
  if (edge < d) { d = edge; end = 'edge' }

  for (const q of world.pucks) {
    if (q === p || !q.alive || q.falling) continue
    const wx = q.x - p.x
    const wy = q.y - p.y
    const t = wx * nx + wy * ny
    if (t <= 0) continue
    const R = p.radius + q.radius
    const perp2 = wx * wx + wy * wy - t * t
    if (perp2 >= R * R) continue
    const hit = Math.max(0, t - Math.sqrt(R * R - perp2))
    if (hit < d) { d = hit; end = 'puck'; owner = q.owner; hitId = q.id }
  }

  for (const m of world.mechanics) {
    if (through?.has(m.def.id)) continue
    const hit = m.def.castRay?.(ctxOf(world, m), p.x, p.y, nx, ny, p.radius)
    if (hit != null && hit >= 0 && hit < d) { d = hit; end = m.def.fallsInto ? 'edge' : 'element'; owner = undefined; hitId = undefined }
  }

  return { d, end, x: p.x + nx * d, y: p.y + ny * d, owner, hitId }
}

/** Which way is "back" for a side: from the board centre toward its own pucks. */
export const backDirection = (world: World, side: Puck['owner']): { x: number; y: number } => {
  let sy = 0
  let n = 0
  for (const q of world.pucks) if (q.owner === side && q.alive) { sy += q.y; n++ }
  const dy = n ? sy / n - world.units / 2 : 1
  return { x: 0, y: dy >= 0 ? 1 : -1 }
}
