// ─── useSnapState ───────────────────────────────────────────────────────────
//
// All Egg Snap progress: record, NPC level, onboarding flags,
// cosmetics, special pucks and ad pacing. Ported from the old standalone
// `snap_state` key (old-tech-root/src/use/useSnapState.ts) into the frame's
// single save blob: it lives as ONE object under `SNAP_PROGRESS_KEY` inside
// `egg-snap_state`, so the SaveManager mirrors it to every portal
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
import type { PuckOwner, SnapResult } from '@/game/snap/types'
import { campaignOpener, otherSide } from '@/game/snap/stages/opener'
import { nextLossStreak, rubberBand } from '@/game/snap/stages/rubberBand'
import { UNLOCK_MARK_KEY, clearedStages, isUnlocked } from '@/game/snap/unlocks'
import { CLASSIC_SKIN, DEFAULT_PLAYER_SKIN } from '@/game/snap/cosmetics'

/** The bunny egg (owner 22 Dec 2026); the white 'classic' puck is no player skin any more. */
export const DEFAULT_PUCK_SKIN = DEFAULT_PLAYER_SKIN
export const DEFAULT_BOARD_SKIN = 'wood'
export const SNAP_SCHEMA_VERSION = 1
/** The free Bomb Pucks stage 2 brings (owner 22 Dec 2026). */
export const BOMB_TRIAL = 2
/** One special for winning a stage the first time (owner 22 Dec 2026): a Glue Puck after stage 2, a Bomb Puck
 *  after stage 3. Shown on the result card. */
export const STAGE_REWARDS: Readonly<Record<string, string>> = Object.freeze({ 'w1-2': 'glue', 'w1-3': 'bomb' })

export interface SnapAdsState {
  /** Finished matches since the last interstitial. */
  battlesSinceAd: number
  firstMidgameAdShown: boolean
}

/** Funnel counters for portals without an events API (#base-86): read from a
 *  save (support, a cloud row) to see where players stop. Campaign only. */
