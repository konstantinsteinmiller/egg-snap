// Who takes the first shot (#base-20). In the campaign the player always
// opens: an NPC opening can knock pucks off before the player has touched
// anything, which made the worst first minutes in the playtest. Versus play
// (local or online, Phase G/H) alternates: the side that did not open the
// previous match opens the next one.

import type { PuckOwner } from '../types'

export type MatchMode = 'campaign' | 'versus'

/** `matchIndex` counts matches of the current versus series from 0. */
export const openerFor = (mode: MatchMode, matchIndex = 0): PuckOwner =>
  mode === 'campaign' ? 'player' : matchIndex % 2 === 0 ? 'player' : 'npc'
