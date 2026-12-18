// The DOM-free Snap world: pucks on a square board, one fixed physics step
// (movement, friction, puck-puck collisions, "falls off when the centre
// crosses the edge"), mechanic hooks and an event list the host drains.
// No Vue, no canvas, no timers: it runs in plain Node, in vitest without
// jsdom, inside the NPC's lookahead and in the balance harness.
//
// Coordinates are BOARD UNITS (board = [0, units]², 1 unit = 1 cell).

import type { Puck, PuckOwner } from '../types'
import { FRICTION_K, applyFriction, isCenterOffBoard, resolveCollision } from '../physics'
import type { StageDef } from '../stages/types'
import { canLaunch, unitType } from '../stages/units'
import { ctxOf, getMechanic } from './mechanics'
import { stepBlasts, touch } from './explosion'
import type { PendingBlast } from './explosion'
import type { MechanicInstance } from './mechanics'
import type { Rng } from './rng'

/** Fall animation duration (s): a puck over the edge is removed after it. */
export const FALL_TIME = 0.7

export type SimEvent =
  | { kind: 'launch'; puck: Puck; shooter: PuckOwner }
  | { kind: 'impact'; a: Puck; b: Puck; x: number; y: number; impact: number }
  | { kind: 'fall'; puck: Puck; x: number; y: number }
  | { kind: 'fallen'; puck: Puck }
  /** A bomb went off (#base-21). */
  | { kind: 'explode'; x: number; y: number; r: number; owner: PuckOwner }
  /** A unit destroyed by a blast (it pops; 'fallen' follows when it is gone). */
  | { kind: 'blasted'; puck: Puck }
  /** A puck hit a wall (#base-22). */
  | { kind: 'wall'; puck: Puck; x: number; y: number; impact: number }
  /** A puck hit a bumper (#base-23); `index` is the post. */
  | { kind: 'bump'; puck: Puck; x: number; y: number; impact: number; index: number }

export interface ShotInfo {
  puckId: number
  shooter: PuckOwner
  firstImpact: boolean
}

export interface World {
  units: number
  pucks: Puck[]
  /** Sim seconds since the world was made. */
  time: number
  nextId: number
  rng: Rng
  mechanics: MechanicInstance[]
  /** The shot in flight, or null. */
  shot: ShotInfo | null
  /** Pucks that finished falling off, per owner. */
  knockedOff: Record<PuckOwner, number>
  /** Filled by `stepWorld`; the host drains it. Lookahead clones ignore it. */
  events: SimEvent[]
  /** False in lookahead clones: no events are recorded. */
  record: boolean
  /** Bombs lit and about to go off (#base-21). */
  blasts: PendingBlast[]
}

export interface WorldOptions {
  rng?: Rng
  skins?: { player?: string; npc?: string }
}

export const makePuck = (world: World, owner: PuckOwner, x: number, y: number, skin: string, unit?: Puck['unit']): Puck => {
  const u = unitType(unit)
  return {
    id: world.nextId++, owner, x, y, vx: 0, vy: 0, radius: u.radius, mass: u.mass, alive: true,
    special: 'normal', unit: unit ?? 'normal', skin, falling: false, fallT: 0, fallDirX: 0, fallDirY: 0, spin: 0, spinVel: 0, trail: 0
  }
}

export const createWorld = (stage: StageDef, opts: WorldOptions = {}): World => {
  const world: World = {
    units: stage.units ?? 8,
    pucks: [],
    time: 0,
    nextId: 1,
    rng: opts.rng ?? Math.random,
    mechanics: [],
    shot: null,
    knockedOff: { player: 0, npc: 0 },
    events: [],
    record: true,
    blasts: []
  }
  const playerSkin = opts.skins?.player ?? 'classic'
  const npcSkin = opts.skins?.npc ?? 'classic'
  // Interleaved npc/player, as the old engine built them (draw order).
  const n = Math.max(stage.formation.player.length, stage.formation.npc.length)
  for (let i = 0; i < n; i++) {
    const e = stage.formation.npc[i]
    const p = stage.formation.player[i]
    if (e) world.pucks.push(makePuck(world, 'npc', e.x, e.y, npcSkin, e.unit))
    if (p) world.pucks.push(makePuck(world, 'player', p.x, p.y, playerSkin, p.unit))
  }
  for (const m of stage.mechanics ?? []) {
    const def = getMechanic(m.id)
    if (!def) throw new Error(`stage ${stage.id}: unknown mechanic "${m.id}"`)
    const params = m.params ?? {}
    world.mechanics.push({ def, params, state: def.setup ? def.setup(world, params) : undefined })
  }
  return world
}

/** A deep copy for lookahead: same pucks and mechanic state, no events. */
export const cloneWorld = (w: World, rng?: Rng): World => ({
  units: w.units,
  pucks: w.pucks.map((p) => ({ ...p })),
  time: w.time,
  nextId: w.nextId,
  rng: rng ?? w.rng,
  mechanics: w.mechanics.map((m) => ({
    def: m.def,
    params: m.params,
    state: m.state === undefined ? undefined : m.def.clone ? m.def.clone(m.state) : structuredClone(m.state)
  })),
  shot: w.shot ? { ...w.shot } : null,
  knockedOff: { ...w.knockedOff },
  events: [],
  record: false,
  blasts: w.blasts.map((b) => ({ ...b }))
})

export const livingOnBoard = (w: World, owner: PuckOwner): Puck[] =>
  w.pucks.filter((p) => p.owner === owner && p.alive && !p.falling)

