/**
 * The lucky wheel (owner 22 Dec 2026), Chaos Arena's boss roulette in Egg Snap
 * dress. It turns after a campaign boss win (no longer after the first stage-1
 * win: owner 22 Dec 2026, #rec-12, the 0.2.x playtesters left during it). Ten slices:
 *
 *   1x ×2 · 1.5x ×2 · 2x ×2   65.5 % together
 *   3x                        12 %
 *   5x (the gold slice)       15 %
 *   a normal egg skin          5 %
 *   a rare egg skin            2.5 %
 *
 * A coin slice pays the win's coins × its multiplier; a skin slice pays the
 * skin plus the win's coins once (a skin tier with nothing left unowned pays
 * its coin value instead). The win's own coins are paid when the match ends,
 * so the first landing adds the rest (`firstLandingExtra`); the respin, one
 * rewarded video, pays its whole landing on top (it adds, never replaces).
 *
 * Pure, so the odds and the payouts are pinned by tests.
 */
import { SLOT_COINS } from '@/game/snap/skinSlots'

export type WheelPrize =
  | { kind: 'coins'; mult: number }
  | { kind: 'skin'; tier: 'normal' | 'rare'; skin: string | null }

export interface WheelSegment {
  prize: WheelPrize
  /** Chance in percent. */
  weight: number
}

const coins = (mult: number, weight: number): WheelSegment => ({ prize: { kind: 'coins', mult }, weight })

/** The slices in wheel order (clockwise), so equal slices never touch. */
export const buildWheel = (normalSkin: string | null, rareSkin: string | null): WheelSegment[] => [
  coins(1, 10),
  coins(1.5, 12.5),
  coins(5, 15),
  coins(2, 10.25),
  { prize: { kind: 'skin', tier: 'normal', skin: normalSkin }, weight: 5 },
  coins(1, 10),
  coins(3, 12),
  coins(1.5, 12.5),
  { prize: { kind: 'skin', tier: 'rare', skin: rareSkin }, weight: 2.5 },
  coins(2, 10.25)
]

/** A weighted pick: the index of the slice the wheel stops on. */
export const pickSegment = (segs: readonly WheelSegment[], rng: () => number = Math.random): number => {
  const total = segs.reduce((a, s) => a + s.weight, 0)
  let roll = rng() * total
  for (let i = 0; i < segs.length; i++) {
    roll -= segs[i]!.weight
    if (roll < 0) return i
  }
  return segs.length - 1
}

/** What one landing is worth: its coins (for `base`, the win's coins) and its skin. */
export const landingValue = (prize: WheelPrize, base: number): { coins: number; skin: string | null } => {
  if (prize.kind === 'coins') return { coins: Math.round(base * prize.mult), skin: null }
  if (prize.skin) return { coins: base, skin: prize.skin }
  return { coins: base + SLOT_COINS[prize.tier], skin: null }
}

/** Which skin slice needs another skin after this landing: the one whose skin was just won. After coins the wheel stays as it is. */
export const soldOutTier = (prize: WheelPrize): 'normal' | 'rare' | null => (prize.kind === 'skin' && prize.skin ? prize.tier : null)

/** The first landing's coins on top of the win's own (already paid when the match ended). */
export const firstLandingExtra = (prize: WheelPrize, base: number): number =>
  Math.max(0, landingValue(prize, base).coins - base)

/** Does this result turn the wheel? A campaign boss win. */
export const wheelDue = (o: { result: 'win' | 'lose' | 'draw' | null; versus: boolean; boss: boolean }): boolean =>
  o.result === 'win' && !o.versus && o.boss

/** May the wheel offer its one respin? Only on builds with rewarded videos (never
 *  localhost, never where rewards cost coins), with a video ready, after the
 *  first-touch ad grace. */
export const respinOffered = (o: { provider: string; host: string; coinMode: boolean; ready: boolean; graceOver: boolean }): boolean =>
  !o.coinMode && o.provider !== 'noop' && o.provider !== '' && !LOCAL_HOSTS.has(o.host) && o.ready && o.graceOver

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]'])
