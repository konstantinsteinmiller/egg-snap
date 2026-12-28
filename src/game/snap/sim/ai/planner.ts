// The planning NPC: it tries shots on a copy of the world and keeps the one
// with the best outcome. Because it simulates, it keeps working once stages
// add walls, bumpers, bombs and other mechanics (their hooks run inside the
// lookahead too).
//
//   1. candidates: the most promising own→enemy lines (cheap pre-score), each
//      with small aim offsets and three powers, plus a few random shots
//   2. each candidate is played to rest on a cloned world and scored:
//      enemy pucks off, own pucks off (never on purpose while a safe shot
//      exists), a won or lost match, enemies left near an edge
//   3. level-scaled noise: the score is blurred (weaker levels pick worse
//      shots) and the chosen shot is fired with aim/power error
//   4. openings vary: the NPC's first shot of a match is picked among the
//      top few, never the same line as its previous opener
//   5. the difficulty's style (roadmap #6, stages/difficulty.ts): extra aim
//      error, and on purpose some shots that hit a player puck and an own
//      piece together, friendly fire, a bomb that catches one puck only and
//      a glue puck that rolls off after its hit
//   6. a first-timer's stage 1 (`handicap.throwing`, game/snap/onboarding.ts): the
//      egg throws the match, its own pucks off by recoils, never a player's
//   7. walls (owner 27 Dec 2026, "not fully charging against walls to get bounced
//      off into death"): no style picks a shot that comes back off a solid and
//      kills its shooter, a bomb wasted on one costs, and the shot as it will
//      really be fired, aim error and all, is played once more: if it would
//      die like that, it goes softer, or it aims once more (`mindWalls`)
//   8. an egg that has fallen behind never misses (owner 27 Dec 2026, `behindBy`): from two pieces behind on it only
//      picks shots that hit a player piece, whatever slack, difficulty or losing run says; at two its aim keeps a
//      hair of error (`trembled`, never enough to miss the target), further behind it has none
//
// Work is spread over the think pause: `work` evaluates a few candidates per
// fixed step; `decide` finishes whatever is left, so the result does not
// depend on device speed.

import { MAX_LAUNCH_SPEED } from '../../physics'
import type { PuckOwner } from '../../types'
import { castShot } from '../aim'
import { createRng, triNoise } from '../rng'
import { spentBomb } from '../explosion'
import type { Rng } from '../rng'
import { ahead, anyMoving, cloneWorld, launchPuck, launchable, livePeriod, livingOnBoard, nearestEdge, runTurnMotion, stepWorld } from '../world'
import type { World } from '../world'
import type { Brain, NpcHandicap, Shot } from './types'
import type { NpcSpecialId } from '../../stages/types'
import { unitType } from '../../stages/units'
import type { NpcStyle } from '../../stages/difficulty'

const DT = 1 / 120
/** Longest lookahead per candidate (s of sim time). */
const MAX_SIM_S = 6
/** Lines (own puck → enemy) kept after the cheap pre-score. */
const TOP_LINES = 8
/** Aim offsets as a share of the widest angle that still touches the target
 *  (asin of radii over distance): about ±0.09 rad on a normal puck across the
 *  board, wide glancing hits on the big egg. */
const AIM_OFFSETS = [-0.55, 0, 0.55]
const POWERS = [0.5, 0.75, 1]
const RANDOM_CANDIDATES = 6
/** Candidates evaluated per fixed step while thinking. */
export const CANDIDATES_PER_STEP = 1

export interface Candidate {
  puckId: number
  angle: number
  power: number
  /** Line key: own slot → target slot (for opener variety). */
  key: string
  /** Fired as this special (#worlds-7). */
  special?: NpcSpecialId
}

/** A special is spent only when it beats the best plain shot by more than
 *  this (a bomb that takes one more puck: +10). */
export const SPECIAL_COST = 5
/** A bomb that goes off at a wall or a crate and takes nobody. */
const WASTED_BOMB = 6
/** The best plain candidates re-tried with each special in stock. */
const SPECIAL_TRIES = 6
/** What an anchored glue blocker in the foe's half is worth (a kill: 10). */
export const GLUE_HOLD = 7

