// How board units become screen pixels. Two pictures of the same table:
//   flat   → seen straight from above (the 2D canvas, tests, no WebGL)
//   tilted → the 3D table, seen by a player sitting at it, who may walk round it
// The engine and every DOM overlay (hands, tips, lessons) go through this, so
// they sit on the same spot in both. No three.js here: the 3D camera takes its
// numbers from `Camera`, never the other way round.
//
// Units are VIEW units: the online guest's half turn is done before this.
import type { BoardRect } from '../types'

export interface Point { x: number; y: number }
export interface BoardProjection {
  /** Board spot (units, `lift` units over the board) → canvas css px. */
  toPx: (u: number, v: number, lift?: number) => Point
  /** Canvas css px → the board spot under it. */
  toBoard: (px: number, py: number) => Point
  /** Css px per unit at a spot (across the screen). */
  scaleAt: (u: number, v: number) => number
}

export const flatProjection = (r: BoardRect): BoardProjection => ({
  toPx: (u, v) => ({ x: r.x + u * r.cell, y: r.y + v * r.cell }),
  toBoard: (px, py) => ({ x: (px - r.x) / r.cell, y: (py - r.y) / r.cell }),
  scaleAt: () => r.cell
})

/** The height a finger is read at (units): an egg's waist, so a press on the
 *  egg one sees grabs that egg and the pull does not jump as it starts. */
export const WAIST = 0.3
const RAD = Math.PI / 180
/** How steeply the player looks down on the table from the seat (owner 25 Dec 2026). */
export const ELEVATION = 38 * RAD
/** How far the view may be tipped while walking round the table. */
export const PITCH_MIN = 18 * RAD, PITCH_MAX = 66 * RAD

/** A pinhole camera over the board's middle. */
export interface Camera {
  units: number
  /** Distance to the board's middle (units). */
  dist: number
  /** Focal length (css px). */
  focal: number
  /** Where the board's middle lands (css px, canvas). */
  cx: number
  cy: number
  /** Walked round the table (rad, 0 = the player's seat) and looking down (rad). */
  yaw: number
  pitch: number
}

export const project = (c: Camera, u: number, v: number, lift = 0): Point => {
  const x = u - c.units / 2, z = v - c.units / 2, s = Math.sin(c.yaw), k = Math.cos(c.yaw), X = x * k - z * s, Z = x * s + z * k
  const S = Math.sin(c.pitch), C = Math.cos(c.pitch), depth = c.dist - (lift * S + Z * C)
  return { x: c.cx + (c.focal * X) / depth, y: c.cy - (c.focal * (lift * C - Z * S)) / depth }
}
/** The spot at height `lift` that the pixel shows. */
export const unproject = (c: Camera, px: number, py: number, lift = 0): Point => {
  const S = Math.sin(c.pitch), C = Math.cos(c.pitch), a = (c.cy - py) / c.focal
  // a = (lift·C − Z·S) / (dist − lift·S − Z·C); at the horizon the spot runs away: stay before it
  const den = Math.min(a * C - S, -0.06)
  const Z = (a * (c.dist - lift * S) - lift * C) / den
  const depth = Math.max(0.5, c.dist - (lift * S + Z * C)), X = ((px - c.cx) * depth) / c.focal
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw)
  return { x: X * k + Z * s + c.units / 2, y: -X * s + Z * k + c.units / 2 }
}
/** Css px per unit at a spot, `lift` units up. */
export const scaleAt = (c: Camera, u: number, v: number, lift = WAIST): number =>
  c.focal / (c.dist - (lift * Math.sin(c.pitch) + ((u - c.units / 2) * Math.sin(c.yaw) + (v - c.units / 2) * Math.cos(c.yaw)) * Math.cos(c.pitch)))

/** Room round the squares that must stay in the box: the frame, at its foot (its upper edge is 0.34 out). */
const EDGE = 0.45
/** An egg rises this much (units) over its spot. */
const EGG_HEIGHT = 1
export interface Seat { yaw?: number; pitch?: number; /** Distance in board sides: small = a strong perspective. */ reach?: number }

/**
 * The camera that shows the whole board, every piece on it included, in a box
 * of the canvas: as large as it fits, from whichever side of the table.
 */
export const fitCamera = (units: number, box: { left: number; top: number; width: number; height: number }, seat: Seat = {}): Camera => {
  const c: Camera = { units, dist: (units + 1.5) * (seat.reach ?? 1.5), focal: 1, cx: 0, cy: 0, yaw: seat.yaw ?? 0, pitch: seat.pitch ?? ELEVATION }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  const see = (u: number, v: number, l: number): void => { const p = project(c, u, v, l); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  for (const u of [-EDGE, units + EDGE]) for (const v of [-EDGE, units + EDGE]) see(u, v, -0.42)
  for (const u of [-0.34, units + 0.34]) for (const v of [-0.34, units + 0.34]) see(u, v, 0.1)
  for (const u of [0.4, units - 0.4]) for (const v of [0.4, units - 0.4]) see(u, v, EGG_HEIGHT)
  c.focal = Math.min(box.width / (x1 - x0), box.height / (y1 - y0))
  c.cx = box.left + box.width / 2 - ((x0 + x1) / 2) * c.focal
  c.cy = box.top + box.height / 2 - ((y0 + y1) / 2) * c.focal
  return c
}

export const tiltedProjection = (c: Camera): BoardProjection => ({
  toPx: (u, v, lift = WAIST) => project(c, u, v, lift),
  toBoard: (px, py) => unproject(c, px, py, WAIST),
  scaleAt: (u, v) => scaleAt(c, u, v)
})
