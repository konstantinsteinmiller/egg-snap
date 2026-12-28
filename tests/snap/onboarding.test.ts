// First-timer relief (owner 22 Dec 2026, #rec-1..#rec-6, game/snap/onboarding.ts). The 0.1.2 Poki playtest players
// tapped pucks instead of pulling, fired short tugs, lost stage 1 while learning and left on the result card.
// Pinned here: who gets the relief, what the engine answers, that the thrown stage 1 is very hard to lose for a
// fumbling player, and where the floor stays (stage 2 on is the game as tuned).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en'
import '@/game/snap/mechanics/index'
import { AUTO_NEXT_MS, ONBOARDING_MIN_POWER, SOFT_EGG, mergeHandicap, onboardingRelief, resultAutoNext, resultShowsMap } from '@/game/snap/onboarding'
import { HANDICAP_ONE_LOSS } from '@/game/snap/stages/rubberBand'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { brainFor } from '@/game/snap/sim/ai/index'
import { playMatch, lookaheadBot, straightBot } from '@/game/snap/sim/bots'
import type { Bot } from '@/game/snap/sim/bots'
import { createRng } from '@/game/snap/sim/rng'
import { THROWING_RESCUE_AT, throwingPick } from '@/game/snap/sim/ai/planner'
import type { Evaluated } from '@/game/snap/sim/ai/planner'
import { launchable, livingOnBoard } from '@/game/snap/sim/world'
import { getStage } from '@/game/snap/stages'
import SnapResultCard from '@/components/snap/SnapResultCard.vue'

describe('who gets the relief', () => {
  it('stage 1 is thrown until it is first won; the tap lesson and weak-pull rule last until stage 3 is won', () => {
    expect(onboardingRelief('w1-1', 0, true)).toMatchObject({ throwing: true, guardAllShots: true, tapLesson: true, minPower: ONBOARDING_MIN_POWER })
    expect(onboardingRelief('w1-1', 1, true)).toMatchObject({ throwing: false, guardAllShots: false, tapLesson: true })
    expect(onboardingRelief('w1-2', 0, true).throwing).toBe(false)
    expect(onboardingRelief('w1-3', 2, true)).toMatchObject({ throwing: false, tapLesson: true })
    expect(onboardingRelief('w1-4', 3, true)).toMatchObject({ throwing: false, tapLesson: false, minPower: 0 })
    // a stage the dev handle loaded (and versus) gets none of it
    expect(onboardingRelief('w1-1', 0, false)).toMatchObject({ throwing: false, tapLesson: false, minPower: 0, eggHandicap: null })
  })

  it('the looser egg: stages 2-5 until stage 5 is won, not on stage 1 (#rec-9, #Event-Analysis)', () => {
    expect(onboardingRelief('w1-1', 0, true).eggHandicap).toBeNull()
    expect(onboardingRelief('w1-1', 2, true).eggHandicap).toBeNull()
    for (const [id, cleared] of [['w1-2', 1], ['w1-3', 2], ['w1-4', 3], ['w1-5', 4]] as const) expect(onboardingRelief(id, cleared, true).eggHandicap).toBe(SOFT_EGG[id])
    expect(onboardingRelief('w1-5', 5, true).eggHandicap).toBeNull()
    expect(onboardingRelief('w2-1', 4, true).eggHandicap).toBeNull()
    expect(onboardingRelief('w1-3', 2, false).eggHandicap).toBeNull()
    // past stage 3 only the looser egg is left
    expect(onboardingRelief('w1-4', 3, true)).toMatchObject({ tapLesson: false, minPower: 0, eggHandicap: SOFT_EGG['w1-4'] })
    // with the rubber band: the larger of each
    const s3 = SOFT_EGG['w1-3']!
    expect(mergeHandicap(HANDICAP_ONE_LOSS, s3)).toEqual({ aimError: s3.aimError, fullPower: s3.fullPower })
    expect(mergeHandicap({ aimError: 0.5, fullPower: 0 }, s3)).toEqual({ aimError: 0.5, fullPower: s3.fullPower })
    expect(mergeHandicap(null, null)).toBeNull()
    expect(mergeHandicap(null, s3)).toBe(s3)
  })

  it('the result card: no map button and the auto-next on the first three stages only', () => {
    expect([0, 1, 2, 3, 4].map(resultShowsMap)).toEqual([false, false, false, true, true])
    // `cleared` already counts the stage just won: stages 1-3 go on by themselves, stage 4 does not
    expect([1, 2, 3, 4].map((n) => resultAutoNext(n, true))).toEqual([true, true, true, false])
    expect(resultAutoNext(1, false)).toBe(false)
  })
})

