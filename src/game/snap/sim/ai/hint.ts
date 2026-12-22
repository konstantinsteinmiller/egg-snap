// The idle hint's shot (#base-17): the lookahead's best shot for the player,
// without noise, so following the lesson's hand hits an enemy. It reuses the
// planner's candidates and scoring, prefers shots that lose no own puck, and
// keeps the best one whose playout actually touches an enemy. The playout's
// recorded frames are the ghost demo (#base-16).
//
// Work is spread like the NPC's: `beginHint` at the start of the player's
// turn, `workHint` a few candidates per fixed step during the idle wait,
// `finishHint` completes the rest. It runs on its own rng so the match's
// random stream is untouched.

import type { PuckOwner } from '../../types'
import { createRng } from '../rng'
import type { Rng } from '../rng'
import { playout } from '../playout'
import type { Playout } from '../playout'
import type { World } from '../world'
import { candidateShots, evaluateCandidate } from './planner'
import type { Candidate, Evaluated } from './planner'
import { MAX_LAUNCH_SPEED } from '../../physics'

export interface HintPlan {
  puckId: number
  /** Puck position when planned (units). */
  x: number
  y: number
  /** Launch direction (radians, board space) and power 0..1. */
  angle: number
  power: number
  /** The shot played out, with ghost frames. */
  play: Playout
}

export interface HintJob {
  world: World
  side: PuckOwner
  todo: Candidate[]
  done: Evaluated[]
}

/** Playouts tried at the end to find a shot that touches an enemy. */
const MAX_CONFIRM = 12

/** `puckId`: only shots of that puck (the lesson answers a tap on it, game/snap/onboarding.ts). */
export const beginHint = (world: World, side: PuckOwner, seed = 0x41a7, puckId?: number): HintJob => {
  const rng: Rng = createRng(seed)
  const all = candidateShots(world, side, rng)
  const own = puckId === undefined ? all : all.filter((c) => c.puckId === puckId)
  return { world, side, todo: own.length ? own : all, done: [] }
}

export const workHint = (job: HintJob, n = 2): void => {
  for (let i = 0; i < n && job.todo.length; i++) job.done.push(evaluateCandidate(job.world, job.side, job.todo.shift()!))
}

export const hintPending = (job: HintJob): boolean => job.todo.length > 0

export const finishHint = (job: HintJob): HintPlan | null => {
  while (job.todo.length) workHint(job, 8)
  const safe = job.done.filter((e) => e.ownLost === 0)
  const pool = (safe.length ? safe : job.done).slice().sort((a, b) => b.score - a.score || a.power - b.power)
  let fallback: HintPlan | null = null
  // A blocked opening (crates, Clank's arm, #worlds-2/6): no safe shot reaches
  // an enemy, so the hint shows the move that opens a lane, a crate hit.
  let opener: HintPlan | null = null
  for (const c of pool.slice(0, MAX_CONFIRM)) {
    const p = job.world.pucks.find((q) => q.id === c.puckId)
    if (!p) continue
    const speed = c.power * MAX_LAUNCH_SPEED
    const play = playout(job.world, job.side, c.puckId, Math.cos(c.angle) * speed, Math.sin(c.angle) * speed, { trace: true })
    const plan: HintPlan = { puckId: c.puckId, x: p.x, y: p.y, angle: c.angle, power: c.power, play }
    if (play.hitEnemy && play.ownLost === 0) return plan
    if (play.hitCrate && play.ownLost === 0) opener ??= plan
    fallback ??= plan
  }
  if (opener) return opener
  // Look further for a crate hit before settling for the plain fallback.
  for (const c of pool.slice(MAX_CONFIRM, MAX_CONFIRM * 3)) {
    const p = job.world.pucks.find((q) => q.id === c.puckId)
    if (!p) continue
    const speed = c.power * MAX_LAUNCH_SPEED
    const play = playout(job.world, job.side, c.puckId, Math.cos(c.angle) * speed, Math.sin(c.angle) * speed, { trace: true })
    if ((play.hitEnemy || play.hitCrate) && play.ownLost === 0) return { puckId: c.puckId, x: p.x, y: p.y, angle: c.angle, power: c.power, play }
  }
  return fallback
}
