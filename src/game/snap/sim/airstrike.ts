// The Air Strike (owner 22 Dec 2026, #Event-Analysis): an extra move outside the
// turn order. A toy airship with the player's own puck in the cockpit crosses
// the board along one lane over the egg's pucks. The player releases its bomb
// with a tap, a click or Space: it falls where the airship is and goes off with
// a moderate blast, big enough for one puck when it lands on one, two to four
// when it lands between them, and only a small push round it. If the player
// never taps, the airship drops it itself on the LAST egg piece it flies over,
// a precise one-puck kill. An airstrike blast never destroys a boss: the boss
// is pushed like a puck just outside the blast.
//
// Plain sim: no DOM, deterministic, driven by SnapMatch's fixed step.

import { isBossUnit } from '../stages/units'
import type { Puck } from '../types'
import type { PendingBlast } from './explosion'
import type { World } from './world'

/** Blast radius of a released bomb (units, from where it lands): pucks sit about
 *  1 apart, so a bomb on one puck takes only it, one between three or four of
 *  them (0.58-0.71 from each) takes them all. */
export const AIRSTRIKE_BLAST = 0.78
/** Blast radius of the airship's own precise drop: only the puck it lands on. */
export const AIRSTRIKE_PRECISE_BLAST = 0.3
/** The push round an airstrike blast, as a share of the bomb's. */
export const AIRSTRIKE_SHOVE = 0.35
/** A piece within this distance of the lane is flown over. */
export const AIRSTRIKE_LANE = 0.6
/** How long the airship takes to cross the board edge to edge (s). */
export const AIRSTRIKE_CROSS_S = 2.8
/** It starts and ends this far outside the board (units), unless the host
 *  says how far the screen reaches (it flies in and out at the screen edges). */
export const AIRSTRIKE_MARGIN = 1.4
/** Half the airship's drawn length (units): it is gone once its centre is this far past the screen edge. */
export const AIRSHIP_HALF = 0.95

/** How far the flight reaches past each side of the board (units). */
export interface StrikeMargins { left: number; right: number }
/** A released bomb's fall (s). */
export const AIRSTRIKE_FALL_S = 0.42
/** The blast's `by`: no puck carries it. */
export const AIRSTRIKE_ID = -77

export interface StrikePath {
  /** The lane's height at the board's middle (board units). */
  y: number
  /** The lane's slant over the board (units of y per unit of x), fitted through
   *  the egg's pieces it passes: it flies level outside the board. */
  tilt: number
  /** +1 flies left to right, -1 right to left. */
  dir: 1 | -1
  x0: number
  x1: number
  /** Units per second. */
  speed: number
  /** The egg piece the airship bombs by itself (the last one it flies over). */
  autoId: number
}

export interface StrikeState {
  path: StrikePath
  /** Seconds since the airship appeared. */
  t: number
  /** Where the bomb was released and when (sim time), once it is. */
  drop: { x: number; y: number; at: number; auto: boolean } | null
  /** The bomb went off. */
  landed: boolean
}

const onBoard = (w: World, p: Puck): boolean => p.alive && !p.falling && p.x >= 0 && p.y >= 0 && p.x <= w.units && p.y <= w.units

/** The egg's pieces an airstrike can take: every living one but a boss. */
export const strikeTargets = (w: World): Puck[] => w.pucks.filter((p) => p.owner === 'npc' && onBoard(w, p) && !isBossUnit(p.unit))

/**
 * The lane over the egg's pieces: the line that flies over the most of them,
 * preferring a lane between two rows (where a lucky drop takes several). Null
 * when there is nothing to bomb (no egg piece but a boss).
 */
export const planStrikePath = (w: World, rng: () => number = w.rng, margins?: StrikeMargins | null): StrikePath | null => {
  const foes = strikeTargets(w)
  if (!foes.length) return null
  const ys = new Set<number>()
  for (const a of foes) {
    ys.add(a.y)
    for (const b of foes) if (b.id > a.id && Math.abs(a.y - b.y) < 1.3) ys.add((a.y + b.y) / 2)
  }
  let best = { y: foes[0]!.y, score: -1 }
  for (const y of ys) {
    let score = 0
    for (const p of foes) {
      const d = Math.abs(p.y - y)
      if (d <= AIRSTRIKE_LANE) score += 1
      else if (d <= AIRSTRIKE_BLAST + p.radius) score += 0.5
    }
    if (score > best.score + 1e-9) best = { y, score }
  }
  const dir: 1 | -1 = rng() < 0.5 ? 1 : -1
  // Slant the lane a little through the pieces round it (owner 22 Dec 2026:
  // the flight follows where the pieces stand), never more than AIRSTRIKE_TILT.
  const near = foes.filter((p) => Math.abs(p.y - best.y) <= AIRSTRIKE_LANE + 0.5)
  const { y, tilt } = fitLane(near, best.y, w.units)
  const path0 = { y, tilt }
  const lane = foes.filter((p) => Math.abs(p.y - laneY(path0, p.x, w.units)) <= AIRSTRIKE_LANE)
  const pool = lane.length ? lane : near
  // the last one along the flight
  const auto = pool.reduce((a, p) => (dir * p.x > dir * a.x ? p : a), pool[0]!)
  const left = Math.max(AIRSTRIKE_MARGIN, margins?.left ?? 0)
  const right = Math.max(AIRSTRIKE_MARGIN, margins?.right ?? 0)
  const x0 = dir > 0 ? -left : w.units + right
  const x1 = dir > 0 ? w.units + right : -left
  // the same speed on every screen: a wider one only adds the flight off the board
  return { y, tilt, dir, x0, x1, speed: (w.units + 2 * AIRSTRIKE_MARGIN) / AIRSTRIKE_CROSS_S, autoId: auto.id }
}