export interface Evaluated extends Candidate {
  score: number
  theirLost: number
  ownLost: number
  /** Foe pucks the shot set moving (hit directly, by a bounce or a blast). */
  foeHits?: number
  /** The foe puck it set moving first. */
  target?: number
  /** Own pucks, besides the shooter, the shot set moving. */
  ownHits?: number
  /** An own puck moved only after the first foe did: a bounce off a player
   *  puck into the egg's own (friendly fire). */
  ownAfterFoe?: boolean
  /** The shooter itself left the board (or blew up). */
  shooterLost?: boolean
  /** The first thing it meets is a wall, a crate, a bumper… */
  solid?: boolean
}

/** The chance an Easy egg with glue in stock tries the roll-off glue shot. */
export const GLUE_DROP_TRY = 0.5

/** Elements a shot goes through: their edge ends the guide line, not the shot. */
const SOFT = new Set(['wind', 'portals'])
/** Does this shot meet a wall, a crate, a bumper… before any piece? */
export const solidFirst = (world: World, p: World['pucks'][number], angle: number, power: number): boolean => {
  if (!world.mechanics.some((m) => m.def.castRay && !m.def.fallsInto && !SOFT.has(m.def.id))) return false
  return castShot(world, p, Math.cos(angle), Math.sin(angle), power, SOFT).end === 'element'
}
/** Came back off a solid and killed its shooter, and took no more than that along. */
const wallDeath = (e: Evaluated): boolean => !!e.solid && !!e.shooterLost && e.theirLost <= e.ownLost

const other = (side: PuckOwner): PuckOwner => (side === 'npc' ? 'player' : 'npc')
const slot = (x: number, y: number): string => `${Math.round(x * 2)},${Math.round(y * 2)}`

/** Powers of the throwing egg's own→own lines: hard enough to knock a neighbour off. */
const OWN_LINE_POWERS = [0.75, 1]
/** The throwing egg's soft nudges: directions round the clock, powers. */
const SOFT_DIRS = 8
const SOFT_POWERS = [0.3, 0.6]

/** Candidate shots for `side`, most promising lines first. `ownLines`: also
 *  own puck → own puck (the throwing egg's "accidents"). */
export const candidateShots = (world: World, side: PuckOwner, rng: Rng, opts: { ownLines?: boolean } = {}): Candidate[] => {
  const mine = launchable(world, side)
  const foes = livingOnBoard(world, other(side))
  const lines: { P: (typeof mine)[number]; E: (typeof foes)[number]; pre: number }[] = []
  for (const P of mine) {
    for (const E of foes) {
      const dx = E.x - P.x
      const dy = E.y - P.y
      const d = Math.hypot(dx, dy) || 0.001
      const ux = dx / d
      const uy = dy / d
      const edge = nearestEdge(E.x, E.y, world.units)
      const align = ux * edge.nx + uy * edge.ny
      let blocked = 0
      for (const O of world.pucks) {
        if (!O.alive || O.falling || O === P || O === E) continue
        const ox = O.x - P.x
        const oy = O.y - P.y
        const proj = ox * ux + oy * uy
        if (proj <= 0 || proj >= d) continue
        if (Math.abs(ox * uy - oy * ux) < P.radius + O.radius) blocked += 1
      }
      lines.push({ P, E, pre: align + (1 - Math.min(edge.dist / 4, 1)) * 1.4 - blocked * 0.8 - d * 0.05 })
    }
  }
  lines.sort((a, b) => b.pre - a.pre)
  const out: Candidate[] = []
  for (const { P, E } of lines.slice(0, TOP_LINES)) {
    const base = Math.atan2(E.y - P.y, E.x - P.x)
    const d = Math.hypot(E.x - P.x, E.y - P.y)
    const reach = Math.asin(Math.min(1, (P.radius + E.radius) / Math.max(d, 1e-6)))
    const key = `${slot(P.x, P.y)}>${slot(E.x, E.y)}`
    for (const off of AIM_OFFSETS) for (const power of POWERS) out.push({ puckId: P.id, angle: base + off * reach, power, key })
  }
  for (let i = 0; i < RANDOM_CANDIDATES && mine.length; i++) {
    const P = mine[Math.floor(rng() * mine.length)]!
    out.push({ puckId: P.id, angle: rng() * Math.PI * 2, power: 0.45 + rng() * 0.55, key: `${slot(P.x, P.y)}>rand` })
  }
  if (opts.ownLines) {
    const all = livingOnBoard(world, side)
    for (const P of mine) {
      for (const Q of all) {
        if (Q === P) continue
        const d = Math.hypot(Q.x - P.x, Q.y - P.y)
        const reach = Math.asin(Math.min(1, (P.radius + Q.radius) / Math.max(d, 1e-6)))
        const base = Math.atan2(Q.y - P.y, Q.x - P.x)
        for (const off of AIM_OFFSETS) for (const power of OWN_LINE_POWERS) out.push({ puckId: P.id, angle: base + off * reach, power, key: `${slot(P.x, P.y)}>own${slot(Q.x, Q.y)}` })
      }
      // Soft nudges all round: a shot that harms nobody almost always exists among them.
      for (let k = 0; k < SOFT_DIRS; k++) for (const power of SOFT_POWERS) out.push({ puckId: P.id, angle: (k / SOFT_DIRS) * Math.PI * 2, power, key: `${slot(P.x, P.y)}>soft` })
    }
  }
  return out
}

