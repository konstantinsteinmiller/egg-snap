// ─── useSnapState ───────────────────────────────────────────────────────────
//
// All Snap Duel Masters progress: record, NPC level, onboarding flags,
// cosmetics, special pucks and ad pacing. Ported from the old standalone
// `snap_state` key (old-tech-root/src/use/useSnapState.ts) into the frame's
// single save blob: it lives as ONE object under `SNAP_PROGRESS_KEY` inside
// `snap-duel-masters_state`, so the SaveManager mirrors it to every portal
// cloud with the rest of the blob, and a background hydrate (`prismState`
// identity change / `saveDataVersion` bump) re-reads it.
//
// Coins are NOT stored here: they live in the frame wallet (`useEpicConfig`,
// `COINS_KEY`) so the CoinBadge, treasure chest, daily rewards, ad reward and
// shop all spend and earn one balance.
//
// The frame's own daily rewards and battle pass replace the old
// `useSnapDaily` / `useSnapBattlePass` (their state lives in the same blob).

import { computed, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { SNAP_PROGRESS_KEY } from '@/keys'
import { getState, setState, prismState } from '@/use/useEpicState'
import { saveDataVersion } from '@/use/useSaveStatus'
import useEpicConfig from '@/use/useEpicConfig'
import type { SnapResult } from '@/game/snap/types'

export const DEFAULT_PUCK_SKIN = 'classic'
export const DEFAULT_BOARD_SKIN = 'wood'
export const SNAP_SCHEMA_VERSION = 1

export interface SnapAdsState {
  /** Finished matches since the last interstitial. */
  battlesSinceAd: number
  firstMidgameAdShown: boolean
}

export interface SnapProgress {
  version: number
  wins: number
  losses: number
  draws: number
  winStreak: number
  bestStreak: number
  /** NPC difficulty tier and stage number. Advances on a win. */
  level: number
  firstWin: boolean
  /** Lifetime enemy pucks knocked off. */
  pucksKnockedOff: number
  /** The first-match drag lesson has been completed. */
  tutorialDone: boolean
  /** The "push them off" goal banner has been shown once. */
  goalSeen: boolean
  /** Stage ideas whose "New!" card has been shown (#base-29). */
  seenIdeas: string[]
  ownedPuckSkins: string[]
  equippedPuckSkin: string
  ownedBoardSkins: string[]
  equippedBoardSkin: string
  /** Consumable special pucks by id. */
  specialPucks: Record<string, number>
  equippedSpecial: string | null
  ads: SnapAdsState
  /** Cooldown timestamps and other small numbers. */
  misc: Record<string, number>
}

export const defaultSnapProgress = (): SnapProgress => ({
  version: SNAP_SCHEMA_VERSION,
  wins: 0,
  losses: 0,
  draws: 0,
  winStreak: 0,
  bestStreak: 0,
  level: 1,
  firstWin: false,
  pucksKnockedOff: 0,
  tutorialDone: false,
  goalSeen: false,
  seenIdeas: [],
  ownedPuckSkins: [DEFAULT_PUCK_SKIN],
  equippedPuckSkin: DEFAULT_PUCK_SKIN,
  ownedBoardSkins: [DEFAULT_BOARD_SKIN],
  equippedBoardSkin: DEFAULT_BOARD_SKIN,
  specialPucks: {},
  equippedSpecial: null,
  ads: { battlesSinceAd: 1, firstMidgameAdShown: false },
  misc: {}
})

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Deep-fill a stored object over the defaults (forward-compatible, tolerant of junk). */
export const hydrateSnapProgress = (stored: unknown): SnapProgress => {
  const base = defaultSnapProgress()
  if (!isObj(stored)) return base
  const out: SnapProgress = { ...base }
  for (const key of Object.keys(base) as (keyof SnapProgress)[]) {
    const sv = stored[key as string]
    if (sv === undefined) continue
    const bv = base[key]
    if (bv === null) {
      if (sv === null || typeof sv === 'string') (out[key] as unknown) = sv
    } else if (isObj(bv) && isObj(sv)) {
      ;(out[key] as unknown) = { ...bv, ...sv }
    } else if (Array.isArray(bv)) {
      if (Array.isArray(sv)) (out[key] as unknown) = sv.filter((x) => typeof x === 'string')
    } else if (typeof sv === typeof bv && (typeof sv !== 'number' || Number.isFinite(sv))) {
      ;(out[key] as unknown) = sv
    }
  }
  if (!out.ownedPuckSkins.includes(DEFAULT_PUCK_SKIN)) out.ownedPuckSkins.unshift(DEFAULT_PUCK_SKIN)
  if (!out.ownedBoardSkins.includes(DEFAULT_BOARD_SKIN)) out.ownedBoardSkins.unshift(DEFAULT_BOARD_SKIN)
  if (!out.ownedPuckSkins.includes(out.equippedPuckSkin)) out.equippedPuckSkin = DEFAULT_PUCK_SKIN
  if (!out.ownedBoardSkins.includes(out.equippedBoardSkin)) out.equippedBoardSkin = DEFAULT_BOARD_SKIN
  out.level = Math.max(1, Math.floor(out.level))
  out.version = SNAP_SCHEMA_VERSION
  return out
}

const load = (): SnapProgress => hydrateSnapProgress(getState<unknown>(SNAP_PROGRESS_KEY, null))

const state: Ref<SnapProgress> = ref(load())

/** True while re-reading after a hydrate, so the re-read never writes back. */
let reloading = false
const persist = (): void => {
  if (reloading) return
  // A fresh copy: the blob ref is replaced, never mutated in place.
  setState(SNAP_PROGRESS_KEY, JSON.parse(JSON.stringify(state.value)))
}

const reload = (): void => {
  const stored = getState<unknown>(SNAP_PROGRESS_KEY, null)
  // Our own write echoes back through `prismState`: skip identical content.
  if (JSON.stringify(stored) === JSON.stringify(state.value)) return
  reloading = true
  state.value = hydrateSnapProgress(stored)
  reloading = false
}
watch(saveDataVersion, reload)
watch(prismState, reload, { deep: false })

const wallet = useEpicConfig()

const recordResult = (result: SnapResult, enemyPucksKnockedOff = 0): void => {
  const s = state.value
  if (enemyPucksKnockedOff > 0) s.pucksKnockedOff += Math.round(enemyPucksKnockedOff)
  if (result === 'win') {
    s.wins += 1
    s.winStreak += 1
    s.bestStreak = Math.max(s.bestStreak, s.winStreak)
    s.firstWin = true
    s.level += 1
  } else if (result === 'lose') {
    s.losses += 1
    s.winStreak = 0
  } else {
    s.draws += 1
  }
  persist()
}

const commit = (fn: (s: SnapProgress) => void): void => {
  fn(state.value)
  persist()
}

const specialCount = (id: string): number => state.value.specialPucks[id] ?? 0

const useSnapState = () => ({
  state,
  coins: wallet.coins,
  level: computed(() => state.value.level),
  wins: computed(() => state.value.wins),
  winStreak: computed(() => state.value.winStreak),
  tutorialDone: computed(() => state.value.tutorialDone),
  goalSeen: computed(() => state.value.goalSeen),
  seenIdeas: computed(() => state.value.seenIdeas),
  equippedPuckSkin: computed(() => state.value.equippedPuckSkin),
  equippedBoardSkin: computed(() => state.value.equippedBoardSkin),
  equippedSpecial: computed(() => state.value.equippedSpecial),
  addCoins: wallet.addCoins,
  spendCoins: wallet.spendCoins,
  recordResult,
  markTutorialDone: () => { if (!state.value.tutorialDone) commit((s) => { s.tutorialDone = true }) },
  markGoalSeen: () => { if (!state.value.goalSeen) commit((s) => { s.goalSeen = true }) },
  markIdeaSeen: (id: string) => { if (!state.value.seenIdeas.includes(id)) commit((s) => { s.seenIdeas = [...s.seenIdeas, id] }) },
  ownsPuckSkin: (id: string) => state.value.ownedPuckSkins.includes(id),
  grantPuckSkin: (id: string) => {
    if (!state.value.ownedPuckSkins.includes(id)) commit((s) => { s.ownedPuckSkins = [...s.ownedPuckSkins, id] })
  },
  equipPuckSkin: (id: string) => {
    if (state.value.ownedPuckSkins.includes(id)) commit((s) => { s.equippedPuckSkin = id })
  },
  ownsBoardSkin: (id: string) => state.value.ownedBoardSkins.includes(id),
  grantBoardSkin: (id: string) => {
    if (!state.value.ownedBoardSkins.includes(id)) commit((s) => { s.ownedBoardSkins = [...s.ownedBoardSkins, id] })
  },
  equipBoardSkin: (id: string) => {
    if (state.value.ownedBoardSkins.includes(id)) commit((s) => { s.equippedBoardSkin = id })
  },
  specialCount,
  addSpecial: (id: string, n = 1) => commit((s) => {
    s.specialPucks = { ...s.specialPucks, [id]: Math.max(0, specialCount(id) + n) }
  }),
  equipSpecial: (id: string | null) => {
    if (id !== null && specialCount(id) <= 0) return
    commit((s) => { s.equippedSpecial = id })
  },
  getMisc: (key: string, fallback = 0): number => {
    const v = state.value.misc[key]
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback
  },
  setMisc: (key: string, value: number) => commit((s) => { s.misc = { ...s.misc, [key]: value } }),
  commit
})

export default useSnapState
