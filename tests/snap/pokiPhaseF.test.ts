// #base-49 / #base-50: the Snap-side Poki bracket input and the gameplay-event catalogue.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SnapAnalytics, sl, shotBucket, timeBucket, countBucket, MARKS, IDLE_S } from '@/game/snap/analytics'
import { measureProblem } from '@/utils/pokiMeasureRule'

type Sent = [string, string, string]
const tracker = () => {
  const sent: Sent[] = []
  const stats = new SnapAnalytics((c, w, a) => sent.push([c, w, a]))
  return { sent, stats }
}

describe('snap analytics catalogue (#base-50)', () => {
  it('labels stages by play order and starts every label with a letter', () => {
    expect(sl(1)).toBe('S01')
    expect(sl(12)).toBe('S12')
    expect(sl(0)).toBe('S00')
    for (const l of [shotBucket(0), shotBucket(3), shotBucket(30), timeBucket(0), timeBucket(999), countBucket(0, 6), countBucket(9, 6)]) {
      expect(l).toMatch(/^[A-Za-z]/)
    }
    expect(shotBucket(3)).toBe('i2')
    expect(shotBucket(30)).toBe('i16')
    expect(countBucket(7, 6)).toBe('n6+')
  })

  it('a full session passes every Poki measure rule', () => {
    const { sent, stats } = tracker()
    stats.sessionStart(true, true)
    for (let stage = 1; stage <= 5; stage++) {
      stats.matchStart(stage)
      stats.playerTurn(true)
      stats.play(IDLE_S + 1)
      stats.launch()
      stats.special('bomb')
      stats.selfKo()
      stats.multi('triple')
      stats.play(900)
      stats.matchEnd({ result: stage % 2 ? 'win' : 'lose', stars: 3, shots: 12, knocked: 5, lost: 9 })
      stats.at(stage, 'map')
    }
    stats.matchStart(6)
    stats.abandon()
    stats.leave()
    stats.quit()
    expect(sent.length).toBeGreaterThan(60)
    for (const [c, w, a] of sent) expect(measureProblem(c, w, a), `${c}/${w}/${a}`).toBeNull()
    for (const [c, w, a] of sent) for (const v of [c, w, a]) expect(v, `${c}/${w}/${a}`).toMatch(/^[A-Za-z]/)
  })

  it('every start is followed by exactly one complete or fail', () => {
    const { sent, stats } = tracker()
    stats.matchStart(1)
    stats.matchEnd({ result: 'win', stars: 2, shots: 3, knocked: 5, lost: 0 })
    stats.matchStart(2)
    stats.matchStart(2) // a rematch while one is open closes it as a fail
    stats.abandon()
    stats.matchStart(3)
    stats.quit()
    const levels = sent.filter(([c]) => c === 'level').map(([, w, a]) => `${w}:${a}`)
    expect(levels).toEqual(['S01:start', 'S01:complete', 'S02:start', 'S02:fail', 'S02:start', 'S02:fail', 'S03:start', 'S03:fail'])
  })

  it('first shot: active seconds to the first launch, or never', () => {
    const { sent, stats } = tracker()
    stats.matchStart(1)
    stats.play(3)
    stats.launch()
    stats.launch()
    stats.matchEnd({ result: 'lose', stars: 0, shots: 2, knocked: 0, lost: 5 })
    stats.matchStart(2)
    stats.matchEnd({ result: 'lose', stars: 0, shots: 0, knocked: 0, lost: 5 })
    expect(sent.filter(([c]) => c === 'first_shot')).toEqual([['first_shot', 'S01', 'i2'], ['first_shot', 'S02', 'never']])
  })

  it('a won match reports result, stars, shots, knock-offs, losses and time', () => {
    const { sent, stats } = tracker()
    stats.matchStart(4)
    stats.play(40)
    stats.matchEnd({ result: 'win', stars: 3, shots: 4, knocked: 5, lost: 1 })
    const of = (c: string) => sent.find(([x]) => x === c)
    expect(of('result')).toEqual(['result', 'S04', 'win'])
    expect(of('stars')).toEqual(['stars', 'S04', 'st3'])
    expect(of('shots')).toEqual(['shots', 'S04', 'n4'])
    expect(of('knock')).toEqual(['knock', 'S04', 'n5'])
    expect(of('lost')).toEqual(['lost', 'S04', 'n1'])
    expect(of('time')).toEqual(['time', 'S04', 's30'])
    expect(sent.at(-1)).toEqual(['at', 'S04', 'result'])
  })

  it('minute marks go out live with the stage the player is on', () => {
    const { sent, stats } = tracker()
    stats.matchStart(2)
    stats.play(MARKS[3]!.at) // m1
    expect(sent.filter(([c]) => c === 'played').map(([, w, a]) => `${w}@${a}`)).toEqual(['s15@S02', 's30@S02', 's45@S02', 'm1@S02'])
  })

  it('idle counts only on the player turn, once per match', () => {
    const { sent, stats } = tracker()
    stats.matchStart(1)
    stats.playerTurn(false)
    stats.play(IDLE_S + 5) // the NPC's turn: watching is not idling
    stats.playerTurn(true)
    stats.play(IDLE_S - 1)
    expect(sent.some(([c]) => c === 'idle')).toBe(false)
    stats.play(2)
    stats.play(IDLE_S * 3)
    expect(sent.filter(([c]) => c === 'idle')).toEqual([['idle', 'S01', 'turn']])
  })

  it('quit is sent once, with a summary', () => {
    const { sent, stats } = tracker()
    stats.matchStart(3)
    stats.quit()
    stats.quit()
    expect(sent.filter(([c]) => c === 'quit')).toEqual([['quit', 'S03', 'match']])
    expect(sent.filter(([c]) => c === 'summary').map(([, w, a]) => `${w}=${a}`)).toEqual(['maxstage=S03', 'matches=n1', 'seconds=s0'])
  })

  it('a throwing emit never breaks the game', () => {
    const stats = new SnapAnalytics(() => { throw new Error('sdk gone') })
    expect(() => { stats.matchStart(1); stats.launch(); stats.quit() }).not.toThrow()
  })
})

