// Who takes the first shot (#base-20). Every mode alternates the opener: the
// side that did not open the previous match opens the next one.
//
// Campaign (owner, 18 Dec 2026): the opener switches every game, so the egg
// also gets to open and the player meets the harder start. A rematch, the
// next stage and a retry each count as a game; a match left without a result
// (a map pick, a reload) does not, so leaving cannot re-roll the opener. The
// side that opens the next campaign match is kept in the snap save
// (`SnapProgress.campaignOpener`). Exception: a brand-new player's very first
// campaign match is always opened by the player (they have not learned the
// pull yet); an NPC opening there could knock pucks off before they touched
// anything, the worst first minute in the #base-20 playtest.
//
// Rubber-banding (owner 2026-12-20, stages/rubberBand.ts): after a campaign
// loss the player opens the next match whatever the alternation says.
//
// Versus play (local or online, Phase G/H) alternates by round.
//
// Stage 2 (owner 21 Dec 2026, re-evaluation 2): its first try is opened by the
// player, whatever the alternation says. About 55 % lost an egg-opened first
// try there and a third of those quit. The alternation goes on from the match
// after it (the egg opens the next one).
//
// Stage 3 the same (owner 26 Dec 2026, the 0.3.3 recordings): with stage 2
// opened by the player, the alternation gave EVERY new player's first stage 3 to
// the egg. It took 1-5 pucks before their first shot in 9 of 11 of them.

import type { PuckOwner } from '../types'

export type MatchMode = 'campaign' | 'versus'

/** `matchIndex` counts matches from 0 (of the series in versus, of the
 *  player's campaign history in the campaign). */
export const openerFor = (_mode: MatchMode, matchIndex = 0): PuckOwner =>
  matchIndex % 2 === 0 ? 'player' : 'npc'

/** The other side. */
export const otherSide = (side: PuckOwner): PuckOwner => (side === 'player' ? 'npc' : 'player')

/** Stages whose first try the player always opens. */
export const PLAYER_OPENS_FIRST_TRY: ReadonlySet<string> = new Set(['w1-2', 'w1-3'])

/** The opener of a campaign match on `stageId`: the player on the first try of
 *  a stage in `PLAYER_OPENS_FIRST_TRY`, else `planned`. */
export const stageOpener = (stageId: string, firstTry: boolean, planned: PuckOwner): PuckOwner =>
  firstTry && PLAYER_OPENS_FIRST_TRY.has(stageId) ? 'player' : planned

/** The opener of the next campaign match: the saved one, except that a
 *  player with no finished campaign match yet always opens. */
export const campaignOpener = (saved: PuckOwner, matchesPlayed: number): PuckOwner =>
  matchesPlayed <= 0 ? 'player' : saved
