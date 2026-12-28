// The DOM-free Snap world: pucks on a square board, one fixed physics step
// (movement, friction, puck-puck collisions, "falls off when the centre
// crosses the edge"), mechanic hooks and an event list the host drains.
// No Vue, no canvas, no timers: it runs in plain Node, in vitest without
// jsdom, inside the NPC's lookahead and in the balance harness.
//
// Coordinates are BOARD UNITS (board = [0, units]², 1 unit = 1 cell).

import type { Puck, PuckOwner, SpecialPuckType } from '../types'
import { FRICTION_K, FRAME_UNITS, STOP_SPEED, applyFriction, isCenterOffBoard, resolveCollision } from '../physics'
import { dragPiece } from './drag'
import type { NpcSpecialId, PlaceId, StageDef } from '../stages/types'
import { canLaunch, unitType } from '../stages/units'
import { ctxOf, getMechanic } from './mechanics'
import { stepBlasts, touch } from './explosion'
import type { PendingBlast } from './explosion'
import { BRACE_S, GRIP, GRIP_REACH, PERFECT_S, RETURN, TEETER_NEAR, TEETER_S, TEETER_SAVE, TEETER_SPEED, edgeRoom, type LastHit, type PlayRules } from './play'
import type { MechanicInstance } from './mechanics'
import { createRng, type Rng } from './rng'

/** Fall animation duration (s): a puck over the edge is removed after it. */
export const FALL_TIME = 0.7
/** How long the pigeon flies off with an egg (s, mechanics/pigeon.ts). */
export const TAKE_S = 0.95

/** Orbit Puck (#base-46): after its first impact it curves this long (s) … */
export const ORBIT_TIME = 1.1
/** … turning this fast (rad/s, a loop of about 1.5 s) … */
export const ORBIT_TURN = 4.2
/** … and never slower than this (units/s), so the loop is about 1.3 cells wide. */
export const ORBIT_MIN_SPEED = 5.5

export type SimEvent =
  | { kind: 'launch'; puck: Puck; shooter: PuckOwner }
  | { kind: 'impact'; a: Puck; b: Puck; x: number; y: number; impact: number }
  | { kind: 'fall'; puck: Puck; x: number; y: number }
  | { kind: 'fallen'; puck: Puck }
  /** A bomb went off (#base-21). */
  | { kind: 'explode'; x: number; y: number; r: number; owner: PuckOwner }
  /** A unit destroyed by a blast (it pops; 'fallen' follows when it is gone). */
  | { kind: 'blasted'; puck: Puck; /** The bomb that went off itself (spent, not lost). */ spent?: boolean }
  /** A puck hit a wall (#base-22). */
  | { kind: 'wall'; puck: Puck; x: number; y: number; impact: number }
  /** A puck hit a bumper (#base-23); `index` is the post. */
  | { kind: 'bump'; puck: Puck; x: number; y: number; impact: number; index: number }
  /** A glue puck came to rest and stuck (#base-45). */
  | { kind: 'glued'; puck: Puck }
  /** An orbit puck started its curve (#base-46). */
  | { kind: 'orbit'; puck: Puck }
  /** A crate was hit (#worlds-2); `broken` when that hit took its last point. */
  | { kind: 'crate'; x: number; y: number; impact: number; broken: boolean }
  /** A between-turn move started (#worlds-5 conveyor). */
  | { kind: 'machine'; id: string }
  /** A freezer unit froze a puck (#worlds-11). */
  | { kind: 'frozen'; puck: Puck }
  /** Thin ice broke into a hole (#worlds-10) or an ice wall grew back (#worlds-12). */
  | { kind: 'ice'; x: number; y: number; what: 'crack' | 'break' | 'regrow' }
  /** A jawbreaker broke in two (#worlds-15); `puck` is the one that broke. */
  | { kind: 'split'; puck: Puck; x: number; y: number }
  /** A puck went through a wormhole (#worlds-16), from (x, y) to (tx, ty). */
  | { kind: 'portal'; puck: Puck; x: number; y: number; tx: number; ty: number }
  /** King Gummy spawned a minion (#worlds-18). */
  | { kind: 'spawn'; puck: Puck }
  /** A puck clacked onto (attract) or bounced off (repel) a magnet post (#worlds-20/21). */
  | { kind: 'magnet'; x: number; y: number; impact: number; attract: boolean }
  /** Dr. Ohm flipped every magnet (#worlds-24); sign -1 = flipped. */
  | { kind: 'polarity'; sign: 1 | -1 }
  /** The switch plates opened or closed the gates (#worlds-23). */
  | { kind: 'gate'; open: boolean }
  /** The outer ring of a shrinking board fell away (#worlds-28). */
  | { kind: 'ring'; ring: number }
  /** An egg waves its arms on the edge (sim/play.ts); `falls`: it will not make it. */
  | { kind: 'teeter'; puck: Puck; falls: boolean }
  /** The player's piece braced: the egg's shot bounced off, or went back at full force. */
  | { kind: 'block'; puck: Puck; x: number; y: number; perfect: boolean }
  /** The pigeon (stage 5) lands beside an egg, takes it, or leaves with nothing. */
  | { kind: 'pigeon'; what: 'land' | 'take' | 'leave'; puck: Puck | null }
  /** Stage 8: an egg of the rival's went into the goal; another one of its eggs is sent off for it. */
  | { kind: 'goal'; what: 'in' | 'off'; puck: Puck }
  /** The player's fists hit the table. */
  | { kind: 'slam' }
  /** An egg stumbled backwards from fright. */
  | { kind: 'fright'; puck: Puck }
  /** The Grandmaster re-arranged the board for his next phase (#worlds-30). */
  | { kind: 'phase'; phase: number }

