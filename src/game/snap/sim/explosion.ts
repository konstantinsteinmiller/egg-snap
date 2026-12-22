// The explosion system (#base-21). A bomb unit goes off at its first contact
// (with a puck, a wall or a bumper): every unit within the blast radius of
// the contact point is destroyed, units just outside are shoved away, and a
// bomb caught in a blast goes off a moment later (chain reaction). Destroyed
// units count as knocked off; if both sides lose their last unit in the same
// shot, the match is a draw (`outcomeFor`).
//
// Plain sim: no DOM, deterministic, cloned with the world for the lookahead.

import type { Puck, PuckOwner } from '../types'
import { isAnchored } from '../physics'
import { isBossUnit, unitType } from '../stages/units'
import type { World } from './world'

/** Delay before a bomb caught in a blast goes off (s): reads as a chain. */
export const CHAIN_DELAY = 0.14
/** Shove ring: from the blast radius out to this multiple of it. */
export const SHOVE_REACH = 2.2
/** Shove speed at the blast radius (units/s), fading to 0 at the ring's edge. */
export const SHOVE_SPEED = 9
/** Blast radius of the Bomb Puck special (#base-44): the bomb unit's. */
export const SPECIAL_BOMB_BLAST = 1.25

/** A bomb unit, or a puck shot with the Bomb Puck special. */
const isBomb = (p: Puck): boolean => p.unit === 'bomb' || p.special === 'bomb'

export interface PendingBlast {
  x: number
  y: number
  r: number
  /** Sim time it goes off. */
  at: number
  /** The bomb's id and owner. */
  by: number
  owner: PuckOwner
  /** The push round it, as a share of SHOVE_SPEED (an airstrike pushes less). */
  shove?: number
  /** A boss caught in it is pushed, not destroyed (an airstrike). */
  spareBoss?: boolean
}

/** A launched bomb that went off did its job: it is spent, not lost. The
 *  shot guard, the hint and the planner count own losses without it. */
export const spentBomb = (shot: Puck | undefined): number => (shot && isBomb(shot) && shot.lit ? 1 : 0)

/** Bombs not yet gone off. */
export const isLiveBomb = (p: Puck): boolean =>
  isBomb(p) && p.alive && !p.falling && !p.lit

/** Blast radius of a bomb unit or a Bomb Puck. */
export const blastRadius = (p: Puck): number =>
  p.unit === 'bomb' ? unitType(p.unit).blast ?? SPECIAL_BOMB_BLAST : SPECIAL_BOMB_BLAST

/** Light a bomb: it goes off at (x, y) after `delay` seconds. */
export const detonate = (w: World, bomb: Puck, x: number, y: number, delay = 0): void => {
  if (bomb.lit || !bomb.alive) return
  bomb.lit = true
  const r = blastRadius(bomb)
  w.blasts.push({ x, y, r, at: w.time + delay, by: bomb.id, owner: bomb.owner })
}

/** A unit touched something at (x, y): a bomb goes off there. */
export const touch = (w: World, p: Puck, x: number, y: number): void => {
  if (isLiveBomb(p)) detonate(w, p, x, y)
}

const destroy = (w: World, p: Puck, spent = false): void => {
  p.falling = true
  p.blasted = true
  p.fallT = 0
  p.vx = 0
  p.vy = 0
  p.fallDirX = 0
  p.fallDirY = 0
  p.spinVel = (w.rng() - 0.5) * 30
  if (w.record) w.events.push(spent ? { kind: 'blasted', puck: p, spent } : { kind: 'blasted', puck: p })
}

const goOff = (w: World, b: PendingBlast): void => {
  if (w.record) w.events.push({ kind: 'explode', x: b.x, y: b.y, r: b.r, owner: b.owner })
  for (const m of w.mechanics) m.def.onBlast?.({ world: w, state: m.state, params: m.params }, b.x, b.y, b.r)
  for (const p of w.pucks) {
    if (!p.alive || p.falling) continue
    const dx = p.x - b.x
    const dy = p.y - b.y
    const d = Math.hypot(dx, dy)
    const u = unitType(p.unit)
    if (p.id === b.by || (d < b.r && !u.blastProof && !(b.spareBoss && isBossUnit(p.unit)))) {
      // A live bomb caught in the blast goes off a moment later, where it sits.
      if (p.id !== b.by && isLiveBomb(p)) detonate(w, p, p.x, p.y, CHAIN_DELAY)
      destroy(w, p, p.id === b.by)
      continue
    }
    const reach = b.r * SHOVE_REACH
    // A stuck glue puck is not shoved (#base-45).
    if (d >= reach || isAnchored(p)) continue
    const k = d < b.r ? 1 : 1 - (d - b.r) / (reach - b.r)
    const nx = d > 1e-6 ? dx / d : 0
    const ny = d > 1e-6 ? dy / d : 1
    const v = (SHOVE_SPEED * (b.shove ?? 1) * k) / p.mass
    p.vx += nx * v
    p.vy += ny * v
    p.trail = Math.max(p.trail, 0.6)
  }
}

/** Set off every blast that is due (called at the end of each fixed step). */
export const stepBlasts = (w: World): void => {
  if (!w.blasts.length) return
  // A blast can light further bombs: loop until nothing more is due now.
  for (let guard = 0; guard < 64; guard++) {
    const due = w.blasts.filter((b) => b.at <= w.time + 1e-9)
    if (!due.length) return
    w.blasts = w.blasts.filter((b) => b.at > w.time + 1e-9)
    for (const b of due) goOff(w, b)
  }
}
