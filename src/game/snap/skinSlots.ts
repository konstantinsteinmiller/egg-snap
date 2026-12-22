/**
 * Skin rewards outside the shop (owner 22 Dec 2026): the battle pass, the daily
 * streak and the lucky wheel each hold "slots" that pay a skin of a tier:
 *
 *   cheap  — the coloured pucks (60–150 coins in the shop)
 *   normal — the egg skins
 *   rare   — the rare egg skins (unicorn, galactic, eggtastic)
 *
 * A slot keeps its skin until the player owns it some other way (bought, won on
 * the wheel, the first-win gift); then, when its window opens again, it takes
 * another unowned skin of its tier. Two slots never show the same skin. With no
 * unowned skin left in its tier a slot tries the next tier along its fallback
 * chain, and with none at all it pays coins instead (`SLOT_COINS`).
 *
 * Pure: the scene persists the assignment (`skinSlots` in the Snap save).
 */
import { EGG_SKINS, PUCK_SKINS, type PuckSkin } from '@/game/snap/cosmetics'

export type SkinTier = 'cheap' | 'normal' | 'rare'

/** A skin's reward tier; null for the free default. */
export const skinTier = (s: PuckSkin): SkinTier | null =>
  s.price <= 0 ? null : s.egg ? (s.rare ? 'rare' : 'normal') : 'cheap'

export type SkinPools = Record<SkinTier, string[]>

/** The skins each tier can pay, among those this build ships (`ships`: a public file exists). */
export const skinPools = (ships: (path: string) => boolean): SkinPools => {
  const pools: SkinPools = { cheap: [], normal: [], rare: [] }
  for (const s of [...PUCK_SKINS, ...EGG_SKINS]) {
    const tier = skinTier(s)
    if (!tier || s.retired) continue
    if (s.egg && !ships(`images/snap/pucks/${s.id}.webp`)) continue
    pools[tier].push(s.id)
  }
  return pools
}

/** Where a slot looks when its own tier is used up: a rare slot falls to
 *  normal before cheap, a cheap one climbs to normal. */
const CHAIN: Record<SkinTier, SkinTier[]> = {
  cheap: ['cheap', 'normal', 'rare'],
  normal: ['normal', 'rare', 'cheap'],
  rare: ['rare', 'normal', 'cheap']
}

/** What a slot pays when no skin is left for it. */
export const SLOT_COINS: Record<SkinTier, number> = { cheap: 150, normal: 600, rare: 1200 }

export interface SkinSlot {
  /** Persisted key, e.g. `pass:50`, `daily:5`. */
  key: string
  tier: SkinTier
}

/**
 * The skins for `slots` now: a slot keeps its skin while that skin is unowned and
 * no earlier slot holds it, else takes a fresh one (`rng` picks among the
 * candidates). `held` are skins other slots keep that must not be dealt again
 * (the pass's while the daily streak refreshes, and so on). Null: coins.
 */
export const dealSkinSlots = (
  slots: readonly SkinSlot[],
  assigned: Readonly<Record<string, string>>,
  owned: ReadonlySet<string>,
  pools: SkinPools,
  rng: () => number = Math.random,
  held: ReadonlySet<string> = new Set()
): Record<string, string | null> => {
  const taken = new Set(held)
  const out: Record<string, string | null> = {}
  // Keep first, so a refresh never moves a skin the player has been looking at.
  for (const s of slots) {
    const cur = assigned[s.key]
    const ok = !!cur && !owned.has(cur) && !taken.has(cur) && CHAIN[s.tier].some((t) => pools[t].includes(cur))
    if (ok) { out[s.key] = cur!; taken.add(cur!) }
  }
  for (const s of slots) {
    if (s.key in out) continue
    let pick: string | null = null
    for (const tier of CHAIN[s.tier]) {
      const free = pools[tier].filter((id) => !owned.has(id) && !taken.has(id))
      if (free.length) { pick = free[Math.min(free.length - 1, Math.floor(rng() * free.length))]!; break }
    }
    out[s.key] = pick
    if (pick) taken.add(pick)
  }
  return out
}

/** The tier a skin id belongs to (for its badge and its coin fallback). */
export const tierOfSkin = (id: string, pools: SkinPools): SkinTier | null =>
  (['rare', 'normal', 'cheap'] as const).find((t) => pools[t].includes(id)) ?? null

// ─── The slots ───────────────────────────────────────────────────────────────

/** The battle pass's skin tiers: the low-cost pucks along the way, a rare egg at the end. */
export const PASS_SKIN_TIERS: Readonly<Record<number, SkinTier>> = { 7: 'cheap', 14: 'cheap', 22: 'cheap', 33: 'cheap', 44: 'cheap', 50: 'rare' }
export const passSlot = (tier: number): SkinSlot | null => {
  const t = PASS_SKIN_TIERS[tier]
  return t ? { key: `pass:${tier}`, tier: t } : null
}

/** The daily streak's skin days (1-based): a normal egg on day 3, a rare one on days 5 and 7. */
export const DAILY_SKIN_DAYS: Readonly<Record<number, SkinTier>> = { 3: 'normal', 5: 'rare', 7: 'rare' }
export const dailySlot = (day: number): SkinSlot | null => {
  const t = DAILY_SKIN_DAYS[day]
  return t ? { key: `daily:${day}`, tier: t } : null
}