export interface ShotInfo {
  puckId: number
  shooter: PuckOwner
  firstImpact: boolean
}

export interface World {
  units: number
  /** What the board is (stages/types.ts); looks only, its rules are mechanics like any other. */
  place?: PlaceId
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
  /** Special pucks each side still carries (#worlds-7: the NPC's from the stage). */
  specials: Record<PuckOwner, Partial<Record<NpcSpecialId, number>>>
  /** How many more pieces the player started with than the egg (Big Yolk's 8 against 4), else 0. */
  playerSurplus?: number
  /** The playful rules of a campaign match (sim/play.ts), or none. */
  play?: PlayRules
  /** Sim time of the player's press against the egg's shot, and the shot's first hit on one of their pieces. */
  braceAt?: number
  lastHit?: LastHit
  /** Sim time the fists hit the table (the pieces' hop is drawn from it). */
  slamAt?: number
}

/** A freezer's touch below this relative speed (a puck resting against it) does not freeze. */
export const FREEZE_MIN = 0.6
/** A jawbreaker breaks at this closing speed or more (a full shot is 27). */
export const SPLIT_MIN = 12
/** A hit this hard or harder (closing speed) makes a `hardHitSlide` unit slick. */
export const HARD_HIT_MIN = 10

/**
 * Break a jawbreaker into two shards of its side (#worlds-15): they come out
 * either side of its path, keep a quarter of its speed (the break soaks up the
 * rest) and skid apart sideways. Not a knock-off: the side keeps both halves.
 * (Online versus never has one, so the snapshot need not create pucks.)
 */
export const splitPuck = (w: World, p: Puck): void => {
  if (!p.alive || p.falling) return
  p.alive = false
  const sp = Math.hypot(p.vx, p.vy)
  const ux = sp > 1e-6 ? p.vx / sp : 0
  const uy = sp > 1e-6 ? p.vy / sp : -1
  const px = -uy
  const py = ux
  const off = unitType('shard').radius * 1.08
  const spread = 1.5 + sp * 0.2
  for (const s of [-1, 1]) {
    const q = makePuck(w, p.owner, p.x + px * off * s, p.y + py * off * s, p.skin, 'shard')
    q.vx = p.vx * 0.25 + px * spread * s
    q.vy = p.vy * 0.25 + py * spread * s
    q.trail = 1
    q.spinVel = (w.rng() - 0.5) * 20
    w.pucks.push(q)
  }
  emit(w, { kind: 'split', puck: p, x: p.x, y: p.y })
}

