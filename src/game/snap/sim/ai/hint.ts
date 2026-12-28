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
import { ahead, launchable, livePeriod } from '../world'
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
  done: (Evaluated & { holds?: number })[]
  /** A board that never stands still (Clank's arm): how it will be later on. The hint stays up until the player shoots,
   *  so it prefers a shot that works at any of these moments too (`holds`: at how many). */
  later: World[]
  /** A good shot whose later moments are being tried, one playout at a time, and the next of them. */
  check?: { e: Evaluated & { holds?: number }; k: number }
  /** Only shots of this puck. */
  puckId?: number
  /** The finer fan has been added (or was not needed). */
  wide?: boolean
}

/** Playouts tried at the end to find a shot that touches an enemy. */
const MAX_CONFIRM = 12

/** The moments of one round of a moving element a hint is tried at, besides now. */
const LATER = [0.2, 0.4, 0.6, 0.8]

/** `puckId`: only shots of that puck (the lesson answers a tap on it, game/snap/onboarding.ts). */
export const beginHint = (world: World, side: PuckOwner, seed = 0x41a7, puckId?: number): HintJob => {
  const rng: Rng = createRng(seed), period = livePeriod(world)
  world = ahead(world, 0) // (a board on the move: this moment of it)
  const all = candidateShots(world, side, rng)
  const own = puckId === undefined ? all : all.filter((c) => c.puckId === puckId)
  return { world, side, later: period ? LATER.map((k) => ahead(world, period * k)) : [], todo: own.length ? own : all, done: [], puckId: own.length ? puckId : undefined }
}

/** Reaches an enemy and loses nobody. */
const good = (e: Evaluated): boolean => !!e.foeHits && e.ownLost === 0

/** The planner's few aims per line can all miss a gap between two walls, or only find trades (stage 3's two rows,
 *  27 Dec 2026: on 3 of 10 boards the hand showed a shot that touches nobody, with some 40 good ones there). Then every
 *  puck tries a fan round its nearest enemy; the first good shot ends the search. */
const FAN_DEG = [0, 24, -24, 16, -16, 8, -8], FAN_POWER = 0.85 // (wide ones first: it is the straight lanes that are shut)
const fan = ({ world, side, puckId }: HintJob): Candidate[] => {
  const foes = world.pucks.filter((q) => q.alive && !q.falling && q.owner !== side)
  const mine = launchable(world, side).filter((p) => puckId === undefined || p.id === puckId)
  if (!foes.length) return []
  const aims = mine.map((p) => { const e = foes.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a)); return { p, a: Math.atan2(e.y - p.y, e.x - p.x) } })
  return FAN_DEG.flatMap((deg) => aims.map(({ p, a }) => ({ puckId: p.id, angle: a + deg * Math.PI / 180, power: FAN_POWER, key: `fan${p.id}` })))
}

/** Good shots compared on a board that never stands still: each costs a playout for every later moment as well. */
const ENOUGH = 8

export const workHint = (job: HintJob, n = 2): void => {
  for (let i = 0; i < n && hintPending(job); i++) {
    if (job.check) {
      const { e, k } = job.check; if (good(evaluateCandidate(job.later[k]!, job.side, e))) e.holds = (e.holds ?? 0) + 1
      job.check = k + 1 < job.later.length ? { e, k: k + 1 } : undefined; if (!job.check && job.done.filter(good).length >= ENOUGH) job.todo = []
      continue
    }
    const e: HintJob['done'][number] = evaluateCandidate(job.world, job.side, job.todo.shift()!); job.done.push(e)
    if (good(e)) { if (job.later.length) job.check = { e, k: 0 }; else if (job.wide) job.todo = [] }
  }
  // (no fan on a board that never stands still: the next search meets the arm somewhere else)
  if (!hintPending(job) && !job.wide) { job.wide = true; if (!job.later.length && !job.done.some(good)) job.todo = fan(job) }
}

/** Has it found a shot worth showing? If not, `finishHint` would only play out quiet ones. */
export const hintFound = (job: HintJob): boolean => job.done.some(good)

export const hintPending = (job: HintJob): boolean => job.todo.length > 0 || !!job.check

export const finishHint = (job: HintJob): HintPlan | null => {
  while (hintPending(job)) workHint(job, 8)
  const safe = job.done.filter((e) => e.ownLost === 0)
  // Shots that reach an enemy first: by score alone the quiet ones can fill every place that is tried below (stage 3
  // since its two rows, 27 Dec 2026: on 3 of 10 boards the hand showed a shot that touches nobody).
  const reach = (e: HintJob['done'][number]): number => (e.foeHits ? 1 + (e.holds ?? 0) : 0)
  const pool = (safe.length ? safe : job.done).slice().sort((a, b) => reach(b) - reach(a) || b.score - a.score || a.power - b.power)
  let fallback: HintPlan | null = null
  // A blocked opening (crates, #worlds-2): no safe shot reaches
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