export interface SnapFunnel {
  /** Sessions started (page loads that reached the scene). */
  sessions: number
  /** Highest campaign stage started, in play order (1 = world 1 stage 1). */
  highestStage: number
  /** Lost matches per stage id. */
  lossesByStage: Record<string, number>
  /** Seconds from the first session's page load to its first shot; -1 until then. */
  firstShotSeconds: number
  /** The stage of a match started and not finished yet ('' when none). */
  openMatch: string
  /** Sessions that ended in the middle of a match, per stage id. */
  quitsByStage: Record<string, number>
  /** The stage the player last left mid-match ('' when never). */
  lastQuitStage: string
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
  /** The player has walked round the 3D table once: its helper stays away. */
  orbitSeen: boolean
  /** Stage ideas whose "New!" card has been shown (#base-29). */
  seenIdeas: string[]
  /** Best stars per stage id, 1..3 (#base-32). A stage with stars is cleared. */
  stars: Record<string, number>
  /** Wins on boss stages (achievements, #base-37). */
  bossWins: number
  /** Claimed achievement ids (#base-37). */
  claimedAchievements: string[]
  /** Shop items the player has seen, as 'puck-<id>' / 'board-<id>' (#base-34). */
  seenShopItems: string[]
  /** The shop tab open last (#base-34). */
  shopTab: string
  /** First-win gift (#base-39): granted once; its equip prompt waits here. */
  giftGiven: boolean
  giftPending: string | null
  /** The free Bomb Puck of match 2 (#base-47) has been given. */
  bombTrialGiven: boolean
  /** The side that opens the next campaign match: it switches after every
   *  campaign match with a result (stages/opener.ts). */
  campaignOpener: PuckOwner
  /** Campaign losses in a row (rubber-banding, stages/rubberBand.ts). */
  lossStreak: number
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
  funnel: SnapFunnel
  /** The skin each reward slot shows (battle pass tiers, daily days: game/snap/skinSlots.ts). */
  skinSlots: Record<string, string>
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
  orbitSeen: false,
  seenIdeas: [],
  stars: {},
  bossWins: 0,
  claimedAchievements: [],
  seenShopItems: [],
  shopTab: 'pucks',
  giftGiven: false,
  giftPending: null,
  bombTrialGiven: false,
  campaignOpener: 'player',
  lossStreak: 0,
  ownedPuckSkins: [DEFAULT_PUCK_SKIN],
  equippedPuckSkin: DEFAULT_PUCK_SKIN,
  ownedBoardSkins: [DEFAULT_BOARD_SKIN],
  equippedBoardSkin: DEFAULT_BOARD_SKIN,
  specialPucks: {},
  equippedSpecial: null,
  ads: { battlesSinceAd: 1, firstMidgameAdShown: false },
  misc: {},
  skinSlots: {},
  funnel: { sessions: 0, highestStage: 0, lossesByStage: {}, firstShotSeconds: -1, openMatch: '', quitsByStage: {}, lastQuitStage: '' }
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
  // The white puck is gone (owner 22 Dec 2026): older saves own and may wear it; they get the bunny instead.
  out.ownedPuckSkins = out.ownedPuckSkins.filter((id) => id !== CLASSIC_SKIN)
  if (!out.ownedPuckSkins.includes(DEFAULT_PUCK_SKIN)) out.ownedPuckSkins.unshift(DEFAULT_PUCK_SKIN)
  if (!out.ownedBoardSkins.includes(DEFAULT_BOARD_SKIN)) out.ownedBoardSkins.unshift(DEFAULT_BOARD_SKIN)
  if (!out.ownedPuckSkins.includes(out.equippedPuckSkin)) out.equippedPuckSkin = DEFAULT_PUCK_SKIN
  if (!out.ownedBoardSkins.includes(out.equippedBoardSkin)) out.equippedBoardSkin = DEFAULT_BOARD_SKIN
  out.level = Math.max(1, Math.floor(out.level))
  if (out.campaignOpener !== 'player' && out.campaignOpener !== 'npc') out.campaignOpener = 'player'
  out.lossStreak = Math.max(0, Math.floor(out.lossStreak))
  out.skinSlots = Object.fromEntries(Object.entries(out.skinSlots).filter(([, v]) => typeof v === 'string')) as Record<string, string>
  const stars: Record<string, number> = {}
  for (const [k, v] of Object.entries(out.stars)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 1) stars[k] = Math.min(3, Math.floor(v))
  }
  out.stars = stars
  // Special counts: whole numbers ≥ 0 only.
  const specials: Record<string, number> = {}
  for (const [k, v] of Object.entries(out.specialPucks)) {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) specials[k] = Math.floor(v)
  }
  out.specialPucks = specials
  // Funnel: numbers stay numbers, counts whole and ≥ 0, ids strings.
  const fb = base.funnel
  const fs = (isObj(stored.funnel) ? stored.funnel : {}) as Record<string, unknown>
  const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d)
  const counts = (v: unknown): Record<string, number> => {
    const r: Record<string, number> = {}
    if (isObj(v)) for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n) && n > 0) r[k] = Math.floor(n)
    return r
  }
  out.funnel = {
    sessions: Math.max(0, Math.floor(num(fs.sessions, fb.sessions))),
    highestStage: Math.max(0, Math.floor(num(fs.highestStage, fb.highestStage))),
    lossesByStage: counts(fs.lossesByStage),
    firstShotSeconds: num(fs.firstShotSeconds, fb.firstShotSeconds),
    openMatch: typeof fs.openMatch === 'string' ? fs.openMatch : '',
    quitsByStage: counts(fs.quitsByStage),
    lastQuitStage: typeof fs.lastQuitStage === 'string' ? fs.lastQuitStage : ''
  }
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

const reload = (): boolean => {
  const stored = getState<unknown>(SNAP_PROGRESS_KEY, null)
  // Our own write echoes back through `prismState`: skip identical content.
  if (JSON.stringify(stored) === JSON.stringify(state.value)) return false
  reloading = true
  state.value = hydrateSnapProgress(stored)
  reloading = false
  if (sessionBookedAt >= 0) replacedSinceBooking = true
  return true
}
/** The `saveDataVersion` this page booked its funnel session at; -1 = not yet. */
let sessionBookedAt = -1
/** A foreign blob (a hydrate) replaced the state after the booking. */
let replacedSinceBooking = false
const bookSession = (s: SnapProgress): void => {
  const f = { ...s.funnel, sessions: s.funnel.sessions + 1 }
  if (f.openMatch) {
    f.quitsByStage = { ...f.quitsByStage, [f.openMatch]: (f.quitsByStage[f.openMatch] ?? 0) + 1 }
    f.lastQuitStage = f.openMatch
    f.openMatch = ''
  }
  s.funnel = f
}
// A cloud save that lands after this page booked its session replaced the
// state that held it (#base-84: CrazyGames can answer seconds late): book it
// again on the state that arrived, once per hydrate. The swap can reach us
// through either watcher first, so both ask.
const rebookAfterHydrate = (): void => {
  if (!replacedSinceBooking || saveDataVersion.value <= sessionBookedAt) return
  replacedSinceBooking = false
  sessionBookedAt = saveDataVersion.value
  commit(bookSession)
}
watch(saveDataVersion, () => { reload(); rebookAfterHydrate() })
watch(prismState, () => { reload(); rebookAfterHydrate() }, { deep: false })