/** The throwing egg may throw its last puck too (the player wins without a hit) once the player is down to this many. */
export const THROWING_RESCUE_AT = 2
/** How many of its own pucks a throwing egg aims to lose per turn at least, more when it is ahead (#Event-Analysis:
 *  0.1.4 players left during the thrown stage 1 before its result: 35 % of them, 23 % in 0.1.2). Measured 22 Dec 2026,
 *  30 seeds, 1 → 2: a fumbler's match median 75 → 65 s (slowest quarter 144 → 104 s), a lesson follower 24 → 23 s
 *  (33 → 25 s); every player model still wins all of them. */
export const THROWING_MIN_WANT = 2

/**
 * The throwing egg's pick (`handicap.throwing`): a shot that takes no player puck (or the fewest, when every shot
 * takes one), best of all one that knocks its own off and looks like an accident (it touched a player puck first, or
 * hit its own neighbour). It throws enough to stay behind the player (one more than the gap, one at least) and never
 * its last puck, so the player wins with a hit of their own; unless the player is down to `THROWING_RESCUE_AT`
 * pucks, their own misses having flown off: then the last one goes too.
 */
export const throwingPick = (evaluated: Evaluated[], ownCount: number, rng: Rng, foeCount = Infinity): Evaluated | null => {
  const cap = foeCount <= THROWING_RESCUE_AT ? ownCount : ownCount - 1
  const want = Math.max(Math.min(cap, THROWING_MIN_WANT), Math.min(cap, Number.isFinite(foeCount) ? ownCount - foeCount + 1 : 1))
  const least = Math.min(...evaluated.map((e) => e.theirLost))
  // Nothing spares the player: the shot that takes the fewest, never more of the egg's own than it may throw.
  const harmless = evaluated.filter((e) => e.theirLost === least && e.ownLost <= cap && e.score > -Infinity && (e.score > -900 || cap === ownCount))
  if (!harmless.length) return null
  const oops = harmless.filter((e) => e.ownLost > 0)
  if (oops.length) {
    const look = (e: Evaluated): number => ((e.foeHits ?? 0) > 0 ? 2 : 0) + ((e.ownHits ?? 0) > 0 ? 1 : 0) - Math.abs(e.ownLost - want) * 1.5 + rng() * 0.5
    return oops.map((e) => ({ e, s: look(e) })).sort((a, b) => b.s - a.s)[0]!.e
  }
  // Nothing to throw: the shot that takes nothing and leaves its own pucks safest.
  return harmless.map((e) => ({ e, s: -e.ownLost * 20 + rng() * 2 })).sort((a, b) => b.s - a.s)[0]!.e
}

/** When each piece starts to move if nobody shoots (step number): a turning arm pushes some along, and that is no hit. */
export type Idle = ReadonlyMap<number, number>
const idleMoves = (world: World): Idle | undefined => {
  if (!livePeriod(world)) return undefined
  const w = cloneWorld(world, createRng(0x5eed)), at = new Map<number, number>()
  for (let i = 0; i < Math.round(MAX_SIM_S / DT); i++) { stepWorld(w, DT); for (const q of w.pucks) if (!at.has(q.id) && (q.vx !== 0 || q.vy !== 0 || !q.alive || q.falling)) at.set(q.id, i) }
  return at
}