/** Units their owner can flick this turn (not the immovable boss egg). */
export const launchable = (w: World, owner: PuckOwner): Puck[] =>
  w.pucks.filter((p) => p.owner === owner && p.alive && !p.falling && canLaunch(p))

export const anyMoving = (w: World): boolean =>
  w.blasts.length > 0 || w.pucks.some((p) => p.alive && (p.falling || p.vx !== 0 || p.vy !== 0))

export const nearestEdge = (x: number, y: number, units: number): { dist: number; nx: number; ny: number } => {
  const dl = x, dr = units - x, dt = y, db = units - y
  const m = Math.min(dl, dr, dt, db)
  if (m === dl) return { dist: m, nx: -1, ny: 0 }
  if (m === dr) return { dist: m, nx: 1, ny: 0 }
  if (m === dt) return { dist: m, nx: 0, ny: -1 }
  return { dist: m, nx: 0, ny: 1 }
}

const emit = (w: World, e: SimEvent): void => { if (w.record) w.events.push(e) }
/** For mechanics: record an event (ignored in lookahead clones). */
export const emitEvent = emit

/** Give a puck its launch velocity and mark the shot in flight. */
export const launchPuck = (w: World, p: Puck, vx: number, vy: number, shooter: PuckOwner): void => {
  const k = unitType(p.unit).launch ?? 1
  p.vx = vx * k
  p.vy = vy * k
  p.spinVel = (w.rng() - 0.5) * 18
  p.trail = 1
  for (const q of w.pucks) q.boosts = 0
  w.shot = { puckId: p.id, shooter, firstImpact: false }
  emit(w, { kind: 'launch', puck: p, shooter })
}

/** One fixed physics step. */
export const stepWorld = (w: World, dt: number): void => {
  w.time += dt
  const pucks = w.pucks
  for (const p of pucks) {
    if (!p.alive) continue
    if (p.falling) {
      if (p.blasted) {
        // A destroyed unit pops in place, a little faster than a fall.
        p.fallT += dt / (FALL_TIME * 0.6)
        p.spin += p.spinVel * dt
        if (p.fallT >= 1) {
          p.alive = false
          p.falling = false
          w.knockedOff[p.owner] += 1
          emit(w, { kind: 'fallen', puck: p })
        }
        continue
      }
      p.x += p.fallDirX * dt * 1.5
      p.y += p.fallDirY * dt * 1.5
      p.fallT += dt / FALL_TIME
      p.spin += p.spinVel * dt
      if (p.fallT >= 1) {
        p.alive = false
        p.falling = false
        w.knockedOff[p.owner] += 1
        emit(w, { kind: 'fallen', puck: p })
      }
      continue
    }
    if (p.vx === 0 && p.vy === 0) continue
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.spin += p.spinVel * dt
    p.spinVel *= 0.985
    const fr = unitType(p.unit).friction
    const f = fr === 1 ? applyFriction(p.vx, p.vy, dt) : applyFriction(p.vx, p.vy, dt, FRICTION_K * fr)
    p.vx = f.vx
    p.vy = f.vy
    if (p.trail > 0) p.trail = Math.max(0, p.trail - dt * 2)
  }

  for (const m of w.mechanics) m.def.onStep?.(ctxOf(w, m), dt)

  for (let i = 0; i < pucks.length; i++) {
    const a = pucks[i]!
    if (!a.alive || a.falling) continue
    for (let j = i + 1; j < pucks.length; j++) {
      const b = pucks[j]!
      if (!b.alive || b.falling) continue
      const impact = resolveCollision(a, b)
      if (impact <= 0) continue
      a.trail = Math.max(a.trail, 0.5)
      b.trail = Math.max(b.trail, 0.5)
      // Contact point on the line between the centres.
      const t = a.radius / (a.radius + b.radius)
      const cx = a.x + (b.x - a.x) * t
      const cy = a.y + (b.y - a.y) * t
      emit(w, { kind: 'impact', a, b, x: cx, y: cy, impact })
      touch(w, a, cx, cy)
      touch(w, b, cx, cy)
      for (const m of w.mechanics) m.def.onCollision?.(ctxOf(w, m), a, b, impact)
      const shot = w.shot
      if (shot && !shot.firstImpact && (a.id === shot.puckId || b.id === shot.puckId)) {
        shot.firstImpact = true
        const mine = a.id === shot.puckId ? a : b
        const other = mine === a ? b : a
        for (const m of w.mechanics) m.def.onFirstImpact?.(ctxOf(w, m), mine, other, impact)
      }
    }
  }

  stepBlasts(w)

  for (const p of pucks) {
    if (!p.alive || p.falling || !isCenterOffBoard(p.x, p.y, w.units)) continue
    p.falling = true
    p.fallT = 0
    const ex = Math.max(0, Math.min(w.units, p.x))
    const ey = Math.max(0, Math.min(w.units, p.y))
    const e = nearestEdge(ex, ey, w.units)
    const vmag = Math.hypot(p.vx, p.vy) || 1
    p.fallDirX = e.nx * 0.6 + (p.vx / vmag) * 0.8
    p.fallDirY = e.ny * 0.6 + (p.vy / vmag) * 0.8
    p.spinVel = (w.rng() - 0.5) * 22
    emit(w, { kind: 'fall', puck: p, x: ex, y: ey })
  }
}

/** Remove dead pucks (after a shot settles). */
export const sweepDead = (w: World): void => { w.pucks = w.pucks.filter((p) => p.alive) }
