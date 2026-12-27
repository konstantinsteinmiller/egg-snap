// The campaign opener switches every match (#base-20, owner 18 Dec 2026):
// player, NPC, player, NPC... kept in the snap save so it survives a reload,
// with a brand-new player's first match always opened by the player. Versus
// keeps its own per-series alternation. And an NPC-opened match still shows
// the opponent's banner, then hands the player a turn with the idle hint.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { campaignOpener, otherSide } from '@/game/snap/stages/opener'
import type { PuckOwner, SnapResult } from '@/game/snap/types'

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

type Snap = ReturnType<typeof import('@/use/useSnapState').default>

/** One campaign match the way the scene plays it: read the opener, record the result with it. */
const playOne = (snap: Snap, result: SnapResult = 'lose'): PuckOwner => {
  const opener = snap.nextCampaignOpener.value
  snap.recordResult(result, 0, { stageId: 'w1-1', stars: result === 'win' ? 1 : 0, opener })
  return opener
}

describe('campaign opener rule', () => {
  it('a player with no finished match always opens; after that the saved side does', () => {
    expect(campaignOpener('npc', 0)).toBe('player')
    expect(campaignOpener('player', 0)).toBe('player')
    expect(campaignOpener('npc', 1)).toBe('npc')
    expect(campaignOpener('player', 3)).toBe('player')
    expect(otherSide('player')).toBe('npc')
    expect(otherSide('npc')).toBe('player')
  })
})

describe('campaign opener in the save', () => {
  it('a brand-new player opens their first campaign match', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    expect(snap.state.value.campaignOpener).toBe('player')
    expect(snap.nextCampaignOpener.value).toBe('player')
  })

  it('alternates across consecutive campaign matches, whatever the results', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    const results: SnapResult[] = ['lose', 'win', 'win', 'draw', 'lose', 'win']
    const openers = results.map((r) => playOne(snap, r))
    expect(openers).toEqual(['player', 'npc', 'player', 'npc', 'player', 'npc'])
  })

  it('a match left without a result (map pick, reload) does not switch it', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    playOne(snap)
    expect(snap.nextCampaignOpener.value).toBe('npc')
    // Abandoned: the funnel closes it with no result and nothing is recorded.
    snap.funnelMatchStart('w1-2', 2)
    snap.funnelMatchEnd('w1-2', null)
    expect(snap.nextCampaignOpener.value).toBe('npc')
  })

  it('survives a save reload', async () => {
    let mod = await import('@/use/useSnapState')
    let epic = await import('@/use/useEpicState')
    let snap = mod.default()
    playOne(snap, 'win')
    expect(snap.nextCampaignOpener.value).toBe('npc')
    epic.flushPersist()
    const raw = JSON.parse(localStorage.getItem(epic.STATE_KEY) ?? '{}')
    const { SNAP_PROGRESS_KEY } = await import('@/keys')
    expect(raw[SNAP_PROGRESS_KEY].campaignOpener).toBe('npc')

    // A new page: fresh modules read the blob back from storage.
    vi.resetModules()
    mod = await import('@/use/useSnapState')
    epic = await import('@/use/useEpicState')
    snap = mod.default()
    expect(snap.nextCampaignOpener.value).toBe('npc')
    expect(playOne(snap)).toBe('npc')
    expect(snap.nextCampaignOpener.value).toBe('player')
  })

  it('hydrates junk to the player and an old save without the field to the player', async () => {
    const { hydrateSnapProgress } = await import('@/use/useSnapState')
    expect(hydrateSnapProgress({ campaignOpener: 'egg' }).campaignOpener).toBe('player')
    expect(hydrateSnapProgress({ campaignOpener: 3 }).campaignOpener).toBe('player')
    expect(hydrateSnapProgress({ wins: 4, level: 5 }).campaignOpener).toBe('player')
    expect(hydrateSnapProgress({ wins: 4, campaignOpener: 'npc' }).campaignOpener).toBe('npc')
  })

  it('a cloud save that arrives brings its own next opener', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const { prismState } = await import('@/use/useEpicState')
    const { SNAP_PROGRESS_KEY } = await import('@/keys')
    const { nextTick } = await import('vue')
    const snap = useSnapState()
    expect(snap.nextCampaignOpener.value).toBe('player')
    prismState.value = { ...prismState.value, [SNAP_PROGRESS_KEY]: { level: 3, wins: 2, losses: 1, campaignOpener: 'npc' } }
    await nextTick()
    expect(snap.nextCampaignOpener.value).toBe('npc')
  })
})

