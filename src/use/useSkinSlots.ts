/**
 * The battle pass's and the daily streak's skin rewards (owner 22 Dec 2026),
 * dealt by `game/snap/skinSlots` against the skins the player owns and kept in
 * the Snap save. A window re-deals its own slots when it opens: a skin bought,
 * won on the wheel or given elsewhere in the meantime is replaced there.
 */
import { computed } from 'vue'
import useSnapState from '@/use/useSnapState'
import { publicAssetExists } from '@/use/usePublicManifest'
import {
  DAILY_SKIN_DAYS,
  PASS_SKIN_TIERS,
  SLOT_COINS,
  dealSkinSlots,
  skinPools,
  type SkinSlot,
  type SkinTier
} from '@/game/snap/skinSlots'
import { TRACK_SLOT } from '@/game/snap/winTrack'

const pools = skinPools(publicAssetExists)

/** Every skin slot, pass first (the rare at tier 50 is dealt before the daily ones). */
const PASS_SLOTS: SkinSlot[] = Object.entries(PASS_SKIN_TIERS).map(([n, tier]) => ({ key: `pass:${n}`, tier }))
const DAILY_SLOTS: SkinSlot[] = Object.entries(DAILY_SKIN_DAYS).map(([n, tier]) => ({ key: `daily:${n}`, tier }))
/** The win track's skin (game/snap/winTrack.ts): never dealt to the pass or the daily streak as well. */
const TRACK_SLOTS: SkinSlot[] = [TRACK_SLOT]

export interface SlotReward {
  /** The skin it pays, or null when it pays coins instead. */
  skin: string | null
  coins: number
  tier: SkinTier
}

export default function useSkinSlots() {
  const snap = useSnapState()
  const owned = computed(() => new Set(snap.ownedPuckSkins.value))

  const deal = (slots: SkinSlot[], others: SkinSlot[], skip: (key: string) => boolean): void => {
    const cur = snap.skinSlots.value
    const live = slots.filter((s) => !skip(s.key))
    const held = new Set(others.map((s) => cur[s.key]).filter((v): v is string => !!v && !owned.value.has(v)))
    const dealt = dealSkinSlots(live, cur, owned.value, pools, Math.random, held)
    const next: Record<string, string> = { ...cur }
    for (const s of live) {
      const v = dealt[s.key]
      if (v) next[s.key] = v
      else delete next[s.key]
    }
    snap.setSkinSlots(next)
  }

  /** The pass opened: its unclaimed skin tiers take an unowned skin each. */
  const refreshPass = (isClaimed: (tier: number) => boolean): void =>
    deal(PASS_SLOTS, [...DAILY_SLOTS, ...TRACK_SLOTS], (key) => isClaimed(Number(key.slice(5))))
  /** The daily window opened: its skin days take an unowned skin each. */
  const refreshDaily = (): void => deal(DAILY_SLOTS, [...PASS_SLOTS, ...TRACK_SLOTS], () => false)
  /** The win track's next skin: kept while unowned, else a fresh unowned one (#rec-24). */
  const refreshTrack = (): void => deal(TRACK_SLOTS, [...PASS_SLOTS, ...DAILY_SLOTS], () => false)

  /** What a slot pays now (its skin, or coins when none was left for it). */
  const slotReward = (slot: SkinSlot | null): SlotReward | null => {
    if (!slot) return null
    const skin = snap.skinSlots.value[slot.key] ?? null
    return { skin: skin && !owned.value.has(skin) ? skin : null, coins: SLOT_COINS[slot.tier], tier: slot.tier }
  }

  /** Pays a slot: the skin (and the slot is freed for the next deal), or its coins. */
  const claimSlot = (slot: SkinSlot): SlotReward => {
    const r = slotReward(slot)!
    if (r.skin) {
      snap.grantPuckSkin(r.skin)
      const next = { ...snap.skinSlots.value }
      delete next[slot.key]
      snap.setSkinSlots(next)
    } else {
      snap.addCoins(r.coins)
    }
    return r
  }

  return { pools, refreshPass, refreshDaily, refreshTrack, slotReward, claimSlot }
}
