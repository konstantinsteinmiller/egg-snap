// Phase D, the world 1 meta loop, as logic: stars (#base-32), the map's
// unlocks and replays (#base-31), progress that only the frontier moves, the
// first-win gift (#base-39), achievements (#base-37) and shop memory (#base-34).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { starsFor } from '@/game/snap/stages/stars'
import { CAMPAIGN, mapNodes, mapWorlds, playFor, stageAfter, campaignStageFor, isBossStage } from '@/game/snap/stages/campaign'
import { validateStage } from '@/game/snap/stages/validate'
import { getStage } from '@/game/snap/stages'
import { SNAP_ACHIEVEMENTS } from '@/game/snap/achievements'
import en from '@/i18n/locales/en'

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

describe('stars (#base-32)', () => {
  const stage = { stars: { pucksLeft: 3, shots: 2 } }
  it('one for the win, one for pucks kept, one for few shots; none for a loss', () => {
    expect(starsFor(stage, { won: false, pucksLeft: 5, shots: 1 }).stars).toBe(0)
    expect(starsFor(stage, { won: true, pucksLeft: 1, shots: 5 })).toEqual({ stars: 1, win: true, keep: false, quick: false })
    expect(starsFor(stage, { won: true, pucksLeft: 3, shots: 5 })).toMatchObject({ stars: 2, keep: true, quick: false })
    expect(starsFor(stage, { won: true, pucksLeft: 1, shots: 2 })).toMatchObject({ stars: 2, keep: false, quick: true })
    expect(starsFor(stage, { won: true, pucksLeft: 4, shots: 1 }).stars).toBe(3)
  })
  it('every campaign stage has thresholds the validator accepts', () => {
    for (const s of CAMPAIGN) {
      expect(s.stars, s.id).toBeTruthy()
      expect(validateStage(s), s.id).toEqual([])
    }
    expect(validateStage({ ...getStage('w1-1'), stars: undefined })).toContain('campaign stage without star thresholds')
    expect(validateStage({ ...getStage('w1-1'), stars: { pucksLeft: 9, shots: 2 } }).join()).toMatch(/pucksLeft 9/)
  })
})

describe('world map (#base-31)', () => {
  it('a new player has stage 1 open and the rest locked; a cleared stage opens the next', () => {
    const locked = (n: number): boolean[] => Array(n).fill(false)
    const N = CAMPAIGN.length
    let nodes = mapNodes(1, {})
    expect(nodes.map((n) => n.unlocked)).toEqual([true, ...locked(N - 1)])
    expect(nodes[0]!.frontier).toBe(true)
    expect(nodes.filter((n) => n.boss).map((n) => n.stage.id)).toEqual(CAMPAIGN.filter((s) => s.index % 5 === 0).map((s) => s.id))
    nodes = mapNodes(2, { 'w1-1': 2 })
    expect(nodes.map((n) => n.unlocked)).toEqual([true, true, ...locked(N - 2)])
    expect(nodes.map((n) => n.stars)).toEqual([2, ...Array(N - 1).fill(0)])
    expect(nodes[1]!.frontier).toBe(true)
  })
  it('beating a world\'s boss opens the next world (#worlds-1)', () => {
    const stars = { 'w1-1': 1, 'w1-2': 1, 'w1-3': 1, 'w1-4': 1 }
    expect(mapNodes(5, stars)[5]!.unlocked).toBe(false)
    const nodes = mapNodes(6, { ...stars, 'w1-5': 1 })
    expect(nodes[5]).toMatchObject({ unlocked: true, frontier: true })
    expect(nodes[5]!.stage.id).toBe('w2-1')
    expect(mapWorlds(6, {}).map((w) => [w.world, w.nodes.length])).toEqual([[1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5]])
  })
  it('a save from before the map (a level, no stars) keeps every stage it reached', () => {
    expect(mapNodes(4, {}).map((n) => n.unlocked)).toEqual([true, true, true, true, ...Array(CAMPAIGN.length - 4).fill(false)])
    expect(mapNodes(CAMPAIGN.length + 4, {}).every((n) => n.unlocked)).toBe(true)
  })
  it('the frontier plays at the campaign level, a replay at the stage\'s own', () => {
    // One lap past the campaign: round 2, stage 2, NPC one level up.
    const lap2 = CAMPAIGN.length + 2
    expect(playFor('w1-2', lap2)).toMatchObject({ frontier: true, npcLevel: getStage('w1-2').ai.level + 1 })
    expect(playFor('w1-4', lap2)).toMatchObject({ frontier: false, npcLevel: getStage('w1-4').ai.level })
    expect(campaignStageFor(lap2).stage.id).toBe('w1-2')
    expect(campaignStageFor(7).stage.id).toBe('w2-2')
  })
  it('Next goes to the following stage, from a boss into the next world, and stops after the last boss', () => {
    expect(stageAfter('w1-1')?.id).toBe('w1-2')
    expect(stageAfter('w1-4')?.id).toBe('w1-5')
    expect(stageAfter('w1-5')?.id).toBe('w2-1')
    expect(stageAfter('w2-5')?.id).toBe('w3-1')
    expect(stageAfter(CAMPAIGN[CAMPAIGN.length - 1]!.id)).toBeNull()
    expect(isBossStage(getStage('w1-5'))).toBe(true)
    expect(isBossStage(getStage('w2-5'))).toBe(true)
    expect(isBossStage(getStage('w1-4'))).toBe(false)
  })
})

