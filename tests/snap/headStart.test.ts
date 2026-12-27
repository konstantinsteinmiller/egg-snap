// The head start (owner 27 Dec 2026, sim/match.ts): the player's turn begins while the egg's shot still rolls out, once
// everything will rest within HEAD_START_S; pieces at rest can be shot at once. And stage 2's quick first turn.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@/game/snap/mechanics/index'
import { ANNOUNCE_S, FIXED_DT, HEAD_START_S, SnapMatch } from '@/game/snap/sim/match'
import { legacyBrain } from '@/game/snap/sim/ai/legacy'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, livingOnBoard } from '@/game/snap/sim/world'
import { onboardingRelief } from '@/game/snap/onboarding'
import { classicStage, getStage } from '@/game/snap/stages'
import type { StageDef } from '@/game/snap/stages/types'

const board = (over: Partial<StageDef> = {}): StageDef => ({ ...classicStage(2), formation: { player: [{ x: 1, y: 7 }, { x: 6, y: 7 }], npc: [{ x: 2, y: 1 }, { x: 6, y: 1 }] }, ...over })
/** A match on the egg's turn, its left piece just shot down the board with `v`. */
const shotAt = (v: number, headStart: boolean, stage = board()): SnapMatch => {
  const m = new SnapMatch({ stage, playerFirst: false, npcLevel: 1, brain: legacyBrain(), rng: createRng(3), headStart })
  m.start()
  while (m.phase !== 'npc_turn') m.step(FIXED_DT)
  m.launch(livingOnBoard(m.world, 'npc')[0]!, 0, v, 'npc')
  return m
}
const until = (m: SnapMatch, done: () => boolean): number => { let t = 0; while (!done() && t < 12) { m.step(FIXED_DT); t += FIXED_DT } return t }

describe('the head start', () => {
  it('opens the turn at most HEAD_START_S before the last piece rests, and well before it did', () => {
    const early = shotAt(6, true), late = shotAt(6, false)
    const a = until(early, () => early.phase === 'player_turn')
    expect(anyMoving(early.world)).toBe(true)
    expect(early.tail).toBe(true)
    const rest = until(early, () => !anyMoving(early.world))
    expect(rest).toBeGreaterThan(0.8)
    expect(rest).toBeLessThanOrEqual(HEAD_START_S + 0.05)
    const b = until(late, () => late.phase === 'player_turn')
    expect(b - a).toBeGreaterThan(rest + ANNOUNCE_S - 0.05)
    early.step(FIXED_DT)
    expect(early.tail).toBe(false)
    expect(early.phase).toBe('player_turn')
  })
  it('a shot during it counts as one turn each, and the egg is next', () => {
    const m = shotAt(6, true)
    until(m, () => m.phase === 'player_turn')
    m.launch(livingOnBoard(m.world, 'player')[1]!, 0, -3, 'player')
    expect(m.tail).toBe(false)
    expect(m.shots).toEqual({ player: 1, npc: 1 })
    until(m, () => m.phase === 'npc_turn')
    expect(m.phase).toBe('npc_turn')
  })
  it('waits while a piece is on its way over the edge, or a freezer is about', () => {
    // whatever speed: once the turn is open, nothing that still rolls goes over the edge
    for (let v = 3; v <= 16; v += 0.5) {
      const m = shotAt(v, true)
      until(m, () => m.phase === 'player_turn')
      const going = m.world.pucks.filter((p) => p.falling).length, on = livingOnBoard(m.world, 'npc').length
      until(m, () => !anyMoving(m.world))
      expect(livingOnBoard(m.world, 'npc').length, `speed ${v}, ${going} falling`).toBe(on)
    }
    const f = board(); f.formation = { ...f.formation, npc: [{ x: 2, y: 1 }, { x: 6, y: 1, unit: 'freezer' }] }
    const cold = shotAt(6, true, f)
    until(cold, () => cold.phase !== 'npc_launched')
    expect(anyMoving(cold.world)).toBe(false)
  })
  it('boards whose elements act at a turn\'s end wait for the rest: ice walls, magnets that flip, conveyors', () => {
    for (const id of ['w3-5', 'w2-4']) {
      const m = new SnapMatch({ stage: getStage(id), playerFirst: false, npcLevel: 1, brain: legacyBrain(), rng: createRng(5), headStart: true })
      m.start(); until(m, () => m.phase === 'npc_turn')
      m.launch(livingOnBoard(m.world, 'npc')[0]!, 0, 2, 'npc')
      let moved = false
      until(m, () => { if (m.phase === 'player_turn' && !moved) { moved = true; expect(m.world.mechanics.some((q) => q.def.onTurnEnd) && anyMoving(m.world), id).toBe(false) } return m.phase === 'player_turn' })
      expect(m.phase, id).toBe('player_turn')
    }
  })
})

describe('in the engine', () => {
  beforeEach(() => { vi.resetModules() })
  it('only pieces at rest can be held during the head start', async () => {
    const mod = await import('../../src/game/snap/engine'), engine = mod.default()
    engine.setViewport(380, 380)
    engine.initGame({ stage: board(), playerFirst: true, autoStart: true, headStart: true, rng: createRng(3) })
    mod.__stepFor(1)
    const m = mod.__match()!
    m.launch(livingOnBoard(m.world, 'player')[0]!, 0, -0.5, 'player')
    until(m, () => m.phase === 'npc_turn')
    m.launch(livingOnBoard(m.world, 'npc')[0]!, 0, 6, 'npc')
    until(m, () => m.phase === 'player_turn')
    mod.__stepFor(FIXED_DT)
    const [a, b] = livingOnBoard(m.world, 'player')
    a!.vx = 1.2
    engine.beginDrag(a!.x, a!.y)
    expect(engine.isDragging.value).toBe(false)
    engine.beginDrag(b!.x, b!.y)
    expect(engine.isDragging.value).toBe(true)
    // run into while it is held: let go
    b!.vy = -1
    mod.__stepFor(FIXED_DT)
    expect(engine.isDragging.value).toBe(false)
  })
  it('stage 2 until it is won: the first turn is the player\'s at once, with the banner over it', async () => {
    const mod = await import('../../src/game/snap/engine'), engine = mod.default()
    engine.setViewport(380, 380)
    const relief = onboardingRelief('w1-2', 1, true)
    expect(relief.ghostShow).toMatchObject({ loaded: true, special: 'bomb', waitS: 4 })
    engine.initGame({ stage: 'w1-2', playerFirst: true, autoStart: true, relief, quickStart: !!relief.ghostShow?.loaded })
    expect(engine.phase.value).toBe('player_turn')
    expect(engine.announceOwner.value).toBe('player')
    mod.__stepFor(ANNOUNCE_S + 0.1)
    expect(engine.announceOwner.value).toBeNull()
  })
})