describe('installSnapAnalytics', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('is silent off Poki and live on Poki', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_APP_POKI', '')
    const off = await import('@/use/useSnapAnalytics')
    const sentOff: Sent[] = []
    const h1 = off.installSnapAnalytics({ first: true, emit: (c, w, a) => sentOff.push([c, w, a]) })
    h1.stats.matchStart(1)
    h1.dispose()
    expect(sentOff).toEqual([])

    const sentOn: Sent[] = []
    const h2 = off.installSnapAnalytics({ first: false, force: true, emit: (c, w, a) => sentOn.push([c, w, a]) })
    expect(sentOn.slice(0, 2)).toEqual([['session', 'start', 'desktop'], ['session', 'first', 'no']])
    h2.dispose()
  })

  it('numbers world-1 stages from 1 in play order', async () => {
    const { stageOrder } = await import('@/use/useSnapAnalytics')
    const { listStages } = await import('@/game/snap/stages/index')
    const campaign = listStages().filter((s) => s.index > 0)
    expect(stageOrder(campaign[0]!.id)).toBe(1)
    expect(stageOrder(campaign[4]!.id)).toBe(5)
    expect(stageOrder('nope')).toBe(0)
  })
})

describe('poki bracket: the scene input (#base-49)', () => {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  let emitted: string[] = []
  beforeEach(() => {
    emitted = []
    ;(window as unknown as { PokiSDK: unknown }).PokiSDK = {
      gameplayStart: () => emitted.push('start'),
      gameplayStop: () => emitted.push('stop'),
      gameLoadingFinished: () => {},
      init: () => Promise.resolve(),
      commercialBreak: () => Promise.resolve(),
      rewardedBreak: () => Promise.resolve(false),
      measure: () => {},
      captureError: () => {},
      getLanguage: () => 'en',
      getDeviceInfo: () => ({ category: 'desktop' })
    }
  })
  afterEach(() => {
    delete (window as unknown as { PokiSDK?: unknown }).PokiSDK
    vi.unstubAllEnvs()
  })

  it('stays closed until the scene says a match is live, and closes on the result card', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_APP_POKI', 'true')
    const gameplay = await import('@/use/usePortalGameplay')
    const plugin = await import('@/utils/pokiPlugin')
    gameplay.installPortalGameplayBracket()
    gameplay.setSceneGameplayLive(false) // the scene's setup: no drag yet
    plugin.pokiNoteUserInteraction()
    gameplay.notifyPortalGameLive() // the splash is gone
    await wait(250)
    expect(emitted).toEqual([])

    gameplay.setSceneGameplayLive(true) // the first real drag
    await wait(10)
    expect(emitted).toEqual(['start'])

    gameplay.setSceneGameplayLive(false) // the result card
    expect(emitted).toEqual(['start', 'stop'])
  })
})
