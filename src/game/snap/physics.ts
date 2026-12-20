// ─── snapPhysics ────────────────────────────────────────────────────────────
//
// Pure, side-effect-free physics helpers for the snap/carrom duel. Kept apart
// from the Vue composable so they can be unit-tested in isolation (no DOM, no
// reactivity). All math is in BOARD UNITS (the 8×8 board spans [0,8]×[0,8]).

import type { Puck, SnapResult } from '@/game/snap/types'

/** Side length of the board in board units. */
export const BOARD_UNITS = 8

// ── Tunables (board units; velocity is units/second) ──
/** Max useful slingshot pull length; pulling further does not add power. */
export const MAX_PULL = 3.2
/** Velocity a full-power launch imparts. */
export const MAX_LAUNCH_SPEED = 27
/** Minimum pull length (board units) below which a release is treated as a tap/cancel. */
export const MIN_PULL = 0.18
/** Velocity decay per second (exponential): v *= e^(-FRICTION_K * dt). */
export const FRICTION_K = 1.55
/** Speed below which a puck is snapped to a dead stop. */
export const STOP_SPEED = 0.22
/** Bounciness of puck-puck collisions (0..1). */
export const RESTITUTION = 0.92
/** Default puck radius in board units (~0.4 cell ⇒ 0.8-cell diameter). */
export const PUCK_RADIUS = 0.4

/**
 * A puck has fallen off when its CENTRE crosses any board boundary — that is
 * exactly the "more than 50% over the edge" rule, because a puck whose centre
 * sits on the boundary is precisely half-over.
 */
/** The frame round the squares is part of the field (owner 2026-12-20): a
 *  puck falls once its centre passes the frame's OUTER edge, this many units
 *  past the squares. The renderer draws the frame exactly this wide. */
export const FRAME_UNITS = 0.32

export const isCenterOffBoard = (x: number, y: number, units = BOARD_UNITS): boolean =>
  x < -FRAME_UNITS || x > units + FRAME_UNITS || y < -FRAME_UNITS || y > units + FRAME_UNITS

/** Squared distance — avoids a sqrt in the broad-phase overlap test. */
export const dist2 = (ax: number, ay: number, bx: number, by: number): number => {
  const dx = ax - bx
  const dy = ay - by
  return dx * dx + dy * dy
}

/**
 * Convert a slingshot pull vector into a launch velocity. The puck launches in
 * the OPPOSITE direction of the pull (drag back, release forward), with speed
 * proportional to pull length clamped at `maxPull`.
 *
 * Returns `null` for a pull shorter than `MIN_PULL` (a tap → cancel).
 */
export const launchVelocity = (
  pullDx: number,
  pullDy: number,
  maxPull = MAX_PULL,
  maxSpeed = MAX_LAUNCH_SPEED,
  minPull = MIN_PULL
): { vx: number; vy: number; power: number } | null => {
  const mag = Math.hypot(pullDx, pullDy)
  if (mag < minPull) return null
  const power = Math.min(mag / maxPull, 1)
  const speed = power * maxSpeed
  // Opposite direction of the pull.
  const nx = -pullDx / mag
  const ny = -pullDy / mag
  return { vx: nx * speed, vy: ny * speed, power }
}

/** Apply one fixed-step of exponential friction to a velocity component set. */
export const applyFriction = (
  vx: number,
  vy: number,
  dt: number,
  k = FRICTION_K,
  stop = STOP_SPEED
): { vx: number; vy: number; moving: boolean } => {
  const decay = Math.exp(-k * dt)
  let nvx = vx * decay
  let nvy = vy * decay
  if (Math.hypot(nvx, nvy) < stop) {
    nvx = 0
    nvy = 0
  }
  return { vx: nvx, vy: nvy, moving: nvx !== 0 || nvy !== 0 }
}

/**
 * Resolve a circle-circle collision between two pucks IF they overlap. Mutates
 * both pucks' positions (separation) and velocities (impulse along the contact
 * normal, equal-mass-aware). Returns the impact speed (relative normal speed)
 * when a collision was processed, else 0 — callers use the magnitude for
 * spark/sound intensity.
 *
 * A `glue` puck that has come to rest acts as an immovable anchor: it absorbs
 * the impulse without moving, so it cannot be displaced.
 */
/** A glue puck at rest is stuck to the table (#base-45). */
export const isAnchored = (p: Puck): boolean => p.special === 'glue' && p.vx === 0 && p.vy === 0

export const resolveCollision = (a: Puck, b: Puck, restitution = RESTITUTION): number => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const rsum = a.radius + b.radius
  const d2 = dx * dx + dy * dy
  if (d2 >= rsum * rsum || d2 === 0) return 0

  const d = Math.sqrt(d2)
  const nx = dx / d
  const ny = dy / d

  // ── Positional separation so they no longer overlap. Anchored glue pucks
  //    do not move, so the mobile puck takes the full correction.
  const overlap = rsum - d
  const aAnchor = isAnchored(a)
  const bAnchor = isAnchored(b)
  if (aAnchor && !bAnchor) {
    b.x += nx * overlap
    b.y += ny * overlap
  } else if (bAnchor && !aAnchor) {
    a.x -= nx * overlap
    a.y -= ny * overlap
  } else {
    a.x -= nx * (overlap / 2)
    a.y -= ny * (overlap / 2)
    b.x += nx * (overlap / 2)
    b.y += ny * (overlap / 2)
  }

  // Relative velocity along the normal.
  const rvx = b.vx - a.vx
  const rvy = b.vy - a.vy
  const relNormal = rvx * nx + rvy * ny
  // Already separating — nothing to do (but the separation above still stands).
  if (relNormal > 0) return 0

  // Per-side inverse mass: an anchored glue puck behaves as infinite mass
  // (inverse mass 0), so a head-on strike reflects off it instead of merely
  // slowing the striker.
  const invA = aAnchor ? 0 : 1 / a.mass
  const invB = bAnchor ? 0 : 1 / b.mass
  const denom = invA + invB
  if (denom === 0) return Math.abs(relNormal) // both anchored — nothing moves

  const j = (-(1 + restitution) * relNormal) / denom
  if (!aAnchor) {
    a.vx -= j * nx * invA
    a.vy -= j * ny * invA
  }
  if (!bAnchor) {
    b.vx += j * nx * invB
    b.vy += j * ny * invB
  }
  return Math.abs(relNormal)
}

/**
 * The end-of-match outcome from the player's perspective, or `null` when the
 * match should continue. Both sides at zero → draw (e.g. a final overshoot that
 * also clears the last enemy puck).
 */
export const outcomeFor = (playerAlive: number, npcAlive: number): SnapResult | null => {
  if (playerAlive > 0 && npcAlive > 0) return null
  if (playerAlive === 0 && npcAlive === 0) return 'draw'
  if (npcAlive === 0) return 'win'
  return 'lose'
}
