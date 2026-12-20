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

import type { PuckOwner } from '../types'

export type MatchMode = 'campaign' | 'versus'

/** `matchIndex` counts matches from 0 (of the series in versus, of the
 *  player's campaign history in the campaign). */
export const openerFor = (_mode: MatchMode, matchIndex = 0): PuckOwner =>
  matchIndex % 2 === 0 ? 'player' : 'npc'

/** The other side. */
export const otherSide = (side: PuckOwner): PuckOwner => (side === 'player' ? 'npc' : 'player')

/** The opener of the next campaign match: the saved one, except that a
 *  player with no finished campaign match yet always opens. */
export const campaignOpener = (saved: PuckOwner, matchesPlayed: number): PuckOwner =>
  matchesPlayed <= 0 ? 'player' : saved
