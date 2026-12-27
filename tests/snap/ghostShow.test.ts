// The ghost player (owner 23 Dec 2026, stages/ghostShow.ts): on the player's first turn of stage 1 and stage 2,
// until each is won, a see-through player shows a shot. Stage 1's knocks exactly two eggs off; stage 2's comes only to a
// player who does nothing for 4 s (owner 27 Dec 2026), with the bomb that is loaded already, and takes eight of the ten pins; the real board never moves, presses and pulls leave it playing, and stage 1's lesson then
// shows the very shot the ghost played.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/game/snap/mechanics/index'
import { GHOST_SHOW, GHOST_SHOW_DELAY_S, ghostShowFor, ghostShowTimes } from '@/game/snap/stages/ghostShow'
import { ONBOARDING_MIN_POWER, onboardingRelief } from '@/game/snap/onboarding'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'
import { playout } from '@/game/snap/sim/playout'
import { createWorld } from '@/game/snap/sim/world'
import { getStage } from '@/game/snap/stages'

describe('the ghost player\'s shots on the starting boards', () => {
  for (const [id, shot] of Object.entries(GHOST_SHOW)) {
    it(`${id}: ${shot.special ?? 'a plain shot'} takes exactly ${shot.knocks} eggs off and loses nothing, also nudged`, () => {
      const world = createWorld(getStage(id))
      const p = world.pucks.filter((q) => q.owner === 'player')[shot.puck]!
      expect(p.unit ?? 'normal').toBe('normal')
      for (const da of [0, -0.02, 0.02]) for (const dp of [0, -0.05, 0.05]) {
        const s = (shot.power + dp) * MAX_LAUNCH_SPEED
        const r = playout(world, 'player', p.id, Math.cos(shot.angle + da) * s, Math.sin(shot.angle + da) * s, { trace: true, special: shot.special ?? undefined })
        expect(r.theirLost, `aim ${da} power ${dp}`).toBe(shot.knocks)
        expect(r.ownLost).toBe(0)
        // (stage 2: the shot's bomb, and the bomb egg among the pins may follow)
        if (shot.special === 'bomb') expect(r.blasts?.length ?? 0).toBeGreaterThanOrEqual(1)
        else expect(r.blasts?.length ?? 0).toBe(0)
      }
    })
  }

  it('stage 2\'s show loads a bomb, stage 1\'s does not; the pull is clearly seen (70 %)', () => {
    expect(GHOST_SHOW['w1-1']!.special).toBeNull()
    expect(GHOST_SHOW['w1-2']!.special).toBe('bomb')
    for (const s of Object.values(GHOST_SHOW)) expect(s.power).toBeGreaterThanOrEqual(0.6)
  })
})

describe('who sees the ghost player', () => {
  it('stage 1 until it is won, stage 2 until it is won, nowhere else, never outside the campaign', () => {
    expect(ghostShowFor('w1-1', 0, true)).toBe(GHOST_SHOW['w1-1'])
    expect(ghostShowFor('w1-1', 1, true)).toBeNull()
    expect(ghostShowFor('w1-2', 1, true)).toBe(GHOST_SHOW['w1-2'])
    expect(ghostShowFor('w1-2', 2, true)).toBeNull()
    expect(ghostShowFor('w1-3', 2, true)).toBeNull()
    expect(ghostShowFor('w1-1', 0, false)).toBeNull()
    expect(onboardingRelief('w1-1', 0, true).ghostShow).toBe(GHOST_SHOW['w1-1'])
    expect(onboardingRelief('w1-2', 1, true).ghostShow).toBe(GHOST_SHOW['w1-2'])
    expect(onboardingRelief('w1-4', 3, true).ghostShow).toBeNull()
  })

  it('the bomb show taps the button first; both end after their replay and a short linger', () => {
    const plain = ghostShowTimes(false, 1.5)
    const bomb = ghostShowTimes(true, 1.5)
    expect(plain.arm).toBeNull()
    expect(bomb.arm!.land).toBeLessThan(bomb.pullFrom)
    expect(plain.pullFrom).toBeLessThan(plain.pulled)
    expect(plain.pulled).toBeLessThan(plain.release)
    expect(plain.end).toBeCloseTo(plain.release + 1.5 + 0.7)
  })
})