// A first-timer: a rough aim at the egg's pucks, often too weak (the 0.1.2 players' short tugs).
const fumbler: Bot = (world, side, rng) => {
  const mine = launchable(world, side)
  if (!mine.length) return null
  const P = mine[Math.floor(rng() * mine.length)]!
  const foes = livingOnBoard(world, side === 'player' ? 'npc' : 'player')
  const E = foes[Math.floor(rng() * foes.length)] ?? P
  const a = Math.atan2(E.y - P.y, E.x - P.x) + (rng() - 0.5) * 1.2
  const sp = (0.12 + rng() * 0.4) * MAX_LAUNCH_SPEED
  return { puckId: P.id, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }
}
// A beginner who pulls hard and aims ±35° off: their misses fly off the far edge.
const slugger: Bot = (world, side, rng) => {
  const shot = fumbler(world, side, rng)
  if (!shot) return null
  const k = (0.5 + rng() * 0.45) * MAX_LAUNCH_SPEED / Math.hypot(shot.vx, shot.vy)
  return { ...shot, vx: shot.vx * k, vy: shot.vy * k }
}
const THROWN = { aimError: 0, fullPower: 0, throwing: true }
const winRate = (stageId: string, bot: Bot, relief: boolean, n: number): number => {
  let wins = 0
  for (let i = 0; i < n; i++) {
    const r = playMatch({
      stage: getStage(stageId), bot, seed: 17 + i * 7919, playerFirst: true,
      npcHandicap: relief ? THROWN : undefined,
      guard: relief ? { shots: Infinity, maxRefusals: 2 } : { shots: 2, maxRefusals: 2 },
      minPower: relief ? ONBOARDING_MIN_POWER : undefined
    })
    if (r.result === 'win') wins++
  }
  return wins / n
}