/** The steepest slant a lane takes (units of y per unit of x). */
export const AIRSTRIKE_TILT = 0.22

/** A least-squares line through the pieces (their mean, a clamped slope); level
 *  for fewer than two pieces or pieces stacked in one column. */
const fitLane = (pieces: readonly Puck[], y0: number, units: number): { y: number; tilt: number } => {
  if (pieces.length < 2) return { y: y0, tilt: 0 }
  const mx = pieces.reduce((a, p) => a + p.x, 0) / pieces.length
  const my = pieces.reduce((a, p) => a + p.y, 0) / pieces.length
  let sxx = 0, sxy = 0
  for (const p of pieces) { sxx += (p.x - mx) ** 2; sxy += (p.x - mx) * (p.y - my) }
  if (sxx < 1) return { y: y0, tilt: 0 }
  const tilt = Math.max(-AIRSTRIKE_TILT, Math.min(AIRSTRIKE_TILT, sxy / sxx))
  // through the pieces' mean, as the height at the board's middle; kept near the chosen lane
  const mid = my + tilt * (units / 2 - mx)
  return { y: Math.max(y0 - 0.5, Math.min(y0 + 0.5, mid)), tilt }
}

/** The lane's height at `x` (units): slanted over the board, level past its sides. */
export const laneY = (path: { y: number; tilt: number }, x: number, units: number): number =>
  path.y + path.tilt * (Math.max(0, Math.min(units, x)) - units / 2)

/** The lane's height under the airship now. */
export const strikeY = (s: StrikeState, units: number): number => laneY(s.path, strikeX(s), units)

/** The airship's position along its lane now. */
export const strikeX = (s: StrikeState): number => s.path.x0 + s.path.dir * s.path.speed * s.t

/** The airship has left the board on the far side. */
export const strikeGone = (s: StrikeState): boolean => s.path.dir * (strikeX(s) - s.path.x1) >= 0

const queueBlast = (w: World, x: number, y: number, r: number): void => {
  const b: PendingBlast = { x, y, r, at: w.time + AIRSTRIKE_FALL_S, by: AIRSTRIKE_ID, owner: 'player', shove: AIRSTRIKE_SHOVE, spareBoss: true }
  w.blasts.push(b)
}

/** The player releases the bomb where the airship is: false once it is gone. */
export const releaseStrike = (w: World, s: StrikeState): boolean => {
  if (s.drop || strikeGone(s)) return false
  const x = strikeX(s)
  const y = laneY(s.path, x, w.units)
  s.drop = { x, y, at: w.time, auto: false }
  queueBlast(w, x, y, AIRSTRIKE_BLAST)
  return true
}

/** One fixed step of the flight: the airship moves on and bombs its target by
 *  itself when it is over it and nothing was released. */
export const stepStrike = (w: World, s: StrikeState, dt: number): void => {
  s.t += dt
  if (s.drop) {
    if (!s.landed && !w.blasts.some((b) => b.by === AIRSTRIKE_ID)) s.landed = true
    return
  }
  const target = w.pucks.find((p) => p.id === s.path.autoId && onBoard(w, p))
  if (!target) return
  if (s.path.dir * (strikeX(s) - target.x) >= 0) {
    s.drop = { x: target.x, y: target.y, at: w.time, auto: true }
    queueBlast(w, target.x, target.y, AIRSTRIKE_PRECISE_BLAST)
  }
}

/** The bomb in the air: progress 0 → 1 from release to landing, else null. */
export const strikeBombFall = (w: World, s: StrikeState): number | null =>
  s.drop && !s.landed ? Math.min(1, Math.max(0, (w.time - s.drop.at) / AIRSTRIKE_FALL_S)) : null