describe('the ghost player in the engine', () => {
  beforeEach(() => { vi.resetModules() })
  afterEach(() => { vi.restoreAllMocks() })

  const start = async (stage: string, cleared: number) => {
    const mod = await import('../../src/game/snap/engine')
    const engine = mod.default()
    engine.setViewport(380, 380)
    const relief = onboardingRelief(stage, cleared, true)
    engine.initGame({ stage, playerFirst: true, autoStart: true, relief })
    expect(engine.ghostShowAhead.value).toBe(true)
    for (let i = 0; i < 200 && engine.phase.value !== 'player_turn'; i++) mod.__stepFor(0.05)
    expect(engine.phase.value).toBe('player_turn')
    return { mod, engine, relief }
  }

  it('stage 1: the show starts on the first turn, the board stays, the lesson waits, then shows the ghost\'s shot', async () => {
    const { mod, engine } = await start('w1-1', 0)
    const before = mod.__pucks().map((p) => [p.id, p.x, p.y])
    mod.__stepFor(GHOST_SHOW_DELAY_S + 0.1)
    const show = engine.ghostShow.value!
    expect(show).not.toBeNull()
    expect(show.special).toBeNull()
    expect(engine.hint.value).toBeNull()
    const shooter = mod.__pucks().filter((p) => p.owner === 'player')[GHOST_SHOW['w1-1']!.puck]!
    expect(show.puckId).toBe(shooter.id)
    expect(show.frames.length).toBeGreaterThan(0)
    // through the whole show: nothing real moves, nothing is shot
    mod.__stepFor(show.times.end)
    expect(mod.__pucks().map((p) => [p.id, p.x, p.y])).toEqual(before)
    expect(engine.playerShots()).toBe(0)
    expect(engine.ghostShow.value).toBeNull()
    expect(engine.ghostShowAhead.value).toBe(false)
    // the lesson comes at once, from the puck the ghost shot
    mod.__stepFor(0.1)
    expect(engine.hint.value).not.toBeNull()
    expect(engine.hintPuck.value).toEqual({ x: shooter.x, y: shooter.y })
    expect(engine.hint.value!.angle).toBeCloseTo(GHOST_SHOW['w1-1']!.angle)
  })

  it('stage 2: nothing for four seconds, then the show with the loaded bomb; its replay carries the blast; nothing is spent', async () => {
    const { mod, engine } = await start('w1-2', 1)
    mod.__stepFor(3.7)
    expect(engine.ghostShow.value).toBeNull()
    expect(engine.hint.value).toBeNull()
    // a pull starts the count again
    const me = mod.__pucks().filter((p) => p.owner === 'player')[4]!
    engine.beginDrag(me.x, me.y); engine.updateDrag(me.x, me.y + 1.2)
    mod.__stepFor(1)
    engine.cancelDrag()
    mod.__stepFor(3.7)
    expect(engine.ghostShow.value).toBeNull()
    mod.__stepFor(0.5)
    const show = engine.ghostShow.value!
    expect(show.special).toBe('bomb')
    expect(show.times.arm).toBeNull()
    // the guide path telegraphs the bomb's blast at its end, as a real armed drag does
    expect(show.frames.at(-1)!.blast).not.toBeNull()
    expect(engine.armedSpecial.value).toBeNull()
    mod.__stepFor(show.times.end)
    expect(engine.ghostShow.value).toBeNull()
    expect(mod.__pucks().filter((p) => p.owner === 'npc' && p.alive)).toHaveLength(10)
    expect(engine.playerShots()).toBe(0)
  })

  it('presses, taps and the player\'s own pull leave the show playing: its clock never resets (owner 23 Dec 2026)', async () => {
    const { mod, engine } = await start('w1-1', 0)
    mod.__stepFor(GHOST_SHOW_DELAY_S + 0.3)
    const show = engine.ghostShow.value!
    expect(show).not.toBeNull()
    const c0 = engine.ghostShowClock()
    // a press on the empty board, a tap on an egg, a pull from another puck held then cancelled
    engine.beginDrag(4, 4); engine.releaseDrag()
    const egg = mod.__pucks().find((p) => p.owner === 'npc')!
    engine.beginDrag(egg.x, egg.y); engine.cancelDrag()
    const other = mod.__pucks().filter((p) => p.owner === 'player')[3]!
    engine.beginDrag(other.x, other.y)
    engine.updateDrag(other.x, other.y + 1.2)
    mod.__stepFor(0.6)
    expect(engine.isDragging.value).toBe(true)
    expect(engine.ghostShow.value).toBe(show)
    expect(engine.ghostShowClock()).toBeGreaterThan(c0 + 0.5)
    engine.cancelDrag()
    mod.__stepFor(0.2)
    expect(engine.ghostShow.value).toBe(show)
    expect(engine.playerShots()).toBe(0)
    // it plays to its end
    mod.__stepFor(show.times.end)
    expect(engine.ghostShow.value).toBeNull()
  })

  it('a show starts while the player is already pulling', async () => {
    const { mod, engine } = await start('w1-1', 0)
    const other = mod.__pucks().filter((p) => p.owner === 'player')[3]!
    engine.beginDrag(other.x, other.y)
    engine.updateDrag(other.x, other.y + 1.2)
    mod.__stepFor(GHOST_SHOW_DELAY_S + 0.2)
    expect(engine.ghostShow.value).not.toBeNull()
    engine.cancelDrag()
  })

  it('a real shot ends it; a click on the ghost\'s puck fires the very shot it shows', async () => {
    const { mod, engine } = await start('w1-1', 0)
    mod.__stepFor(GHOST_SHOW_DELAY_S + 0.3)
    const show = engine.ghostShow.value!
    const me = mod.__pucks().find((p) => p.id === show.puckId)!
    engine.beginDrag(me.x, me.y)
    engine.releaseDrag()
    expect(engine.playerShots()).toBe(1)
    mod.__stepFor(0.05)
    expect(engine.ghostShow.value).toBeNull()
    expect(engine.ghostShowAhead.value).toBe(false)
    for (let i = 0; i < 200 && engine.phase.value === 'player_launched'; i++) mod.__stepFor(0.05)
    expect(mod.__pucks().filter((p) => p.owner === 'npc' && p.alive)).toHaveLength(5 - GHOST_SHOW['w1-1']!.knocks)
  })

  it('a board that does not give the promised shot shows nothing (and the lesson comes as before)', async () => {
    const mod = await import('../../src/game/snap/engine')
    const engine = mod.default()
    engine.setViewport(380, 380)
    // the promised shot, but a board of another stage: its playout cannot give exactly the same
    engine.initGame({ stage: 'w1-3', playerFirst: true, autoStart: true, relief: { tapLesson: true, minPower: ONBOARDING_MIN_POWER, ghostShow: { ...GHOST_SHOW['w1-1']!, knocks: 5 } } })
    for (let i = 0; i < 200 && engine.phase.value !== 'player_turn'; i++) mod.__stepFor(0.05)
    mod.__stepFor(GHOST_SHOW_DELAY_S + 0.2)
    expect(engine.ghostShow.value).toBeNull()
    expect(engine.ghostShowAhead.value).toBe(false)
    mod.__stepFor(0.5)
    expect(engine.hint.value).not.toBeNull()
  })

  it('the scene holds the "Try it!" bubble for the show and mounts the show over the HUD', async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const scene = readFileSync(resolve(__dirname, '../../src/views/SnapScene.vue'), 'utf8')
    expect(scene).toMatch(/if \(p === 'player_turn' && !ghost && tryFirstTimer === null\)/)
    expect(scene).toMatch(/!showLesson\.value && !ghostShowAhead\.value \? 'bomb' as const/)
    expect(scene).toMatch(/SnapGhostShow\(v-if="ghostShow" :show="ghostShow" :clock="engine\.ghostShowClock"/)
  })
})