describe('the thrown stage 1 (measured 22 Dec 2026, 120 seeds: fumbler 2 % → 100 %, random 5 → 99 %, wild 8 → 100 %, straight 75 → 100 %, lookahead 94 → 100 %)', () => {
  it('the rescue: the egg throws its last puck only once the player is down to two', () => {
    const e = (ownLost: number, theirLost = 0): Evaluated => ({ puckId: 1, angle: 0, power: 1, key: 'k', score: ownLost >= 3 ? -1000 : -14 * ownLost, theirLost, ownLost, foeHits: 1 })
    const all = [e(0), e(1), e(2), e(3), e(1, 1)]
    // egg 3, player 5: two at a time (THROWING_MIN_WANT, #Event-Analysis: a quicker first match), never the last,
    // never a player's puck
    expect(throwingPick(all, 3, createRng(1), 5)!.ownLost).toBe(2)
    // egg 3, player 3: two
    expect(throwingPick(all, 3, createRng(1), 3)!.ownLost).toBe(2)
    // egg 2, player 5: one, the last kept
    expect(throwingPick([e(0), e(1), e(2), e(1, 1)], 2, createRng(1), 5)!.ownLost).toBe(1)
    // egg 3, player 2: one more than the gap, the last kept
    expect(throwingPick(all, 3, createRng(1), THROWING_RESCUE_AT)!.ownLost).toBe(2)
    // the egg's last puck: kept while the player has 3, thrown once they are down to 2 (the rescue)
    const last = [e(0), e(1), e(1, 1)].map((x) => (x.ownLost === 1 ? { ...x, score: -1000 } : x))
    expect(throwingPick(last, 1, createRng(1), 3)!.ownLost).toBe(0)
    expect(throwingPick(last, 1, createRng(1), THROWING_RESCUE_AT)).toMatchObject({ ownLost: 1, theirLost: 0 })
  })

  it('the throwing egg never knocks a player puck off, and throws its own', () => {
    let taken = 0
    let thrown = 0
    for (let i = 0; i < 6; i++) {
      const rng = createRng(17 + i * 7919)
      const m = new SnapMatch({ stage: getStage('w1-1'), playerFirst: true, npcLevel: 1, brain: brainFor('planner', THROWN), rng })
      m.world.record = false
      m.start()
      let before = { p: 0, n: 0 }
      let eggTurn = false
      for (let g = 0; g < 200000 && m.phase !== 'game_over'; g++) {
        if (m.phase === 'player_turn') {
          if (eggTurn) {
            taken += before.p - livingOnBoard(m.world, 'player').length
            thrown += before.n - livingOnBoard(m.world, 'npc').length
            eggTurn = false
          }
          const shot = fumbler(m.world, 'player', rng)
          const p = shot && m.world.pucks.find((q) => q.id === shot.puckId)
          if (!shot || !p) break
          m.launch(p, shot.vx, shot.vy, 'player')
        } else {
          if (m.phase === 'npc_turn' && !eggTurn) { eggTurn = true; before = { p: livingOnBoard(m.world, 'player').length, n: livingOnBoard(m.world, 'npc').length } }
          m.step(FIXED_DT)
        }
      }
    }
    expect(taken).toBe(0)
    expect(thrown).toBeGreaterThan(6)
  }, 120_000)

  it('a fumbling first-timer wins it nearly always; the egg as tuned beats them', () => {
    expect(winRate('w1-1', fumbler, true, 24)).toBeGreaterThanOrEqual(0.9)
    expect(winRate('w1-1', fumbler, false, 24)).toBeLessThanOrEqual(0.15)
  }, 240_000)

  it('a hard-pulling, wild beginner wins it almost always too', () => {
    expect(winRate('w1-1', slugger, true, 24)).toBeGreaterThanOrEqual(0.9)
    expect(winRate('w1-1', slugger, false, 24)).toBeLessThanOrEqual(0.25)
  }, 240_000)

  it('a real player wins it every time', () => {
    expect(winRate('w1-1', straightBot, true, 12)).toBe(1)
    expect(winRate('w1-1', lookaheadBot, true, 6)).toBe(1)
  }, 240_000)

  it('the floor: from stage 2 on the egg does not throw, and a fumbler still loses there', () => {
    for (const id of ['w1-2', 'w1-3']) expect(onboardingRelief(id, 1, true).throwing).toBe(false)
    expect(winRate('w1-2', fumbler, false, 16)).toBeLessThanOrEqual(0.5)
  }, 240_000)
})