/** Play one candidate to rest on a copy of the world and score it. `idle`: pieces that move by themselves count as hit only when they move earlier. */
export const evaluateCandidate = (world: World, side: PuckOwner, c: Candidate, idle?: Idle): Evaluated => {
  const w = cloneWorld(world, createRng(0x5eed))
  const foeSide = other(side)
  const mineBefore = livingOnBoard(w, side).length
  const foesBefore = livingOnBoard(w, foeSide).length
  const p = w.pucks.find((q) => q.id === c.puckId)
  if (!p) return { ...c, score: -Infinity, theirLost: 0, ownLost: 0 }
  const speed = c.power * MAX_LAUNCH_SPEED, solid = solidFirst(w, p, c.angle, c.power)
  // Who the shot sets moving, and when (the difficulty styles read it).
  const watch = w.pucks.filter((q) => q !== p && q.alive && !q.falling)
  const firstMove = new Map<number, number>()
  launchPuck(w, p, Math.cos(c.angle) * speed, Math.sin(c.angle) * speed, side, c.special)
  const steps = Math.round(MAX_SIM_S / DT)
  for (let i = 0; i < steps; i++) {
    stepWorld(w, DT)
    if (firstMove.size < watch.length) {
      for (const q of watch) if (!firstMove.has(q.id) && (q.vx !== 0 || q.vy !== 0 || !q.alive || q.falling)) firstMove.set(q.id, i)
    }
    if (!anyMoving(w)) break
  }
  let foeHits = 0
  let ownHits = 0
  let firstFoe = Infinity
  let firstOwn = Infinity
  let target: number | undefined
  for (const q of watch) {
    const at = firstMove.get(q.id)
    if (at === undefined || at >= (idle?.get(q.id) ?? Infinity)) continue
    if (q.owner === foeSide) { foeHits++; if (at < firstFoe) { firstFoe = at; target = q.id } } else { ownHits++; firstOwn = Math.min(firstOwn, at) }
  }
  runTurnMotion(w, side, DT)
  const mineAfter = livingOnBoard(w, side)
  const foesAfter = livingOnBoard(w, foeSide)
  const theirLost = foesBefore - foesAfter.length
  const ownLost = mineBefore - mineAfter.length - spentBomb(p)
  let score = theirLost * 10 - ownLost * 14 - (c.special ? SPECIAL_COST : 0)
  if (solid && theirLost === 0 && !p.alive && !p.falling) score -= WASTED_BOMB
  if (foesAfter.length === 0 && mineAfter.length > 0) score += 1000
  if (mineAfter.length === 0) score -= 1000
  // Leave the enemy near an edge, keep own pucks off the rim.
  for (const E of foesAfter) score += 0.9 * (1 - Math.min(nearestEdge(E.x, E.y, w.units).dist / 1.5, 1))
  for (const M of mineAfter) score -= 0.6 * (1 - Math.min(nearestEdge(M.x, M.y, w.units).dist / 0.9, 1))
  // A glue puck that rests in the foe's half is an anchored blocker for the
  // rest of the match (#worlds-7): it cannot be knocked off and shuts lanes.
  if (c.special === 'glue' && p.alive && !p.falling && (side === 'npc' ? p.y > w.units / 2 : p.y < w.units / 2)) score += GLUE_HOLD
  return { ...c, score, theirLost, ownLost, foeHits, target, ownHits, ownAfterFoe: ownHits > 0 && foeHits > 0 && firstOwn >= firstFoe, shooterLost: !p.alive || p.falling, solid }
}