describe('progress, stars and the gift in the save', () => {
  it('only a frontier win moves progress; stars keep the best and count only gains', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    let o = snap.recordResult('win', 5, { stageId: 'w1-1', stars: 1, advance: true })
    expect(o).toMatchObject({ newStars: 1, best: 1, firstClear: true })
    expect(snap.level.value).toBe(2)
    o = snap.recordResult('win', 5, { stageId: 'w1-1', stars: 3, advance: false })
    expect(o).toMatchObject({ newStars: 2, best: 3, firstClear: false })
    expect(snap.level.value).toBe(2)
    o = snap.recordResult('win', 5, { stageId: 'w1-1', stars: 2, advance: false })
    expect(o).toMatchObject({ newStars: 0, best: 3 })
    expect(snap.starsOf('w1-1')).toBe(3)
    snap.recordResult('lose', 2, { stageId: 'w1-2', stars: 0, advance: true })
    expect(snap.level.value).toBe(2)
    expect(snap.starsOf('w1-2')).toBe(0)
    snap.recordResult('win', 4, { stageId: 'w1-5', stars: 1, advance: false, boss: true })
    expect(snap.state.value.bossWins).toBe(1)
    expect(snap.totalStars.value).toBe(4)
  })

  it('stars survive a reload and junk star values are dropped', async () => {
    const { hydrateSnapProgress } = await import('@/use/useSnapState')
    const p = hydrateSnapProgress({ stars: { 'w1-1': 2, 'w1-2': 'x', 'w1-3': 7, 'w1-4': 0 } })
    expect(p.stars).toEqual({ 'w1-1': 2, 'w1-3': 3 })
  })

  it('the first-win gift is given once, owned at once, and the prompt can equip it or wait', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    expect(snap.giveFirstWinGift('emerald')).toBe(true)
    expect(snap.giveFirstWinGift('emerald')).toBe(false)
    expect(snap.ownsPuckSkin('emerald')).toBe(true)
    expect(snap.giftPending.value).toBe('emerald')
    expect(snap.equippedPuckSkin.value).toBe('egg-bunny')
    snap.answerGift(true)
    expect(snap.equippedPuckSkin.value).toBe('emerald')
    expect(snap.giftPending.value).toBeNull()
  })

  it('"later" keeps the skin owned and the default equipped', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    snap.giveFirstWinGift('emerald')
    snap.answerGift(false)
    expect(snap.ownsPuckSkin('emerald')).toBe(true)
    expect(snap.equippedPuckSkin.value).toBe('egg-bunny')
    expect(snap.giftPending.value).toBeNull()
  })
})

describe('achievements (#base-37)', () => {
  it('complete from the save, claim once into the wallet', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const { default: useSnapAchievements } = await import('@/use/useSnapAchievements')
    const snap = useSnapState()
    const ach = useSnapAchievements()
    expect(ach.anyComplete.value).toBe(false)
    snap.recordResult('win', 5, { stageId: 'w1-1', stars: 3, advance: true })
    const ids = ach.list.value.filter((a) => a.claimable).map((a) => a.id)
    expect(ids).toEqual(['firstWin', 'threeStar'])
    const before = snap.coins.value
    expect(ach.claim('firstWin')).toBe(25)
    expect(ach.claim('firstWin')).toBe(0)
    expect(snap.coins.value).toBe(before + 25)
    expect(ach.pendingCount.value).toBe(1)
    expect(ach.claim('wins10')).toBe(0)
  })
  it('every achievement has a name and a description in English', () => {
    const ach = (en as unknown as { snap: { ach: Record<string, { name: string; desc: string }> } }).snap.ach
    for (const a of SNAP_ACHIEVEMENTS) expect(ach[a.id]?.name && ach[a.id]?.desc, a.id).toBeTruthy()
  })
})

describe('shop memory (#base-34)', () => {
  it('remembers the tab and which items were seen', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    expect(snap.state.value.shopTab).toBe('pucks')
    snap.setShopTab('boards')
    snap.markShopSeen(['board-wood', 'board-marble'])
    snap.markShopSeen(['board-wood'])
    expect(snap.state.value.shopTab).toBe('boards')
    expect(snap.state.value.seenShopItems).toEqual(['board-wood', 'board-marble'])
  })
})