// A player who has got going: copies the lesson hand every other shot (a strong plan, with a human hand: ±12°, ±20 %
// power), otherwise aims at the nearest egg puck (±15°, medium pull).
const learner: Bot = (world, side, rng) => {
  const mine = launchable(world, side)
  if (!mine.length) return null
  const foes = livingOnBoard(world, side === 'player' ? 'npc' : 'player')
  let P = mine[0]!
  let E = foes[0] ?? P
  let bd = Infinity
  for (const m of mine) for (const f of foes) { const d = Math.hypot(f.x - m.x, f.y - m.y); if (d < bd) { bd = d; P = m; E = f } }
  const a = Math.atan2(E.y - P.y, E.x - P.x) + (rng() - 0.5) * 0.52
  const sp = (0.35 + rng() * 0.4) * MAX_LAUNCH_SPEED
  return { puckId: P.id, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }
}
const follower: Bot = (world, side, rng) => {
  if (rng() < 0.5) return learner(world, side, rng)
  const s = lookaheadBot(world, side, rng)
  if (!s) return learner(world, side, rng)
  const a = Math.atan2(s.vy, s.vx) + (rng() - 0.5) * 0.42
  const sp = Math.min(MAX_LAUNCH_SPEED, Math.hypot(s.vx, s.vy) * (0.8 + rng() * 0.4))
  return { puckId: s.puckId, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }
}
const firstTry = (stageId: string, bot: Bot, soft: boolean, n: number): number => {
  let wins = 0
  for (let i = 0; i < n; i++) {
    const r = playMatch({
      stage: getStage(stageId), bot, seed: 17 + i * 7919, playerFirst: true, npcLevel: getStage(stageId).ai.level,
      npcHandicap: soft ? SOFT_EGG[stageId] : null, minPower: ['w1-2', 'w1-3'].includes(stageId) ? ONBOARDING_MIN_POWER : undefined
    })
    if (r.result === 'win') wins++
  }
  return wins / n
}

describe('the looser egg of stages 2-4 (#rec-9, #Event-Analysis, measured 22 Dec 2026, 20 seeds: a lesson follower 25-35 % → 60-80 % first try, a fumbler 0 → 20-45 %)', () => {
  it('a player who follows the lesson wins most first tries; the egg as tuned beats them', () => {
    const soft = ['w1-2', 'w1-3', 'w1-4'].map((id) => firstTry(id, follower, true, 12))
    const tuned = ['w1-2', 'w1-3', 'w1-4'].map((id) => firstTry(id, follower, false, 12))
    expect(soft.reduce((a, b) => a + b) / 3).toBeGreaterThanOrEqual(0.55)
    for (const w of soft) expect(w).toBeGreaterThanOrEqual(0.4)
    expect(tuned.reduce((a, b) => a + b) / 3).toBeLessThanOrEqual(0.4)
  }, 600_000)

  it('the floor: a fumbler still loses stages 3-4 at least half the time against the looser egg', () => {
    for (const id of ['w1-3', 'w1-4']) expect(firstTry(id, fumbler, true, 24), id).toBeLessThanOrEqual(0.5) // (12 seeds swing by 25 points)
    // Stage 2 is the Bomb Pucks' stage since 22 Dec 2026 (#rec-20): no board bomb, spread pucks, a looser egg. Its
    // floor is looser (30 seeds: fumbler 57 %; bots fire no specials), still short of a sure thing.
    expect(firstTry('w1-2', fumbler, true, 12)).toBeLessThanOrEqual(0.75)
  }, 600_000)

  // #rec-16 (40 seeds, scripts/balance/boss-first-try.mjs): lesson follower 0 % as tuned → 48 %, fumbler 15 %.
  it('the boss (Big Yolk): a lesson follower wins a real share of first tries; a fumbler still mostly loses', () => {
    expect(firstTry('w1-5', follower, true, 16)).toBeGreaterThanOrEqual(0.3)
    expect(firstTry('w1-5', follower, false, 16)).toBeLessThanOrEqual(0.15)
    expect(firstTry('w1-5', fumbler, true, 24)).toBeLessThanOrEqual(0.55) // (40 seeds: 40 %; since 28 Dec 2026 the pigeon takes some of the row for it)
  }, 600_000)
})

