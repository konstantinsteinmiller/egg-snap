// The Snap progress object in the frame's single save blob: defaults, junk
// tolerance, persistence into `egg-snap_state`, coins in the shared
// wallet, and the re-read when a cloud hydrate swaps the blob.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

describe('hydrateSnapProgress', () => {
  it('fills defaults for an empty or malformed value', async () => {
    const { hydrateSnapProgress, defaultSnapProgress } = await import('@/use/useSnapState')
    expect(hydrateSnapProgress(null)).toEqual(defaultSnapProgress())
    expect(hydrateSnapProgress('garbage')).toEqual(defaultSnapProgress())
    expect(hydrateSnapProgress([1, 2])).toEqual(defaultSnapProgress())
  })

  it('the white puck is gone (owner 22 Dec 2026): an old save that owns and wears it gets the default egg', async () => {
    const { hydrateSnapProgress } = await import('@/use/useSnapState')
    const p = hydrateSnapProgress({ ownedPuckSkins: ['classic', 'gold'], equippedPuckSkin: 'classic' })
    expect(p.ownedPuckSkins).toEqual(['egg-knight', 'gold'])
    expect(p.equippedPuckSkin).toBe('egg-knight')
    const q = hydrateSnapProgress({ ownedPuckSkins: ['classic', 'gold'], equippedPuckSkin: 'gold' })
    expect(q.equippedPuckSkin).toBe('gold')
    // the bunny was the default until 27 Dec 2026: a save that wears it keeps it, and owns the knight too
    const r = hydrateSnapProgress({ ownedPuckSkins: ['egg-bunny'], equippedPuckSkin: 'egg-bunny' })
    expect(r.equippedPuckSkin).toBe('egg-bunny')
    expect(r.ownedPuckSkins).toEqual(['egg-knight', 'egg-bunny'])
    const { shopPuckSkins } = await import('@/game/snap/cosmetics')
    expect(shopPuckSkins(() => true).map((s) => s.id)).not.toContain('classic')
  })

  it('keeps valid fields, drops wrong types and enforces the owned/equipped invariants', async () => {
    const { hydrateSnapProgress } = await import('@/use/useSnapState')
    const p = hydrateSnapProgress({
      wins: 4, level: 5, losses: 'many', equippedPuckSkin: 'gold', ownedPuckSkins: ['neon'],
      ads: { battlesSinceAd: 3 }, equippedSpecial: 42, bogus: true
    })
    expect(p.wins).toBe(4)
    expect(p.level).toBe(5)
    expect(p.losses).toBe(0)
    expect(p.ownedPuckSkins).toEqual(['egg-knight', 'neon'])
    // `gold` is not owned: equipped falls back to the default skin (the knight egg since 27 Dec 2026).
    expect(p.equippedPuckSkin).toBe('egg-knight')
    expect(p.ads).toEqual({ battlesSinceAd: 3, firstMidgameAdShown: false })
    expect(p.equippedSpecial).toBeNull()
    expect('bogus' in p).toBe(false)
  })
})

describe('useSnapState', () => {
  it('a win advances the level and lands in the save blob', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const { getState, flushPersist, STATE_KEY } = await import('@/use/useEpicState')
    const { SNAP_PROGRESS_KEY } = await import('@/keys')
    const snap = useSnapState()
    snap.recordResult('win', 3)
    expect(snap.level.value).toBe(2)
    expect(getState<{ level: number; wins: number; pucksKnockedOff: number }>(SNAP_PROGRESS_KEY)).toMatchObject({ level: 2, wins: 1, pucksKnockedOff: 3 })
    flushPersist()
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}')
    expect(raw[SNAP_PROGRESS_KEY].level).toBe(2)
  })

  it('a loss resets the streak but keeps the level', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    snap.recordResult('win')
    snap.recordResult('win')
    snap.recordResult('lose')
    expect(snap.state.value.winStreak).toBe(0)
    expect(snap.state.value.bestStreak).toBe(2)
    expect(snap.level.value).toBe(3)
  })

  it('coins are the frame wallet', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const { default: useEpicConfig } = await import('@/use/useEpicConfig')
    const snap = useSnapState()
    snap.addCoins(120)
    expect(useEpicConfig().coins.value).toBe(120)
    expect(snap.spendCoins(200)).toBe(false)
    expect(snap.spendCoins(100)).toBe(true)
    expect(useEpicConfig().coins.value).toBe(20)
  })

  it('buying needs ownership before equipping', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    snap.equipPuckSkin('gold')
    expect(snap.equippedPuckSkin.value).toBe('egg-knight')
    snap.grantPuckSkin('gold')
    snap.equipPuckSkin('gold')
    expect(snap.equippedPuckSkin.value).toBe('gold')
  })

  it('re-reads when a cloud hydrate replaces the blob', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const { prismState } = await import('@/use/useEpicState')
    const { SNAP_PROGRESS_KEY } = await import('@/keys')
    const snap = useSnapState()
    expect(snap.level.value).toBe(1)
    prismState.value = { ...prismState.value, [SNAP_PROGRESS_KEY]: { level: 7, wins: 6, firstWin: true } }
    await nextTick()
    expect(snap.level.value).toBe(7)
    expect(snap.state.value.firstWin).toBe(true)
  })
})