export interface WorldOptions {
  rng?: Rng
  skins?: { player?: string; npc?: string }
  /** The egg's specials for this match instead of the stage's (#worlds-29). */
  npcSpecials?: Partial<Record<NpcSpecialId, number>>
  play?: PlayRules
}

export const makePuck = (world: World, owner: PuckOwner, x: number, y: number, skin: string, unit?: Puck['unit']): Puck => {
  const u = unitType(unit)
  return {
    id: world.nextId++, owner, x, y, vx: 0, vy: 0, radius: u.radius, mass: u.mass, alive: true,
    special: 'normal', unit: unit ?? 'normal', skin, falling: false, fallT: 0, fallDirX: 0, fallDirY: 0, spin: 0, spinVel: 0, trail: 0
  }
}

/** A mechanic's params with its segments turned about their middles (StageMechanic.turn). */
export const turnParams = (params: Record<string, unknown>, tn: { key: string; minDeg: number; maxDeg: number }, rng: Rng): Record<string, unknown> => {
  const list = params[tn.key]
  if (!Array.isArray(list)) return params
  const out = list.map((e) => {
    const [x1, y1, x2, y2] = (e as number[]).map(Number) as [number, number, number, number]
    const a = ((tn.minDeg + rng() * (tn.maxDeg - tn.minDeg)) * Math.PI) / 180
    const mx = (x1 + x2) / 2
    const my = (y1 + y2) / 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const hx = (x2 - x1) / 2
    const hy = (y2 - y1) / 2
    return [mx - (hx * c - hy * s), my - (hx * s + hy * c), mx + (hx * c - hy * s), my + (hx * s + hy * c), ...(e as number[]).slice(4)]
  })
  return { ...params, [tn.key]: out }
}

/** A mechanic's params with its scattered entries moved (StageMechanic.scatter). */
export const scatterParams = (stage: StageDef, params: Record<string, unknown>, sc: { key: string; amount: number }, rng: Rng): Record<string, unknown> => {
  const list = params[sc.key]
  if (!Array.isArray(list) || sc.amount <= 0) return params
  const units = stage.units ?? 8
  const spawns = [...stage.formation.player, ...stage.formation.npc]
  const nearest = (x: number, y: number): number => spawns.reduce((m, s) => Math.min(m, Math.hypot(s.x - x, s.y - y)), Infinity)
  const orig = list.map((e) => [Number((e as number[])[0]), Number((e as number[])[1])] as const)
  const out = list.map((e) => [...(e as number[])])
  for (let i = 0; i < out.length; i++) {
    const [ox, oy] = orig[i]!
    const keep = Math.min(nearest(ox, oy), 1.5)
    for (let tries = 0; tries < 6; tries++) {
      const x = ox + (rng() * 2 - 1) * sc.amount
      const y = oy + (rng() * 2 - 1) * sc.amount
      if (x < 0.5 || y < 0.5 || x > units - 0.5 || y > units - 0.5) continue
      if (nearest(x, y) < keep - 1e-9) continue
      let clash = false
      for (let j = 0; j < i; j++) {
        const authored = Math.hypot(orig[j]![0] - ox, orig[j]![1] - oy)
        if (Math.hypot(out[j]![0]! - x, out[j]![1]! - y) < authored - 0.3) { clash = true; break }
      }
      if (clash) continue
      out[i]![0] = x
      out[i]![1] = y
      break
    }
  }
  return { ...params, [sc.key]: out }
}