describe('engine input on the first stages (#rec-1, #rec-2)', () => {
  beforeEach(() => { vi.resetModules() })
  afterEach(() => { vi.restoreAllMocks() })

  const RELIEF = { guardAllShots: false, tapLesson: true, minPower: ONBOARDING_MIN_POWER }
  const start = async (opts: Record<string, unknown> = {}) => {
    const mod = await import('../../src/game/snap/engine')
    const engine = mod.default()
    engine.setViewport(380, 380)
    engine.initGame({ perSide: 8, playerFirst: true, autoStart: true, ...opts })
    mod.__stepFor(1)
    expect(engine.phase.value).toBe('player_turn')
    return { mod, engine }
  }

  it('a tap on a puck answers at once: the pull-back hand there, then the lesson from THAT puck', async () => {
    const { mod, engine } = await start({ relief: RELIEF })
    const me = mod.__pucks().filter((p) => p.owner === 'player')[6]!
    engine.beginDrag(me.x, me.y)
    engine.releaseDrag()
    expect(engine.phase.value).toBe('player_turn')
    expect(engine.pullBack.value).not.toBeNull()
    mod.__stepFor(1.1)
    expect(engine.hint.value).not.toBeNull()
    expect(engine.hintPuck.value).toEqual({ x: me.x, y: me.y })
  })

  it('without the relief a tap keeps postponing the lesson (the 0.1.2 trap)', async () => {
    const { mod, engine } = await start()
    const me = mod.__pucks().filter((p) => p.owner === 'player')[6]!
    for (let i = 0; i < 4; i++) {
      mod.__stepFor(1.5)
      engine.beginDrag(me.x, me.y)
      engine.releaseDrag()
    }
    expect(engine.pullBack.value).toBeNull()
    expect(engine.hint.value).toBeNull()
  })

  it('a press on an egg puck: the ✕ and the lesson at once', async () => {
    const { mod, engine } = await start({ relief: RELIEF })
    const refused = vi.fn()
    mod.setOnRefused(refused)
    const egg = mod.__pucks().find((p) => p.owner === 'npc')!
    engine.beginDrag(egg.x, egg.y)
    expect(engine.isDragging.value).toBe(false)
    expect(refused).toHaveBeenCalledTimes(1)
    mod.__stepFor(0.05)
    expect(engine.hint.value).not.toBeNull()
  })

  it('a press on the empty board: the pull-back hand at the lesson puck, then the lesson (#rec-8)', async () => {
    const { mod, engine } = await start({ relief: RELIEF })
    mod.__stepFor(0.5) // the lesson is planned by now
    const empty = { x: 4.5, y: 4.5 }
    expect(mod.__pucks().some((p) => Math.hypot(p.x - empty.x, p.y - empty.y) < 1.5)).toBe(false)
    engine.beginDrag(empty.x, empty.y)
    engine.releaseDrag()
    expect(engine.isDragging.value).toBe(false)
    expect(engine.phase.value).toBe('player_turn')
    const pb = engine.pullBack.value
    expect(pb).not.toBeNull()
    mod.__stepFor(1.1)
    expect(engine.hint.value).not.toBeNull()
    // the hand pointed at the very puck the lesson pulls
    const hp = engine.hintPuck.value!
    const lessonPuck = mod.__pucks().find((p) => p.x === hp.x && p.y === hp.y)!
    expect(lessonPuck.owner).toBe('player')
  })

  it('the first shot of the match: the lesson at once on the first stages, after the idle count otherwise (#rec-15)', async () => {
    const first = await start({ relief: RELIEF })
    first.mod.__stepFor(0.5)
    expect(first.engine.hint.value).not.toBeNull()
    const plain = await start()
    plain.mod.__stepFor(0.5)
    expect(plain.engine.hint.value).toBeNull()
  })

  it('without the relief the empty board stays silent', async () => {
    const { mod, engine } = await start()
    engine.beginDrag(4.5, 4.5)
    engine.releaseDrag()
    expect(engine.pullBack.value).toBeNull()
    mod.__stepFor(0.05)
    expect(engine.hint.value).toBeNull()
  })

  it('a pull under the minimum power is no shot: the aim says so, the release answers like a tap', async () => {
    for (const relief of [RELIEF, undefined]) {
      const { mod, engine } = await start({ relief })
      const me = mod.__pucks().filter((p) => p.owner === 'player')[3]!
      engine.beginDrag(me.x, me.y)
      engine.updateDrag(me.x, me.y + me.radius * 1.3)
      const weak = engine.aim.value!
      engine.releaseDrag()
      if (relief) {
        expect(weak.cancel).toBe(true)
        expect(engine.phase.value).toBe('player_turn')
        expect(engine.pullBack.value).not.toBeNull()
      } else {
        expect(weak.cancel).toBe(false)
        expect(engine.phase.value).toBe('player_launched')
      }
    }
  })

  it('the thrown stage 1 guards every shot, not just the first two', async () => {
    for (const guardAllShots of [true, false]) {
      const { mod, engine } = await start({ guardOwnLoss: true, relief: { ...RELIEF, guardAllShots } })
      mod.__match()!.shots.player = 5
      const me = mod.__pucks().filter((p) => p.owner === 'player')[3]!
      vi.spyOn(performance, 'now').mockReturnValue(1e9)
      engine.beginDrag(me.x, me.y)
      engine.updateDrag(me.x, me.y - 2)
      engine.releaseDrag()
      expect(engine.phase.value).toBe(guardAllShots ? 'player_turn' : 'player_launched')
    }
  })
})