describe('snapProgressScore', () => {
  it('scores matches played and level, 0 without Snap progress', async () => {
    const { snapProgressScore } = await import('@/utils/save/SaveMergePolicy')
    const { STATE_KEY } = await import('@/use/useEpicState')
    const reader = (blob: unknown) => ({ get: (k: string) => (k === STATE_KEY ? JSON.stringify(blob) : null) })
    expect(snapProgressScore(reader({}))).toBe(0)
    expect(snapProgressScore(reader({ snap_progress: { wins: 2, losses: 1, draws: 0, level: 3 } }))).toBe(3 * 40 + 3 * 500)
  })
})

describe('funnel counters in the save (#base-86)', () => {
  it('hydrates junk into clean counters', async () => {
    const { hydrateSnapProgress } = await import('@/use/useSnapState')
    const p = hydrateSnapProgress({ funnel: { sessions: 2.7, highestStage: 'x', lossesByStage: { 'w1-3': 2, bad: -1, worse: 'a' }, firstShotSeconds: 6.5, openMatch: 4, quitsByStage: [] } })
    expect(p.funnel).toEqual({ sessions: 2, highestStage: 0, lossesByStage: { 'w1-3': 2 }, firstShotSeconds: 6.5, openMatch: '', quitsByStage: {}, lastQuitStage: '' })
  })

  it('counts sessions, the highest stage, losses per stage and a quit in the middle of a match', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    snap.funnelSession()
    snap.funnelFirstShot(7.24)
    snap.funnelMatchStart('w1-1', 1)
    snap.funnelMatchEnd('w1-1', 'win')
    snap.funnelMatchStart('w1-2', 2)
    snap.funnelMatchEnd('w1-2', 'lose')
    snap.funnelMatchStart('w1-2', 2)
    // The tab closes here: the next session books the quit on w1-2.
    snap.funnelSession()
    snap.funnelFirstShot(30)
    const f = snap.state.value.funnel
    expect(f.sessions).toBe(2)
    expect(f.highestStage).toBe(2)
    expect(f.lossesByStage).toEqual({ 'w1-2': 1 })
    expect(f.quitsByStage).toEqual({ 'w1-2': 1 })
    expect(f.lastQuitStage).toBe('w1-2')
    expect(f.openMatch).toBe('')
    // Only the very first session's first shot counts.
    expect(f.firstShotSeconds).toBe(7.2)
  })

  it('a match left for another (map pick, a mode) is no quit and no loss', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    snap.funnelSession()
    snap.funnelMatchStart('w1-3', 3)
    snap.funnelMatchEnd('w1-3', null)
    snap.funnelSession()
    expect(snap.state.value.funnel.quitsByStage).toEqual({})
    expect(snap.state.value.funnel.lossesByStage).toEqual({})
  })

  it('a cloud save that lands after the session was booked keeps that session (#base-84)', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const { prismState } = await import('@/use/useEpicState')
    const { saveDataVersion } = await import('@/use/useSaveStatus')
    const { SNAP_PROGRESS_KEY } = await import('@/keys')
    const snap = useSnapState()
    snap.funnelSession()
    expect(snap.state.value.funnel.sessions).toBe(1)
    // The late cloud save: 4 earlier sessions, a match left open on w1-2.
    prismState.value = { ...prismState.value, [SNAP_PROGRESS_KEY]: { level: 3, funnel: { sessions: 4, openMatch: 'w1-2' } } }
    await nextTick()
    ;(saveDataVersion as { value: number }).value++
    await nextTick()
    expect(snap.level.value).toBe(3)
    expect(snap.state.value.funnel.sessions).toBe(5)
    expect(snap.state.value.funnel.quitsByStage).toEqual({ 'w1-2': 1 })
    // A second notice with nothing new books nothing more.
    ;(saveDataVersion as { value: number }).value++
    await nextTick()
    expect(snap.state.value.funnel.sessions).toBe(5)
  })
})