export const createWorld = (stage: StageDef, opts: WorldOptions = {}): World => {
  const world: World = {
    units: stage.units ?? 8,
    ...(stage.place ? { place: stage.place } : {}),
    pucks: [],
    time: 0,
    nextId: 1,
    rng: opts.rng ?? Math.random,
    mechanics: [],
    shot: null,
    knockedOff: { player: 0, npc: 0 },
    events: [],
    record: true,
    blasts: [],
    specials: { player: {}, npc: { ...(opts.npcSpecials ?? stage.ai.specials ?? {}) } },
    playerSurplus: Math.max(0, stage.formation.player.length - stage.formation.npc.length),
    ...(opts.play ? { play: opts.play } : {})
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
    const scattered = m.scatter ? scatterParams(stage, m.params ?? {}, m.scatter, world.rng) : m.params ?? {}
    const params = m.turn ? turnParams(scattered, m.turn, world.rng) : scattered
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
  blasts: w.blasts.map((b) => ({ ...b })),
  specials: { player: { ...w.specials.player }, npc: { ...w.specials.npc } },
  playerSurplus: w.playerSurplus,
  ...(w.play ? { play: { ...w.play, instant: true } } : {})
})

/** Does something on this board move all the time (Clank's arm)? Then how long until it stands as now (s), else 0. */
export const livePeriod = (w: World): number => w.mechanics.reduce((s, m) => Math.max(s, m.def.period?.(ctxOf(w, m)) ?? 0), 0)

/** The board as it will be in `seconds`, if nobody shoots: a copy. A board on which nothing moves by itself: the world itself. */
export const ahead = (w: World, seconds: number, dt = 1 / 120): World => {
  if (!livePeriod(w)) return w
  const c = cloneWorld(w, createRng(0x5eed))
  for (let i = Math.round(seconds / dt); i > 0; i--) stepWorld(c, dt)
  return c
}

/** Friction multiplier at (x, y) from the board's elements (ice, snow). */
export const frictionAt = (w: World, x: number, y: number): number => {
  let k = 1
  for (const m of w.mechanics) if (m.def.friction) k *= m.def.friction(ctxOf(w, m), x, y)
  return k
}

/** Freeze a puck for its owner's next turn (#worlds-11). Hit during its own
 *  side's shot it needs two turn ends to thaw (this one and the next). */
const freeze = (w: World, q: Puck): void => {
  if (!q.alive || q.falling || unitType(q.unit).freezes) return
  q.frozen = w.shot && w.shot.shooter === q.owner ? 2 : 1
  q.frozenAt = w.time
  emit(w, { kind: 'frozen', puck: q })
}

/** A turn of `side` has ended: its frozen pucks thaw by one turn. */
export const thawSide = (w: World, side: PuckOwner): void => {
  for (const p of w.pucks) if (p.owner === side && (p.frozen ?? 0) > 0) p.frozen = p.frozen! - 1
}

export const livingOnBoard = (w: World, owner: PuckOwner): Puck[] =>
  w.pucks.filter((p) => p.owner === owner && p.alive && !p.falling)

/** Units their owner can flick this turn (not the immovable boss egg). */
export const launchable = (w: World, owner: PuckOwner): Puck[] =>
  w.pucks.filter((p) => p.owner === owner && p.alive && !p.falling && canLaunch(p))

export const anyMoving = (w: World): boolean =>
  w.blasts.length > 0 || w.pucks.some((p) => p.alive && (p.falling || p.vx !== 0 || p.vy !== 0 || p.teeter !== undefined)) ||
  w.mechanics.some((m) => !!m.def.busy && m.def.busy(ctxOf(w, m)))

/** Start every element's between-turn move. True when something moves. */
export const startTurnMotion = (w: World, shooter: PuckOwner): boolean => {
  let moves = false
  for (const m of w.mechanics) {
    if (m.def.turnMotion?.(ctxOf(w, m), shooter)) {
      moves = true
      emit(w, { kind: 'machine', id: m.def.id })
    }
  }
  return moves
}

