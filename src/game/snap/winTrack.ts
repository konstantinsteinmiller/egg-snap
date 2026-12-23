/**
 * The win track (owner 22 Dec 2026, #Event-Analysis 0.2.3 recommendation E, roadmap #rec-24): a reason to play past
 * world 1. The HUD shows the next egg skin and how many campaign wins are left to it; every TRACK_WINS campaign wins
 * pay it, revealed like the first-win gift. It starts once stage 1's gift is given (the first win pays that gift,
 * so it does not count here). The skin is dealt like the pass's and the daily streak's (game/snap/skinSlots.ts): an
 * unowned normal egg, kept until it is paid or owned another way; coins once every skin is owned.
 *
 * 0.2.3 events: 6.2 % of players were still playing at 8 minutes and 1.9 % at 15; the track is measured there.
 */
import type { SkinSlot } from './skinSlots'

/** Campaign wins per skin on the track. */
export const TRACK_WINS = 3
/** `misc` key: the campaign wins on the track since its last skin. */
export const TRACK_KEY = 'trackWins'
/** The track's skin slot (a normal egg). */
export const TRACK_SLOT: SkinSlot = Object.freeze({ key: 'track', tier: 'normal' })

/** The track after one more campaign win: its count, and whether the win pays the skin. */
export const stepTrack = (wins: number): { wins: number; paid: boolean } => {
  const n = Math.max(0, Math.floor(Number.isFinite(wins) ? wins : 0)) + 1
  return n >= TRACK_WINS ? { wins: 0, paid: true } : { wins: n, paid: false }
}