/** The plan without execution noise: index of the chosen candidate. */
export const choosePlan = (
  evaluated: Evaluated[],
  level: number,
  rng: Rng,
  opts: { opener?: boolean; avoidKey?: string | null; scoreNoise?: boolean; handicap?: NpcHandicap; swingIds?: ReadonlySet<number>; style?: NpcStyle; ownCount?: number; foeCount?: number } = {}
): Evaluated | null => {
  if (!evaluated.length) return null
  if (opts.handicap?.throwing) {
    const t = throwingPick(evaluated, opts.ownCount ?? Infinity, rng, opts.foeCount)
    if (t) return t
  }
  const blur = opts.scoreNoise === false ? 0 : 7 / Math.sqrt(Math.max(1, level))
  const pick = (list: Evaluated[]): Evaluated =>
    list.map((e) => ({ e, s: e.score + triNoise(rng) * blur })).sort((a, b) => b.s - a.s)[0]!.e
  // The difficulty's deliberate mistakes (roadmap #6). None of them throws
  // the match away (a shot that loses the egg's last puck is never picked).
  const st = opts.style
  if (st) {
    const viable = (e: Evaluated): boolean => e.score > -900 && !wallDeath(e)
    if (st.bombOne) {
      const one = evaluated.filter((e) => e.special !== 'bomb' || (e.foeHits ?? 0) <= 1)
      if (one.length) evaluated = one
    }
    if (st.glueDrop) {
      const drops = evaluated.filter((e) => e.special === 'glue' && (e.foeHits ?? 0) > 0 && e.shooterLost && viable(e))
      if (drops.length && rng() < GLUE_DROP_TRY) return pick(drops)
    }
    if (st.friendlyFire > 0 && rng() < st.friendlyFire) {
      const ff = evaluated.filter((e) => e.ownAfterFoe && viable(e))
      const off = ff.filter((e) => e.ownLost > 0)
      if (ff.length) return pick(off.length ? off : ff)
    }
    if (st.risky > 0 && rng() < st.risky) {
      const both = evaluated.filter((e) => (e.foeHits ?? 0) > 0 && (e.ownHits ?? 0) > 0 && viable(e))
      if (both.length) return pick(both)
    }
  }
  // Rubber-banding: on a losing run the egg mostly swings at full power
  // (owner 2026-12-20). Picked among full-power plans only, before the safety
  // filter, so its line still makes sense; the aim error does the rest.
  // Only plain pucks swing (`swingIds`): a full-power shove is a heavy
  // boss's BEST shot, so on Big Yolk's stage the habit made it stronger
  // (measured: a straight-shot player won 10 % → 4 %).
  const fp = opts.handicap?.fullPower ?? 0
  if (fp > 0 && rng() < fp) {
    const full = evaluated.filter((e) => e.power >= 0.999 && !wallDeath(e) && (!opts.swingIds || opts.swingIds.has(e.puckId)))
    if (full.length) evaluated = full
  }
  // Never a self-kill on purpose while a shot without one exists.
  const safe = evaluated.filter((e) => e.ownLost === 0)
  let pool = safe.length ? safe : evaluated.filter((e) => e.ownLost === Math.min(...evaluated.map((x) => x.ownLost)))
  if (opts.avoidKey) {
    const fresh = pool.filter((e) => e.key !== opts.avoidKey)
    if (fresh.length) pool = fresh
  }
  const ranked = pool
    .map((e) => ({ e, s: e.score + triNoise(rng) * blur }))
    .sort((a, b) => b.s - a.s)
  if (opts.opener) {
    // Openings vary: the best shot of each line, then any of up to five
    // lines that score within a kill's worth (OPENER_WINDOW) of the best.
    const bestPerLine = new Map<string, { e: Evaluated; s: number }>()
    for (const r of ranked) if (!bestPerLine.has(r.e.key)) bestPerLine.set(r.e.key, r)
    const lines = [...bestPerLine.values()]
    const top = lines.filter((r) => r.s >= lines[0]!.s - OPENER_WINDOW).slice(0, 5)
    return top[Math.floor(rng() * top.length)]!.e
  }
  return ranked[0]!.e
}

/** Score window for opener variety: smaller than one kill (10), so variety
 *  never trades away a knock-off. */
const OPENER_WINDOW = 6

/** Turn a plan into a launch with level-scaled aim and power error. */
export const executePlan = (plan: Candidate, level: number, rng: Rng, noise = true, handicap?: NpcHandicap, style?: NpcStyle): Shot => {
  const lvl = Math.max(1, level)
  let ang = plan.angle + (noise ? triNoise(rng) * (0.22 / Math.sqrt(lvl)) : 0)
  // Rubber-banding and the difficulty's aim error (roadmap #6): a real miss
  // to one side, 60-100 % of the stated error; the larger of the two counts.
  const aimError = Math.max(handicap?.aimError ?? 0, style?.aimError ?? 0)
  if (aimError > 0) {
    const off = Math.atan(aimError) * (0.6 + 0.4 * rng())
    ang += rng() < 0.5 ? -off : off
  }
  const power = Math.max(0.3, Math.min(1, plan.power + (noise ? triNoise(rng) * (0.1 / Math.sqrt(lvl)) : 0)))
  const speed = power * MAX_LAUNCH_SPEED
  return { puckId: plan.puckId, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, ...(plan.special ? { special: plan.special } : {}) }
}

