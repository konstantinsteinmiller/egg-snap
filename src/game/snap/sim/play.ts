// The playful rules of a campaign match (owner 27 Dec 2026, event-analysis hooks 4, 5, 6 and the nudges): an egg
// that teeters on the edge, a piece that braces against the egg's shot, the fists on the table, the last piece's grip
// and the neighbour that trips from fright. All of it is off unless the match asks for it (`WorldOptions.play`): the
// balance bots, versus and online play the plain rules, and lookahead copies resolve a teeter at once.
import { FRAME_UNITS } from '../physics'
import type { Puck, PuckOwner } from '../types'
import type { Rng } from './rng'

export interface PlayRules {
  /** An egg that only just reaches the edge waves its arms before it falls, or saves itself. */
  teeter?: boolean
  /** The player's last piece holds on a little better near the edge. */
  grip?: boolean
  /** Lookahead copies: a teeter is decided at once, nobody waits for it. */
  instant?: boolean
}

// ── The teeter ──
/** An egg that goes over the edge slower than this (cells/s) teeters first … */
export const TEETER_SPEED = 1.7
/** … and slower than this it was never going to fall: it rocks back. */
export const TEETER_SAVE = 0.6
/** How long it waves its arms (s). Another piece that runs into it ends that. */
export const TEETER_S = 0.9
/** One that comes to rest this close to the edge (cells) wobbles too; it stays, and nobody waits for it. */
export const TEETER_NEAR = 0.16

// ── The grip ──
/** Friction factor for the player's last piece within GRIP_REACH cells of the edge. */
export const GRIP = 2.2
export const GRIP_REACH = 0.9
export const edgeRoom = (p: { x: number; y: number }, units: number): number => FRAME_UNITS + Math.min(p.x, units - p.x, p.y, units - p.y)

// ── The block ──
/** The player's press before the hit (sim s): this early still blocks … */
export const BRACE_S = 0.24
/** … this early sends the shot back … */
export const PERFECT_S = 0.09
/** … and this much too late still counts (a finger is slower than an eye). */
export const BRACE_LATE_S = 0.08
/** A press that hit nothing: the next one counts after this long. */
export const BRACE_REST_S = 0.4
/** A perfect block sends the shot back this much faster than it came. */
export const RETURN = 1.15
/** What the shot's first hit on a player piece looked like, for a press that comes a moment late. */
export interface LastHit { at: number; shotId: number; hitId: number; svx: number; svy: number; hvx: number; hvy: number; sx: number; sy: number; hx: number; hy: number }

// ── The fists on the table ──
/** How long everything is in the air (s; only drawn). */
export const SLAM_AIR_S = 0.42
/** Pieces of the player the egg has taken before the fists are ready, for `start` pieces. */
export const rageNeed = (start: number): number => Math.max(2, Math.ceil(start * 0.4))
/**
 * Everything hops and slides: the egg's pieces far, the player's a little. About a quarter of the egg's go over (SLAM_TAKES,
 * at least one: those nearest the edge, no boss), the others mostly slide inward; the player's last piece never falls.
 */
export const SLAM_TAKES = 0.25
export const slamPushes = (pucks: readonly Puck[], units: number, rng: Rng): { id: number; vx: number; vy: number }[] => {
  const on = pucks.filter((p) => p.alive && !p.falling), room = (p: Puck): number => edgeRoom(p, units)
  const foes = on.filter((p) => p.owner === 'npc' && p.mass < 2).sort((a, b) => room(a) - room(b)), sure = new Set(foes.slice(0, Math.max(1, Math.round(foes.length * SLAM_TAKES))).map((p) => p.id))
  const mine = on.filter((p) => p.owner === 'player').length
  return on.map((p) => {
    const cx = p.x - units / 2, cy = p.y - units / 2, away = Math.hypot(cx, cy) > 0.2 ? Math.atan2(cy, cx) : rng() * Math.PI * 2, k = 1 / Math.sqrt(Math.max(1, p.mass))
    if (sure.has(p.id)) { // straight over the nearest edge
      const d = [p.x, units - p.x, p.y, units - p.y], i = d.indexOf(Math.min(...d)), v = (room(p) + 0.8) * 1.75 + 1
      return { id: p.id, vx: i === 0 ? -v : i === 1 ? v : (rng() - 0.5), vy: i === 2 ? -v : i === 3 ? v : (rng() - 0.5) }
    }
    const foe = p.owner === 'npc', a = foe ? away + Math.PI + (rng() - 0.5) * 2.4 : away + (rng() - 0.5) * 2, v = foe ? (2 + rng() * 3.2) * k : 0.8 + rng() * (mine > 1 ? 2.2 : 0.6)
    return { id: p.id, vx: Math.cos(a) * v, vy: Math.sin(a) * v }
  })
}

// ── The neighbour that trips from fright ──
/** After the first shot of the first match took exactly one egg: another of them stands close enough to the edge to stumble over it. */
export const frightened = (pucks: readonly Puck[], units: number, from: PuckOwner = 'npc'): { puck: Puck; vx: number; vy: number } | null => {
  let best: Puck | null = null, d = 2.4
  for (const p of pucks) { if (p.owner !== from || !p.alive || p.falling || p.mass >= 2) continue; const r = edgeRoom(p, units); if (r < d) { d = r; best = p } }
  if (!best) return null
  const e = [best.x, units - best.x, best.y, units - best.y], i = e.indexOf(Math.min(...e)), v = (d + 0.75) * 1.7
  return { puck: best, vx: i === 0 ? -v : i === 1 ? v : 0, vy: i === 2 ? -v : i === 3 ? v : 0 }
}