describe('the result card on the first stages (#rec-4)', () => {
  const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
  const stars = { win: true, keep: false, quick: false, stars: 1 }
  let clock = 0
  beforeEach(() => {
    clock = 0
    vi.useFakeTimers()
    vi.spyOn(performance, 'now').mockImplementation(() => clock)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(clock), 16))
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 100) { clock += 100; vi.advanceTimersByTime(100) } }
  const card = (props: Record<string, unknown>) =>
    mount(SnapResultCard, { props: { coins: 10, stars, thresholds: { pucksLeft: 3, shots: 2 }, ...props }, global: { plugins: [i18n] }, attachTo: document.body })

  it('a win goes on by itself after the count; the fuse burns down under Next', async () => {
    const w = card({ result: 'win', autoNextMs: AUTO_NEXT_MS })
    await nextTick()
    expect(w.find('.result__fuse').exists()).toBe(true)
    run(AUTO_NEXT_MS - 200)
    expect(w.emitted('next')).toBeUndefined()
    run(1000)
    expect(w.emitted('next')).toHaveLength(1)
    w.unmount()
  })

  it('any press keeps the card; a hold stops the count', async () => {
    const kept = card({ result: 'win', autoNextMs: AUTO_NEXT_MS })
    run(1000)
    window.dispatchEvent(new Event('pointerdown'))
    await nextTick()
    run(AUTO_NEXT_MS * 2)
    expect(kept.emitted('next')).toBeUndefined()
    expect(kept.find('.result__fuse').exists()).toBe(false)
    kept.unmount()
    const held = card({ result: 'win', autoNextMs: AUTO_NEXT_MS, holdAutoNext: true })
    run(AUTO_NEXT_MS * 2)
    expect(held.emitted('next')).toBeUndefined()
    await held.setProps({ holdAutoNext: false })
    run(AUTO_NEXT_MS + 600)
    expect(held.emitted('next')).toHaveLength(1)
    held.unmount()
  })

  it('a loss on the first stages offers only "Continue" (the stage again); no count on a loss', async () => {
    const w = card({ result: 'lose', stars: { ...stars, win: false, stars: 0 }, showMap: false, autoNextMs: AUTO_NEXT_MS })
    expect(w.findAll('.result__buttons button')).toHaveLength(1)
    expect(w.find('.result__primary').text()).toBe('Continue')
    expect(w.find('.result__fuse').exists()).toBe(false)
    run(AUTO_NEXT_MS * 2)
    expect(w.emitted('next')).toBeUndefined()
    w.unmount()
  })
})