/** The softer tries of a shot that would come back off a wall and kill its shooter (shares of its power). */
const SOFTER = [0.8, 0.64, 0.5, 0.38, 0.28]
/** How often it aims anew where no force helps. */
const RE_AIMS = 4
/** The shot as it will be fired: one that would bounce off a wall, a crate, a bumper… to its death (or waste its bomb
 *  there) goes softer, by as little as it takes to stay on the board; where no force helps, it aims `again` (just as
 *  roughly: a loosened egg stays one). A trade that pays stays. */
export const mindWalls = (world: World, side: PuckOwner, shot: Shot, again?: () => Shot): Shot => drain(minding(world, side, shot, again))
/** The same in steps, one playout each (`plannerBrain` spreads them over the think pause). */
function* minding(world: World, side: PuckOwner, shot: Shot, again?: () => Shot): Generator<void, Shot> {
  const p = world.pucks.find((q) => q.id === shot.puckId), special = shot.special ? { special: shot.special } : {}
  if (!p) return shot
  const deadly = function* (s: Shot, k = 1): Generator<void, boolean> {
    const power = (Math.hypot(s.vx, s.vy) / MAX_LAUNCH_SPEED) * k, angle = Math.atan2(s.vy, s.vx); if (power <= 0 || !solidFirst(world, p, angle, power)) return false
    const e = evaluateCandidate(world, side, { puckId: p.id, angle, power, key: '', ...special }); yield; return wallDeath(e)
  }
  if (!(yield* deadly(shot))) return shot
  if (p.unit !== 'bomb' && shot.special !== 'bomb') for (const k of SOFTER) if (!(yield* deadly(shot, k))) return { ...shot, vx: shot.vx * k, vy: shot.vy * k }
  for (let i = 0; again && i < RE_AIMS; i++) { const s = again(); if (!(yield* deadly(s))) return s }
  return shot
}
const drain = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value } }

/** The gap a near miss leaves (cells). */
export const MISS_GAP = 0.1
/** A shot that hits none of the foe's pieces, sent close past the one it came nearest to (`handicap.nearMiss`); any other shot as it is. */
export const nearMiss = (world: World, side: PuckOwner, shot: Shot): Shot => drain(missing(world, side, shot))
function* missing(world: World, side: PuckOwner, shot: Shot): Generator<void, Shot> {
  const p = world.pucks.find((q) => q.id === shot.puckId), v = Math.hypot(shot.vx, shot.vy); if (!p || shot.special || v < 1) return shot
  const angle = Math.atan2(shot.vy, shot.vx), test = (a: number, power: number): Evaluated => evaluateCandidate(world, side, { puckId: p.id, angle: a, power, key: '' })
  const straight = test(angle, v / MAX_LAUNCH_SPEED); yield
  if ((straight.foeHits ?? 0) > 0) return shot
  const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), power = Math.max(0.55, v / MAX_LAUNCH_SPEED)
  const ways = livingOnBoard(world, other(side)).map((q) => { const d = Math.hypot(q.x - p.x, q.y - p.y), at = Math.atan2(q.y - p.y, q.x - p.x), off = turn(angle - at); return { a: at + (off < 0 ? -1 : 1) * Math.asin(Math.min(1, (p.radius + q.radius + MISS_GAP) / d)), off: Math.abs(off) } }).sort((a, b) => a.off - b.off)
  for (const w of ways.slice(0, 3)) { const t = test(w.a, power); yield; if ((t.foeHits ?? 0) === 0 && t.ownLost <= 1) return { ...shot, vx: Math.cos(w.a) * power * MAX_LAUNCH_SPEED, vy: Math.sin(w.a) * power * MAX_LAUNCH_SPEED } }
  return shot
}

/** From this many pieces behind the egg never misses; further behind its aim has no error at all. */
export const NEVER_MISS_AT = 2
/** How many pieces `side` has fallen behind in this match. What a stage gives the player from the start (Big Yolk's four
 *  against eight) is no arrears: the boss would never miss from its first shot on. */
export const behindBy = (world: World, side: PuckOwner): number =>
  livingOnBoard(world, other(side)).length - livingOnBoard(world, side).length - (side === 'npc' ? world.playerSurplus ?? 0 : 0)
/** A shot worth its name for such an egg: it hits a foe, does not die on a wall and does not throw the match. */
const connects = (e: Evaluated): boolean => (e.foeHits ?? 0) > 0 && e.score > -900 && !wallDeath(e)

