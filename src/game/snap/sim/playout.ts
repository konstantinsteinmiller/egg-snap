// Play one shot to rest on a copy of the world: what the shot guard, the
// idle hint and its ghost demo use. The copy has its own seeded rng, so the
// real world's random stream (spin, fall tumble) is never consumed. Spin and
// tumble do not change where pucks go, so the copy's paths are the real ones.

import type { PuckOwner, SpecialPuckType } from '../types'
import { createRng } from './rng'
import { spentBomb } from './explosion'
import { anyMoving, cloneWorld, launchPuck, livingOnBoard, runTurnMotion, stepWorld } from './world'
import type { World } from './world'

const DT = 1 / 120
const MAX_SIM_S = 6

/** One recorded moment of a ghost replay: every puck that has moved so far. */
export interface GhostFrame {
  pucks: { id: number; x: number; y: number; spin: number; falling: boolean; fallT: number; blasted?: boolean; holed?: boolean }[]
}

export interface Playout {
  ownLost: number
  theirLost: number
  /** The shot touched an enemy puck. */
  hitEnemy: boolean
  /** The shot damaged a crate (#worlds-2): on a blocked opening, the useful move. */
  hitCrate: boolean
  /** Sim seconds until everything rested. */
  seconds: number
  /** Recorded frames (`trace`), one every `traceEvery` steps. */
  frames: GhostFrame[]
  /** Seconds between two frames. */
  frameDt: number
  /** Bombs that went off (`trace`): sim seconds from the launch, centre and radius (units). The ghost player's replay
   *  draws their blasts (stages/ghostShow.ts). */
  blasts?: { t: number; x: number; y: number; r: number }[]
}

export interface PlayoutOptions {
  trace?: boolean
  /** Fixed steps between two recorded frames (default 2: 60 frames/s). */
  traceEvery?: number
  maxSeconds?: number
  /** The special the shot is fired with (#base-43). */
  special?: SpecialPuckType
}

/** Which piece of the other side the shot in flight meets first, and in how long (s); null: none. */
export const firstHit = (world: World, maxSeconds = 3): { id: number; in: number } | null => {
  const shot = world.shot; if (!shot || shot.firstImpact) return null
  const w = cloneWorld(world, createRng(0x5eed)); w.record = true
  for (let i = 0; i < maxSeconds / DT; i++) {
    stepWorld(w, DT)
    for (const e of w.events) if (e.kind === 'impact' && (e.a.id === shot.puckId || e.b.id === shot.puckId)) { const o = e.a.id === shot.puckId ? e.b : e.a; if (o.owner !== shot.shooter) return { id: o.id, in: (i + 1) * DT } }
    w.events.length = 0
    if (!anyMoving(w)) return null
  }
  return null
}

export const playout = (
  world: World, side: PuckOwner, puckId: number, vx: number, vy: number, opts: PlayoutOptions = {}
): Playout => {
  const w = cloneWorld(world, createRng(0x5eed))
  w.record = true
  const foe: PuckOwner = side === 'npc' ? 'player' : 'npc'
  const mineBefore = livingOnBoard(w, side).length
  const foesBefore = livingOnBoard(w, foe).length
  const every = Math.max(1, opts.traceEvery ?? 2)
  const frames: GhostFrame[] = []
  const p = w.pucks.find((q) => q.id === puckId)
  const empty = { ownLost: 0, theirLost: 0, hitEnemy: false, hitCrate: false, seconds: 0, frames, frameDt: every * DT }
  if (!p) return empty
  const moved = new Set<number>([puckId])
  const start = new Map(w.pucks.map((q) => [q.id, { x: q.x, y: q.y }]))
  const snap = (): void => {
    const pucks: GhostFrame['pucks'] = []
    for (const q of w.pucks) {
      if (!moved.has(q.id)) {
        const s = start.get(q.id)
        if (!s || (s.x === q.x && s.y === q.y && !q.falling && q.alive)) continue
        moved.add(q.id)
      }
      if (!q.alive) continue
      pucks.push({ id: q.id, x: q.x, y: q.y, spin: q.spin, falling: q.falling, fallT: q.fallT, blasted: q.blasted, holed: q.holed })
    }
    frames.push({ pucks })
  }
  launchPuck(w, p, vx, vy, side, opts.special)
  w.events.length = 0
  let hitEnemy = false
  let hitCrate = false
  const blasts: { t: number; x: number; y: number; r: number }[] = []
  const steps = Math.round((opts.maxSeconds ?? MAX_SIM_S) / DT)
  let i = 0
  if (opts.trace) snap()
  for (; i < steps; i++) {
    stepWorld(w, DT)
    for (const e of w.events) {
      if (e.kind === 'impact' && (e.a.owner === foe || e.b.owner === foe)) hitEnemy = true
      else if (e.kind === 'crate') hitCrate = true
      else if (e.kind === 'explode' && opts.trace) blasts.push({ t: (i + 1) * DT, x: e.x, y: e.y, r: e.r })
    }
    w.events.length = 0
    if (opts.trace && (i + 1) % every === 0) snap()
    if (!anyMoving(w)) break
  }
  // The between-turn move (a conveyor, Clank's arm) is part of the outcome.
  // Not traced: the ghost demo shows the shot itself.
  runTurnMotion(w, side, DT)
  if (opts.trace) snap()
  return {
    ownLost: mineBefore - livingOnBoard(w, side).length - spentBomb(p),
    theirLost: foesBefore - livingOnBoard(w, foe).length,
    hitEnemy,
    hitCrate,
    seconds: (i + 1) * DT,
    frames,
    frameDt: every * DT,
    ...(opts.trace ? { blasts } : {})
  }
}