/** Lookahead copies (playout, planner): run the between-turn move to rest. */
export const runTurnMotion = (w: World, shooter: PuckOwner, dt: number, maxSeconds = 4): void => {
  if (!startTurnMotion(w, shooter)) return
  const steps = Math.round(maxSeconds / dt)
  for (let i = 0; i < steps; i++) {
    stepWorld(w, dt)
    if (!anyMoving(w)) break
  }
}

export const nearestEdge = (x: number, y: number, units: number): { dist: number; nx: number; ny: number } => {
  // distance to the FIELD edge, the frame's outer edge (isCenterOffBoard)
  const f = FRAME_UNITS
  const dl = x + f, dr = units + f - x, dt = y + f, db = units + f - y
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
export const launchPuck = (w: World, p: Puck, vx: number, vy: number, shooter: PuckOwner, special?: SpecialPuckType): void => {
  // A special lasts one shot: flicked again without one, the puck is plain
  // (a stuck glue puck comes unstuck).
  p.special = special ?? 'normal'
  p.orbitT = undefined
  const k = unitType(p.unit).launch ?? 1
  p.vx = vx * k
  p.vy = vy * k
  p.spinVel = (w.rng() - 0.5) * 18
  p.trail = 1
  for (const q of w.pucks) { q.boosts = 0; q.teeterAt = undefined }
  w.braceAt = undefined
  w.lastHit = undefined
  w.shot = { puckId: p.id, shooter, firstImpact: false }
  emit(w, { kind: 'launch', puck: p, shooter })
}

/** Over the edge it goes: where from, and which way it tumbles. */
const startFall = (w: World, p: Puck): void => {
  p.falling = true
  p.fallT = 0
  p.teeter = undefined
  const ex = Math.max(0, Math.min(w.units, p.x))
  const ey = Math.max(0, Math.min(w.units, p.y))
  const e = nearestEdge(ex, ey, w.units)
  const vmag = Math.hypot(p.vx, p.vy) || 1
  p.fallDirX = e.nx * 0.6 + (p.vx / vmag) * 0.8
  p.fallDirY = e.ny * 0.6 + (p.vy / vmag) * 0.8
  p.spinVel = (w.rng() - 0.5) * 22
  emit(w, { kind: 'fall', puck: p, x: ex, y: ey })
}

/** An egg that only just made it over the edge (sim/play.ts): it rocks back, or waves its arms first. True: it does not fall now. */
const teeters = (w: World, p: Puck): boolean => {
  const v = Math.hypot(p.vx, p.vy)
  if (!w.play?.teeter || v >= TEETER_SPEED || p.teeterAt !== undefined) return false
  p.teeterAt = w.time
  const saved = v < TEETER_SAVE
  if (!saved && w.play.instant) return false
  p.vx = p.vy = 0
  if (saved) {
    const f = FRAME_UNITS - 0.03
    p.x = Math.max(-f, Math.min(w.units + f, p.x))
    p.y = Math.max(-f, Math.min(w.units + f, p.y))
  } else p.teeter = TEETER_S
  emit(w, { kind: 'teeter', puck: p, falls: !saved })
  return true
}

/** The egg's shot (or one of its pieces) runs into a player's piece that braces: that one stands like a rock. */
const resolveBraced = (w: World, a: Puck, b: Puck): number => {
  const npc = a.owner === 'npc' ? a : b, mine = npc === a ? b : a
  if (w.shot?.shooter !== 'npc' || npc.owner !== 'npc' || mine.owner !== 'player' || npc.id !== w.shot.puckId) return resolveCollision(a, b)
  const hit: LastHit = { at: w.time, shotId: npc.id, hitId: mine.id, svx: npc.vx, svy: npc.vy, hvx: mine.vx, hvy: mine.vy, sx: npc.x, sy: npc.y, hx: mine.x, hy: mine.y }
  const since = w.braceAt === undefined ? Infinity : w.time - w.braceAt
  if (since > BRACE_S) { const i = resolveCollision(a, b); if (i > 1 && !w.lastHit) w.lastHit = hit; return i }
  return standFast(w, npc, mine, since <= PERFECT_S)
}
/** The braced piece does not give way: the shot bounces off it, or goes back faster than it came. */
export const standFast = (w: World, shot: Puck, mine: Puck, perfect: boolean): number => {
  const mass = mine.mass, x = mine.x, y = mine.y, before = Math.hypot(shot.vx, shot.vy)
  mine.mass = Infinity; mine.vx = mine.vy = 0
  const impact = resolveCollision(shot, mine)
  mine.mass = mass; mine.x = x; mine.y = y; mine.vx = mine.vy = 0
  if (impact <= 0) return impact
  if (perfect) { const v = Math.hypot(shot.vx, shot.vy) || 1, k = (before * RETURN) / v; shot.vx *= k; shot.vy *= k }
  w.braceAt = undefined; w.lastHit = undefined
  const d = Math.hypot(shot.x - x, shot.y - y) || 1
  emit(w, { kind: 'block', puck: mine, x: x + ((shot.x - x) / d) * mine.radius, y: y + ((shot.y - y) / d) * mine.radius, perfect })
  return impact
}

/** A piece flicked as a Jawbreaker: it breaks at the first hard hit of its own shot. */
const bursts = (w: World, p: Puck): boolean => p.special === 'splitter' && p.id === w.shot?.puckId

/** One fixed physics step. */
export const stepWorld = (w: World, dt: number): void => {
  w.time += dt
  const pucks = w.pucks
  // the player's last piece holds on better near the edge (sim/play.ts)
  let last: Puck | null = null
  if (w.play?.grip) for (const p of pucks) if (p.owner === 'player' && p.alive && !p.falling) { if (last) { last = null; break } last = p }
  for (const p of pucks) {
    if (!p.alive) continue
    if (p.teeter !== undefined) {
      if (p.vx !== 0 || p.vy !== 0) p.teeter = undefined // run into: it goes where that sends it
      else { p.teeter -= dt; if (p.teeter <= 0) startFall(w, p); continue }
    }
    if (p.falling) {
      if (p.taken) { // carried off
        p.fallT += dt / TAKE_S
        if (p.fallT >= 1) {
          p.alive = false
          p.falling = false
          w.knockedOff[p.owner] += 1
          emit(w, { kind: 'fallen', puck: p })
        }
        continue
      }
      if (p.blasted || p.holed) {
        // A destroyed unit pops in place, a little faster than a fall; a
        // holed one slides to the hole's middle as it drops in.
        if (p.holed) { p.x += p.fallDirX * dt; p.y += p.fallDirY * dt }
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
    const fr = unitType(p.unit).friction * (w.mechanics.length ? frictionAt(w, p.x, p.y) : 1) * (p === last && edgeRoom(p, w.units) < GRIP_REACH ? GRIP : 1) / (p.slick ?? 1)
    const f = fr === 1 ? applyFriction(p.vx, p.vy, dt) : applyFriction(p.vx, p.vy, dt, FRICTION_K * fr)
    p.vx = f.vx
    p.vy = f.vy
    if (!f.moving && p.slick !== undefined) p.slick = undefined
    if (p.orbitT !== undefined && p.orbitT > 0) {
      // Curve: turn the velocity and keep it fast enough to sweep a loop.
      p.orbitT = Math.max(0, p.orbitT - dt)
      const a = ORBIT_TURN * (p.orbitDir ?? 1) * dt
      const c = Math.cos(a), s = Math.sin(a)
      let vx = p.vx * c - p.vy * s
      let vy = p.vx * s + p.vy * c
      const sp = Math.hypot(vx, vy)
      if (sp < ORBIT_MIN_SPEED) {
        const k = sp > 1e-6 ? ORBIT_MIN_SPEED / sp : 0
        if (k) { vx *= k; vy *= k }
      }
      p.vx = vx
      p.vy = vy
      p.trail = Math.max(p.trail, 0.5)
    }
    if (!f.moving && w.play?.teeter && !w.play.instant && p.teeterAt === undefined && edgeRoom(p, w.units) < TEETER_NEAR) { p.teeterAt = w.time; emit(w, { kind: 'teeter', puck: p, falls: false }) }
    if (p.special === 'glue' && p.vx === 0 && p.vy === 0) emit(w, { kind: 'glued', puck: p })
    if (p.trail > 0) p.trail = Math.max(0, p.trail - dt * 2)
  }

  for (const m of w.mechanics) m.def.onStep?.(ctxOf(w, m), dt)
  // the player's Magnet Puck takes the other side along while it moves (sim/drag.ts)
  const tow = w.shot ? pucks.find((p) => p.id === w.shot!.puckId && p.special === 'magnet' && p.alive && !p.falling) : undefined
  if (tow && Math.hypot(tow.vx, tow.vy) > STOP_SPEED) for (const q of pucks) if (q.owner !== tow.owner && q.alive && !q.falling && canLaunch(q)) dragPiece(tow, q, dt, 1, true)

  let splits: Puck[] | null = null
  for (let i = 0; i < pucks.length; i++) {
    const a = pucks[i]!
    if (!a.alive || a.falling) continue
    for (let j = i + 1; j < pucks.length; j++) {
      const b = pucks[j]!
      if (!b.alive || b.falling) continue
      const impact = w.play && a.owner !== b.owner ? resolveBraced(w, a, b) : resolveCollision(a, b)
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
      if (impact >= FREEZE_MIN) {
        if (unitType(a.unit).freezes) freeze(w, b)
        if (unitType(b.unit).freezes) freeze(w, a)
        // the player's Frost Puck: its own shot, and only the other side
        if (a.owner !== b.owner && w.shot) { if (a.special === 'freezer' && a.id === w.shot.puckId) freeze(w, b); if (b.special === 'freezer' && b.id === w.shot.puckId) freeze(w, a) }
      }
      if (impact >= HARD_HIT_MIN) {
        // Struck, not striking: the shot's own puck keeps its grip.
        for (const p of [a, b]) {
          const slide = unitType(p.unit).hardHitSlide
          if (slide && w.shot?.puckId !== p.id) p.slick = slide
        }
      }
      if (impact >= SPLIT_MIN) {
        if (unitType(a.unit).splits || bursts(w, a)) (splits ??= []).push(a)
        if (unitType(b.unit).splits || bursts(w, b)) (splits ??= []).push(b)
      }
      for (const m of w.mechanics) m.def.onCollision?.(ctxOf(w, m), a, b, impact)
      const shot = w.shot
      if (shot && !shot.firstImpact && (a.id === shot.puckId || b.id === shot.puckId)) {
        shot.firstImpact = true
        const mine = a.id === shot.puckId ? a : b
        const other = mine === a ? b : a
        if (mine.special === 'orbit' && mine.orbitT === undefined) {
          // Curl back around the side the hit puck was on: a sweep through the group.
          const cross = mine.vx * (other.y - mine.y) - mine.vy * (other.x - mine.x)
          mine.orbitDir = cross >= 0 ? 1 : -1
          mine.orbitT = ORBIT_TIME
          emit(w, { kind: 'orbit', puck: mine })
        }
        for (const m of w.mechanics) m.def.onFirstImpact?.(ctxOf(w, m), mine, other, impact)
      }
    }
  }

  // After the pair loop: splitting adds pucks to the list it walks.
  if (splits) for (const p of splits) splitPuck(w, p)

  stepBlasts(w)

  for (const p of w.pucks) {
    if (!p.alive || p.falling || !isCenterOffBoard(p.x, p.y, w.units)) continue
    if (p.teeter !== undefined || teeters(w, p)) continue
    startFall(w, p)
  }
}

/** Remove dead pucks (after a shot settles). */
export const sweepDead = (w: World): void => { w.pucks = w.pucks.filter((p) => p.alive) }