describe('the scene uses the saved opener for campaign matches only', () => {
  const scene = readFileSync(resolve(__dirname, '../../src/views/SnapScene.vue'), 'utf8')

  it('the match is built with the saved opener and its result switches it', () => {
    // The saved opener, through the rubber band (a loss hands the player the
    // opener, owner 2026-12-20; tests/snap/rubberBand.test.ts).
    expect(scene).toMatch(/const band = snap\.nextCampaignBand\.value/)
    expect(scene).toMatch(/opener: stageOpener\(currentStage\.value, firstTry, band\.opener\)/)
    // the band's handicap, with the thrown stage 1 or the looser egg of stages 2-4 on top for a first-timer (game/snap/onboarding.ts)
    expect(scene).toMatch(/npcHandicap: relief\.throwing \? \{ \.\.\.\(band\.handicap \?\? \{ aimError: 0, fullPower: 0 \}\), throwing: true, nearMiss: true \}\s+: \{ aimError: 0, fullPower: 0, nearMiss: true, \.\.\.bandOver\(mergeHandicap\(relief\.eggHandicap, stageOverride\.value \? null : stageEase\(currentStage\.value\)\), band\.handicap\)/)
    expect(scene).toMatch(/playerFirst: matchCtx\.opener === 'player'/)
    expect(scene).toMatch(/opener: matchCtx\.opener\s*\}\)/)
  })

  it('versus and online keep their own openers', () => {
    expect(scene).toMatch(/playerFirst: openerSide\(v\) === 'player'/)
    expect(scene).toMatch(/playerFirst: o\.firstTurn === 'player'/)
  })
})

describe('an NPC-opened campaign match', () => {
  it('announces the opponent first, then gives the player a turn with the idle hint', async () => {
    const mod = await import('@/game/snap/engine')
    const engine = mod.default()
    const { getStage } = await import('@/game/snap/stages')
    engine.setViewport(400, 400)
    engine.initGame({ stage: getStage('w1-1'), playerFirst: false, guardOwnLoss: true, npcLevel: 1, autoStart: true })
    expect(engine.phase.value).toBe('deciding_turn')
    expect(engine.announceOwner.value).toBe('npc')
    // The egg thinks and shoots; its shot settles and the player's turn is announced.
    let saw: string | null = null
    for (let i = 0; i < 200 && engine.phase.value !== 'player_turn' && engine.phase.value !== 'game_over'; i++) {
      mod.__stepFor(0.1)
      if (engine.phase.value === 'deciding_turn' && engine.announceOwner.value === 'player') saw = 'player'
    }
    expect(engine.phase.value).toBe('player_turn')
    expect(saw).toBe('player')
    expect(engine.playerShots()).toBe(0)
    // Idle on the player's first turn: the lesson's hint shows up.
    mod.__stepFor(mod.IDLE_HINT_SECONDS + 2)
    expect(engine.phase.value).toBe('player_turn')
    expect(engine.hint.value).not.toBeNull()
  })
})

describe('analytics first_shot when the egg opens', () => {
  it('counts from the player\'s first turn, not from the egg\'s opening shot', async () => {
    const { SnapAnalytics } = await import('@/game/snap/analytics')
    const sent: [string, string, string][] = []
    const stats = new SnapAnalytics((c, w, a) => { sent.push([c, w, a]) })
    // Player opens: the clock starts at the match start (as before).
    stats.matchStart(1)
    stats.playerUp()
    stats.play(3)
    stats.launch()
    stats.matchEnd({ result: 'lose', stars: 0, shots: 1, knocked: 0, lost: 5 })
    // The egg opens: 4 s of its turn, then the player's turn is announced and they shoot 0.5 s later.
    stats.matchStart(2)
    stats.play(4)
    stats.playerUp()
    stats.play(0.5)
    stats.playerUp() // the turn itself begins: the clock is not restarted
    stats.launch()
    stats.matchEnd({ result: 'lose', stars: 0, shots: 1, knocked: 0, lost: 5 })
    expect(sent.filter(([c]) => c === 'first_shot')).toEqual([['first_shot', 'S01', 'i2'], ['first_shot', 'S02', 'i0']])
  })
})

// Owner 21 Dec 2026 (re-evaluation 2): stage 2's first try is opened by the player.
describe('stage 2 and 3 first try', () => {
  it('the player opens stages 2 and 3 on their first try, the plan stands on every other try and stage', async () => {
    const { stageOpener, otherSide } = await import('@/game/snap/stages/opener')
    expect(stageOpener('w1-2', true, 'npc')).toBe('player')
    expect(stageOpener('w1-2', false, 'npc')).toBe('npc')
    expect(stageOpener('w1-3', true, 'npc')).toBe('player') // owner 26 Dec 2026
    expect(stageOpener('w1-3', false, 'npc')).toBe('npc')
    expect(stageOpener('w1-4', true, 'npc')).toBe('npc')
    // the alternation goes on from it: the egg opens the next match
    expect(otherSide(stageOpener('w1-2', true, 'npc'))).toBe('npc')
  })
  it('the scene asks for it with the "New!" card\'s first-visit test', () => {
    const src = readFileSync(resolve(__dirname, '../../src/views/SnapScene.vue'), 'utf8')
    expect(src).toMatch(/const firstTry = !!idea && !snap\.seenIdeas\.value\.includes\(idea\)/)
    expect(src).toMatch(/opener: stageOpener\(currentStage\.value, firstTry, band\.opener\)/)
  })
})
