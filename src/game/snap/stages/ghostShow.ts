// The ghost player (owner 23 Dec 2026): on the player's first turn of stage 1 and of stage 2, until that stage is
// won, a see-through player shows how the game is played before the player touches anything. Its hand pulls one of
// the player's pucks back with the real aim kit (band, power arrow, guide dots), lets go, and the board replays the
// shot with the real physics as ghost pucks: on stage 1 two eggs go over the edge; on stage 2 the hand first taps
// the bomb button, the bomb flies onto the puck, and the ghost bomb blows three ghost eggs away. The real board
// never moves and nothing is spent. A press anywhere on the board ends it.
//
// Since 27 Dec 2026 (owner, 0.4.2's events: 47 % needed 8 s or more to stage 2's first shot, 39 % on stage 1) stage 2
// lets the player shoot at once: the bomb is loaded when the match opens (`loaded`), the banner does not hold the
// controls back, and the ghost only comes to a player who has done nothing for `waitS`; it no longer loads the bomb.
//
// The shots are found offline on each stage's starting board (both are opened by the player on these tries) and
// checked again with one playout when the show starts: a board that does not give the promised outcome shows
// nothing. Re-run the search after editing either board:
//   node --import ./scripts/art/ts-resolve.mjs scripts/balance/ghost-show-search.mjs w1-1 2
//   node --import ./scripts/art/ts-resolve.mjs scripts/balance/ghost-show-search.mjs w1-2 3 bomb
// Both picks below still give exactly that outcome with the aim ±0.02 rad and the power ±0.05 (12 of 12).

import type { SpecialPuckType } from '../types'

export interface GhostShowShot {
  /** Which of the player's pucks shoots: its index among the player's pucks in the formation's order. */
  puck: number
  /** Launch direction (radians, board space) and power 0..1. */
  angle: number
  power: number
  /** The special the ghost loads first, from the specials bar. */
  special: Exclude<SpecialPuckType, 'normal'> | null
  /** Eggs the shot takes off the board; the show is skipped if the board's playout does not give exactly that. */
  knocks: number
  /** Shown while fewer than this many campaign stages are won (the stage's own number: until it is won). */
  untilCleared: number
  /** The special is on the player's shot from the start: the ghost pulls straight away. */
  loaded?: boolean
  /** Seconds without a press before the show starts (default GHOST_SHOW_DELAY_S after the turn began). */
  waitS?: number
}

export const GHOST_SHOW: Readonly<Record<string, GhostShowShot>> = Object.freeze({
  // the second puck from the left, straight up a little to the left: two eggs of the row go over the top edge
  'w1-1': { puck: 1, angle: -1.6655, power: 0.7, special: null, knocks: 2, untilCleared: 1 },
  // the tip of the player's six, its bomb already loaded, into the pins: seven of the ten go
  'w1-2': { puck: 5, angle: -1.4211, power: 0.7, special: 'bomb', knocks: 7, untilCleared: 2, loaded: true, waitS: 4 }
})

/** The ghost show of a campaign match of `stageId` by a player who has won `cleared` stages, or null. */
export const ghostShowFor = (stageId: string, cleared: number, campaign: boolean): GhostShowShot | null => {
  const s = GHOST_SHOW[stageId]
  return campaign && s && cleared < s.untilCleared ? s : null
}

/** The show's beats (s from its start). `arm` only with a special: the hand comes to the special's button, taps it,
 *  and the icon flies onto the puck. The replay runs from `release` for the shot's own `replay` seconds; the show ends
 *  `LINGER` s after it, so the knocked eggs are seen to go. */
export interface GhostShowTimes {
  arm: { in: number; tap: number; fly: number; land: number } | null
  appear: number
  pullFrom: number
  pulled: number
  release: number
  snapEnd: number
  end: number
}

/** Seconds into the player's turn before the show starts (the turn banner leaves first). */
export const GHOST_SHOW_DELAY_S = 0.5
const LINGER = 0.7

/** `arms`: the show loads the special itself (not when it is on the shot already, `loaded`). */
export const ghostShowTimes = (arms: boolean, replay: number): GhostShowTimes => {
  const lead = arms ? 1.45 : 0
  const arm = arms ? { in: 0, tap: 0.5, fly: 0.75, land: 1.45 } : null
  const appear = lead + 0.3
  const pullFrom = lead + 0.35
  const pulled = lead + 1.45
  const release = lead + 1.95
  return { arm, appear, pullFrom, pulled, release, snapEnd: release + 0.22, end: release + replay + LINGER }
}