const wallet = useEpicConfig()

export interface RecordOptions {
  /** The stage played (stars are kept per stage). */
  stageId?: string
  /** Stars earned this match (0 on a loss). */
  stars?: number
  /** It was the campaign frontier: a win moves progress on (#base-31).
   *  Replaying a cleared stage from the map does not. */
  advance?: boolean
  boss?: boolean
  /** The side that opened this campaign match: the next one is opened by the other. */
  opener?: PuckOwner
}

/** What a result changed: stars gained over the stage's best. */
export interface RecordOutcome { newStars: number; best: number; firstClear: boolean }

const recordResult = (result: SnapResult, enemyPucksKnockedOff = 0, o: RecordOptions = {}): RecordOutcome => {
  const s = state.value
  const out: RecordOutcome = { newStars: 0, best: o.stageId ? s.stars[o.stageId] ?? 0 : 0, firstClear: false }
  if (enemyPucksKnockedOff > 0) s.pucksKnockedOff += Math.round(enemyPucksKnockedOff)
  if (o.opener) s.campaignOpener = otherSide(o.opener)
  s.lossStreak = nextLossStreak(s.lossStreak, result)
  if (result === 'win') {
    s.wins += 1
    s.winStreak += 1
    s.bestStreak = Math.max(s.bestStreak, s.winStreak)
    s.firstWin = true
    if (o.advance ?? true) s.level += 1
    if (o.boss) s.bossWins += 1
    if (o.stageId) {
      const before = s.stars[o.stageId] ?? 0
      const now = Math.max(1, Math.min(3, Math.floor(o.stars ?? 1)))
      out.firstClear = before === 0
      if (now > before) { s.stars = { ...s.stars, [o.stageId]: now }; out.newStars = now - before }
      out.best = Math.max(before, now)
    }
  } else if (result === 'lose') {
    s.losses += 1
    s.winStreak = 0
  } else {
    s.draws += 1
  }
  persist()
  return out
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
  /** Who opens the next campaign match (a new player's first one: the player). */
  nextCampaignOpener: computed(() => campaignOpener(state.value.campaignOpener, state.value.wins + state.value.losses + state.value.draws)),
  /** The next campaign match with rubber-banding: after a loss the player
   *  opens and the egg aims worse (owner 2026-12-20). */
  nextCampaignBand: computed(() => rubberBand(state.value.lossStreak, campaignOpener(state.value.campaignOpener, state.value.wins + state.value.losses + state.value.draws))),
  goalSeen: computed(() => state.value.goalSeen),
  orbitSeen: computed(() => state.value.orbitSeen),
  seenIdeas: computed(() => state.value.seenIdeas),
  stars: computed(() => state.value.stars),
  totalStars: computed(() => Object.values(state.value.stars).reduce((a, b) => a + b, 0)),
  starsOf: (stageId: string): number => state.value.stars[stageId] ?? 0,
  equippedPuckSkin: computed(() => state.value.equippedPuckSkin),
  equippedBoardSkin: computed(() => state.value.equippedBoardSkin),
  equippedSpecial: computed(() => state.value.equippedSpecial),
  addCoins: wallet.addCoins,
  spendCoins: wallet.spendCoins,
  recordResult,
  markTutorialDone: () => { if (!state.value.tutorialDone) commit((s) => { s.tutorialDone = true }) },
  markOrbitSeen: () => { if (!state.value.orbitSeen) commit((s) => { s.orbitSeen = true }) },
  markGoalSeen: () => { if (!state.value.goalSeen) commit((s) => { s.goalSeen = true }) },
  markIdeaSeen: (id: string) => { if (!state.value.seenIdeas.includes(id)) commit((s) => { s.seenIdeas = [...s.seenIdeas, id] }) },
  ownsPuckSkin: (id: string) => state.value.ownedPuckSkins.includes(id),
  skinSlots: computed(() => state.value.skinSlots),
  setSkinSlots: (next: Record<string, string>) => {
    const cur = state.value.skinSlots
    const same = Object.keys(next).length === Object.keys(cur).length && Object.entries(next).every(([k, v]) => cur[k] === v)
    if (!same) commit((s) => { s.skinSlots = { ...next } })
  },
  ownedPuckSkins: computed(() => state.value.ownedPuckSkins),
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
  /** Settings → "Reset campaign" (owner 2026-12-20): back to stage 1 with no
   *  stars, and every "New!" card shows again. What was bought or earned stays:
   *  coins, skins, specials, achievements, the pass and the lifetime counts. */
  resetCampaign: () => commit((s) => {
    s.level = 1
    s.stars = {}
    s.seenIdeas = []
    s.winStreak = 0
    s.campaignOpener = 'player'
    // 0.2.x saves carry the stage-1 wheel's mark; the stage-1 wheel is gone (#rec-12), so a reset drops it
    const { wheelIntro: _w, ...misc } = s.misc
    s.misc = misc
  }),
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
  // ── Funnel counters (#base-86), campaign only ──
  /** A session reached the scene: a match left open last time counts as a quit there. */
  funnelSession: () => {
    sessionBookedAt = saveDataVersion.value
    replacedSinceBooking = false
    commit(bookSession)
  },
  funnelMatchStart: (stageId: string, order: number) => commit((s) => {
    s.funnel = { ...s.funnel, openMatch: stageId, highestStage: Math.max(s.funnel.highestStage, order) }
  }),
  /** The match ended (result) or was left for another (map pick, a mode). */
  funnelMatchEnd: (stageId: string, result: SnapResult | null) => commit((s) => {
    const f = { ...s.funnel, openMatch: '' }
    if (result === 'lose') f.lossesByStage = { ...f.lossesByStage, [stageId]: (f.lossesByStage[stageId] ?? 0) + 1 }
    s.funnel = f
  }),
  funnelFirstShot: (seconds: number) => {
    // Only the very first session's first shot: a later session is no first impression.
    if (state.value.funnel.firstShotSeconds >= 0 || state.value.funnel.sessions > 1) return
    commit((s) => { s.funnel = { ...s.funnel, firstShotSeconds: Math.round(seconds * 10) / 10 } })
  },
  markShopSeen: (keys: string[]) => {
    const add = keys.filter((k) => !state.value.seenShopItems.includes(k))
    if (add.length) commit((s) => { s.seenShopItems = [...s.seenShopItems, ...add] })
  },
  setShopTab: (tab: string) => { if (state.value.shopTab !== tab) commit((s) => { s.shopTab = tab }) },
  /** First-win gift (#base-39): owns the skin from the moment of the win; the
   *  equip prompt waits in `giftPending` until it has been answered. */
  giveFirstWinGift: (skinId: string): boolean => {
    if (state.value.giftGiven) return false
    commit((s) => {
      s.giftGiven = true
      if (!s.ownedPuckSkins.includes(skinId)) s.ownedPuckSkins = [...s.ownedPuckSkins, skinId]
      s.giftPending = skinId
    })
    return true
  },
  answerGift: (equip: boolean) => commit((s) => {
    if (equip && s.giftPending && s.ownedPuckSkins.includes(s.giftPending)) s.equippedPuckSkin = s.giftPending
    s.giftPending = null
  }),
  giftPending: computed(() => state.value.giftPending),
  /** Spend one special (#base-43): false when there is none. */
  useSpecial: (id: string): boolean => {
    if (specialCount(id) <= 0) return false
    commit((s) => { s.specialPucks = { ...s.specialPucks, [id]: specialCount(id) - 1 } })
    return true
  },
  /** The free Bomb Pucks to try (#base-47): once, at the first match with the specials bar on the board: stage 2,
   *  after stage 1 is won (owner 22 Dec 2026: two of them, BOMB_TRIAL; was one, after stage 2). */
  giveBombTrial: (): boolean => {
    const s0 = state.value
    if (s0.bombTrialGiven || !isUnlocked('specials', clearedStages(s0.level, s0.misc[UNLOCK_MARK_KEY] ?? 0))) return false
    commit((s) => {
      s.bombTrialGiven = true
      s.specialPucks = { ...s.specialPucks, bomb: (s.specialPucks.bomb ?? 0) + BOMB_TRIAL }
    })
    return true
  },
  /** A stage's first-win reward special (STAGE_REWARDS): once per stage, ever. The id paid, or null. */
  giveStageReward: (stageId: string): string | null => {
    const r = STAGE_REWARDS[stageId]
    const key = `reward:${stageId}`
    if (!r || state.value.misc[key]) return null
    commit((s) => {
      s.misc = { ...s.misc, [key]: 1 }
      s.specialPucks = { ...s.specialPucks, [r]: (s.specialPucks[r] ?? 0) + 1 }
    })
    return r
  },
  specialPucks: computed(() => state.value.specialPucks),
  claimAchievement: (id: string) => {
    if (!state.value.claimedAchievements.includes(id)) commit((s) => { s.claimedAchievements = [...s.claimedAchievements, id] })
  },
  commit
})

export default useSnapState