const SEEK_OFFSETS = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8, 0.95, -0.95]
const SEEK_POWERS = [0.7, 1, 0.45]
/** The most playouts the wider search may cost: they are spread over the think pause like the others. */
export const SEEK_MAX = 48
/** Where the usual candidates hold no clean hit: every other line a piece can really travel (a ray says so, it costs next to
 *  nothing), then a fan of full shots towards the foe's side (off a wall, past a crate). */
export const seekShots = (world: World, side: PuckOwner): Candidate[] => {
  const mine = launchable(world, side), foe = other(side), out: Candidate[] = []
  const lines = mine.flatMap((P) => livingOnBoard(world, foe).map((E) => ({ P, E, d: Math.hypot(E.x - P.x, E.y - P.y) }))).sort((a, b) => a.d - b.d)
  for (const off of SEEK_OFFSETS) for (const { P, E, d } of lines) {
    const angle = Math.atan2(E.y - P.y, E.x - P.x) + off * Math.asin(Math.min(1, (P.radius + E.radius) / Math.max(d, 1e-6)))
    const free = (power: number): boolean => { const c = castShot(world, P, Math.cos(angle), Math.sin(angle), power, SOFT); return c.end === 'puck' && c.owner === foe }
    if (free(1)) for (const power of SEEK_POWERS) if (free(power)) out.push({ puckId: P.id, angle, power, key: `${slot(P.x, P.y)}>${slot(E.x, E.y)}` })
  }
  out.length = Math.min(out.length, SEEK_MAX / 2)
  const dirs = Math.max(6, Math.floor((SEEK_MAX - out.length) / Math.max(1, mine.length))), to = side === 'npc' ? 1 : -1
  for (let k = 0; k < dirs; k++) for (const P of mine) out.push({ puckId: P.id, angle: to * Math.PI * ((k + 0.5) / dirs), power: 1, key: `${slot(P.x, P.y)}>seek` })
  return out.slice(0, SEEK_MAX)
}

/** The hair of error left at exactly two behind (rad, share of the power): at most 1 degree and 2 %. */
const TREMBLE_RAD = 0.0087
const TREMBLE_POWER = 0.01
/** The plan with that hair of error, as long as it still hits the same piece and costs no more; else dead on. */
const trembled = (world: World, side: PuckOwner, plan: Evaluated, rng: Rng, idle?: Idle): Candidate => {
  const c: Candidate = { puckId: plan.puckId, angle: plan.angle + triNoise(rng) * TREMBLE_RAD, power: Math.min(1, plan.power * (1 + triNoise(rng) * TREMBLE_POWER)), key: plan.key, ...(plan.special ? { special: plan.special } : {}) }
  const e = evaluateCandidate(world, side, c, idle)
  return connects(e) && e.target === plan.target && e.ownLost <= plan.ownLost ? c : plan
}

/** The plain shots worth trying again with a special in stock (#worlds-7). */
export const specialCandidates = (world: World, side: PuckOwner, done: Evaluated[], style?: NpcStyle): Candidate[] => {
  const stock = world.specials?.[side] ?? {}
  const kinds = (Object.keys(stock) as NpcSpecialId[]).filter((k) => (stock[k] ?? 0) > 0)
  if (!kinds.length) return []
  const best = done.filter((e) => !e.special && e.ownLost === 0).sort((a, b) => b.score - a.score).slice(0, SPECIAL_TRIES)
  const out: Candidate[] = []
  for (const e of best) for (const k of kinds) out.push({ puckId: e.puckId, angle: e.angle, power: e.power, key: e.key, special: k })
  // Easy's roll-off glue shot: the lines that reach a player puck, at full
  // power, so the glue puck carries on over the edge after its hit.
  if (style?.glueDrop && kinds.includes('glue')) {
    const hits = done.filter((e) => !e.special && (e.foeHits ?? 0) > 0 && e.power < 1).sort((a, b) => b.score - a.score).slice(0, SPECIAL_TRIES)
    for (const e of hits) out.push({ puckId: e.puckId, angle: e.angle, power: 1, key: e.key, special: 'glue' })
  }
  return out
}

/** Plan and execute in one go (harness bots, the idle hint later). */
export const planShot = (world: World, side: PuckOwner, level: number, rng: Rng, opts: { noise?: boolean } = {}): Shot | null => {
  const evaluated = candidateShots(world, side, rng).map((c) => evaluateCandidate(world, side, c))
  for (const c of specialCandidates(world, side, evaluated)) evaluated.push(evaluateCandidate(world, side, c))
  const plan = choosePlan(evaluated, level, rng, { scoreNoise: opts.noise !== false })
  return plan ? mindWalls(world, side, executePlan(plan, level, rng, opts.noise !== false), () => executePlan(plan, level, rng)) : null
}

// The NPC's previous opener, across matches (variety, not persistence).
let lastOpenerKey: string | null = null
export const __resetOpenerMemory = (): void => { lastOpenerKey = null }
export const __lastOpenerKey = (): string | null => lastOpenerKey

export const plannerBrain = (handicap?: NpcHandicap, style?: NpcStyle): Brain => {
  let job: { world: World; side: PuckOwner; steps: Generator<void, Shot | null>; shot?: Shot | null } | null = null
  let shotsTaken = 0
  /** The whole decision, one playout a step: every candidate, the specials, then the shot it settles on, played as it will be fired. */
  /* `world`: the match's own (its dice, its count); `then`: the board as it will be when the shot leaves, `late` when one with a special does. */
  function* think(world: World, then: World, late: World, side: PuckOwner, level: number, cands: Candidate[]): Generator<void, Shot | null> {
    const done: Evaluated[] = []
    // Fallen behind: it never misses (the thrown stage 1 keeps its script).
    const behind = behindBy(world, side), sure = behind >= NEVER_MISS_AT && !handicap?.throwing
    const idle = sure ? idleMoves(then) : undefined, idleLate = sure && late !== then ? idleMoves(late) : idle
    for (const c of cands) { done.push(evaluateCandidate(then, side, c, idle)); yield }
    for (const c of specialCandidates(world, side, done, sure ? undefined : style)) { done.push(evaluateCandidate(late, side, c, idleLate)); yield }
    const opener = shotsTaken === 0
    if (sure) {
      const clean = (e: Evaluated): boolean => connects(e) && e.ownLost === 0
      if (!done.some(clean)) for (const c of seekShots(then, side)) { const e = evaluateCandidate(then, side, c, idle); done.push(e); yield; if (clean(e)) break }
      // (Walled in on all sides: then what stands in the way is the target.)
      const hits = done.filter(connects), wall = hits.length ? hits : done.filter((e) => e.solid && e.ownLost === 0)
      const best = choosePlan(wall.length ? wall : done, level, world.rng, { opener, avoidKey: opener ? lastOpenerKey : null })
      if (!best) return null
      if (opener) lastOpenerKey = best.key
      shotsTaken++
      return executePlan(behind > NEVER_MISS_AT || !hits.length ? best : trembled(best.special ? late : then, side, best, world.rng, best.special ? idleLate : idle), level, world.rng, false)
    }
    const swingIds = handicap ? new Set(world.pucks.filter((p) => p.owner === side && (unitType(p.unit).launch ?? 1) >= 1).map((p) => p.id)) : undefined
    const plan = choosePlan(done, level, world.rng, { opener, avoidKey: opener ? lastOpenerKey : null, handicap, swingIds, style, ownCount: livingOnBoard(world, side).length, foeCount: livingOnBoard(world, other(side)).length })
    if (!plan) return null
    if (opener) lastOpenerKey = plan.key
    shotsTaken++
    // The throwing egg's "accident" is planned to the millimetre: no aim noise, or it hits the player after all.
    if (handicap?.throwing) return executePlan(plan, level, world.rng, false)
    const aim = (): Shot => executePlan(plan, level, world.rng, true, handicap, style), shot = aim(), board = shot.special ? late : then
    return yield* minding(board, side, handicap?.nearMiss ? yield* missing(board, side, shot) : shot, aim)
  }
  const step = (): void => { if (!job || job.shot !== undefined) return; const r = job.steps.next(); if (r.done) job.shot = r.value }
  return {
    begin(world, side, level, leaves) {
      const then = ahead(world, leaves?.plain ?? 0), late = ahead(world, leaves?.special ?? 0)
      job = { world, side, steps: think(world, then, late, side, level, candidateShots(then, side, world.rng, { ownLines: !!handicap?.throwing })) }
    },
    work() { for (let i = 0; i < CANDIDATES_PER_STEP; i++) step() },
    ready: () => !job || job.shot !== undefined,
    decide(world, side, level) {
      if (!job || job.world !== world || job.side !== side) this.begin(world, side, level)
      while (job!.shot === undefined) step()
      const shot = job!.shot!; job = null
      return shot
    }
  }
}
