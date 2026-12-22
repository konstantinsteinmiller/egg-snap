// The Air Strike (owner 22 Dec 2026, #Event-Analysis): an airship crosses the
// egg's pucks; a tap drops a moderate blast (one puck on a direct hit, two to
// four between them, a small push), no tap bombs the last egg piece it flew
// over (one precise kill, never a boss), and the player keeps their turn.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { classicStage } from '@/game/snap/stages'
import { ANNOUNCE_S, FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { createWorld } from '@/game/snap/sim/world'
import { legacyBrain } from '@/game/snap/sim/ai/legacy'
import { AIRSTRIKE_BLAST, AIRSTRIKE_LANE, AIRSTRIKE_TILT, laneY, planStrikePath, strikeX } from '@/game/snap/sim/airstrike'
import { PUCK_RADIUS } from '@/game/snap/physics'
import type { StageDef } from '@/game/snap/stages/types'
import { onboardingRelief } from '@/game/snap/onboarding'
import { SPECIAL_PUCKS } from '@/game/snap/cosmetics'
import { SNAP_CUES } from '@/game/snap/assets'

const P = (x: number, y: number, unit?: string) => ({ x, y, ...(unit ? { unit } : {}) })
const stageOf = (npc: { x: number; y: number; unit?: string }[], player = [P(1, 7), P(4, 7), P(7, 7)]): StageDef =>
  ({ ...classicStage(1), formation: { player, npc } }) as StageDef

const matchOn = (stage: StageDef): SnapMatch => {
  const m = new SnapMatch({ stage, playerFirst: true, npcLevel: 1, brain: legacyBrain(), rng: createRng(5) })
  m.start()
  for (let t = 0; t < ANNOUNCE_S + 0.1; t += FIXED_DT) m.step(FIXED_DT)
  expect(m.phase).toBe('player_turn')
  return m
}
const run = (m: SnapMatch, seconds: number): void => { for (let t = 0; t < seconds; t += FIXED_DT) m.step(FIXED_DT) }
const alive = (m: SnapMatch, owner: 'player' | 'npc'): number => m.world.pucks.filter((p) => p.owner === owner && p.alive && !p.falling).length

describe('the lane', () => {
  it('flies over the most egg pieces, and bombs the last one it passes', () => {
    const w = createWorld(stageOf([P(2, 2), P(3, 2), P(5, 2), P(6, 4)]), { rng: createRng(1) })
    const path = planStrikePath(w, () => 0.2)!
    expect(Math.abs(path.y - 2)).toBeLessThanOrEqual(AIRSTRIKE_LANE)
    expect(path.dir).toBe(1)
    // left to right: the last one over the lane is the one at x 5
    expect(w.pucks.find((p) => p.id === path.autoId)).toMatchObject({ x: 5, y: 2 })
    const back = planStrikePath(w, () => 0.8)!
    expect(back.dir).toBe(-1)
    expect(w.pucks.find((p) => p.id === back.autoId)).toMatchObject({ x: 2, y: 2 })
  })
  it('slants a little through pieces standing on a diagonal (owner 22 Dec 2026)', () => {
    // a gentle diagonal, 0.2 down per cell
    const w = createWorld(stageOf([P(1, 2), P(3, 2.4), P(5, 2.8), P(7, 3.2)]), { rng: createRng(1) })
    const path = planStrikePath(w, () => 0.2)!
    expect(path.tilt).toBeCloseTo(0.2, 5)
    // it passes over every one of them, and bombs the last along its flight
    for (const p of w.pucks.filter((q) => q.owner === 'npc')) expect(Math.abs(laneY(path, p.x, w.units) - p.y)).toBeLessThan(0.05)
    expect(w.pucks.find((p) => p.id === path.autoId)).toMatchObject({ x: 7 })
    // level outside the board, where it comes in and leaves
    expect(laneY(path, -3, w.units)).toBeCloseTo(laneY(path, 0, w.units))
    expect(laneY(path, w.units + 3, w.units)).toBeCloseTo(laneY(path, w.units, w.units))
  })
  it('never slants more than AIRSTRIKE_TILT, and a tap drops on the slanted lane', () => {
    const steep = createWorld(stageOf([P(1, 2), P(2, 2.6), P(3, 3.2)]), { rng: createRng(1) })
    // 0.6 down per cell, held to the cap
    expect(planStrikePath(steep, () => 0.2)!.tilt).toBeCloseTo(AIRSTRIKE_TILT, 6)
    const m = matchOn(stageOf([P(1, 2), P(3, 2.4), P(5, 2.8), P(7, 3.2)]))
    expect(m.startStrike()).toBe(true)
    const s = m.strike!
    while (s.path.dir * (strikeX(s) - 5) < 0) m.step(FIXED_DT)
    expect(m.releaseStrike()).toBe(true)
    expect(s.drop!.y).toBeCloseTo(laneY(s.path, s.drop!.x, m.world.units), 6)
    expect(Math.abs(s.drop!.y - 2.8)).toBeLessThan(0.05)
  })
  it('never targets a boss, and does not fly when only a boss is left', () => {
    const w = createWorld(stageOf([P(4, 2, 'heavy')]), { rng: createRng(1) })
    expect(planStrikePath(w, () => 0.2)).toBeNull()
  })
})

describe('the blast is sized for one puck, or a lucky few', () => {
  it('a bomb on a puck takes only that one; one between three or four takes them all', () => {
    // pucks about one cell apart: a direct hit misses the neighbours
    expect(AIRSTRIKE_BLAST).toBeLessThan(1)
    // the middle of a 1-cell square of four is 0.71 from each: all four
    expect(Math.SQRT1_2).toBeLessThan(AIRSTRIKE_BLAST)
    expect(PUCK_RADIUS).toBeLessThan(AIRSTRIKE_BLAST)
  })
})

describe('in a match', () => {
  it('without a tap, the airship kills exactly its target and the player keeps the turn', () => {
    const m = matchOn(stageOf([P(2, 2), P(3, 2), P(5, 2), P(2, 5)]))
    expect(m.startStrike()).toBe(true)
    const target = m.strike!.path.autoId
    expect(m.phase).toBe('player_turn')
    run(m, 6)
    expect(m.strike).toBeNull()
    expect(m.world.pucks.find((p) => p.id === target)).toBeUndefined()
    expect(alive(m, 'npc')).toBe(3)
    expect(alive(m, 'player')).toBe(3)
    expect(m.phase).toBe('player_turn')
    expect(m.shots.player).toBe(0)
  })

  it('a tap over the middle of a cluster takes several at once', () => {
    // four in a 1-cell square, the lane right through its middle
    const m = matchOn(stageOf([P(3, 2), P(4, 2), P(3, 3), P(4, 3), P(7, 5)]))
    expect(m.startStrike()).toBe(true)
    const s = m.strike!
    expect(s.path.y).toBeCloseTo(2.5)
    // fly until the airship is over x = 3.5, then release
    while (s.path.dir * (strikeX(s) - 3.5) < 0) m.step(FIXED_DT)
    expect(m.releaseStrike()).toBe(true)
    expect(m.releaseStrike()).toBe(false)
    run(m, 6)
    expect(alive(m, 'npc')).toBe(1)
    expect(m.phase).toBe('player_turn')
  })

  it('a boss in the blast is pushed, not destroyed', () => {
    const m = matchOn(stageOf([P(4, 2, 'heavy'), P(5.6, 2)]))
    expect(m.startStrike()).toBe(true)
    const s = m.strike!
    while (s.path.dir * (strikeX(s) - 4) < 0) m.step(FIXED_DT)
    m.releaseStrike()
    run(m, 6)
    expect(m.world.pucks.some((p) => p.unit === 'heavy' && p.alive && !p.falling)).toBe(true)
  })

  it('the last egg piece gone ends the match as a win', () => {
    const m = matchOn(stageOf([P(4, 2)]))
    expect(m.startStrike()).toBe(true)
    run(m, 6)
    expect(m.phase).toBe('game_over')
    expect(m.result).toBe('win')
  })

  it('only on the player\'s own turn, one at a time', () => {
    const m = matchOn(stageOf([P(3, 2), P(5, 2)]))
    expect(m.startStrike()).toBe(true)
    expect(m.startStrike()).toBe(false)
    const n = new SnapMatch({ stage: stageOf([P(3, 2)]), playerFirst: false, npcLevel: 1, brain: legacyBrain(), rng: createRng(2) })
    n.start()
    run(n, ANNOUNCE_S + 0.1)
    expect(n.phase).toBe('npc_turn')
    expect(n.startStrike()).toBe(false)
  })
})

describe('where the player gets one', () => {
  it('stage 1 brings a free strike in the campaign while the first stages run', () => {
    expect(onboardingRelief('w1-1', 0, true).freeAirstrike).toBe(true)
    expect(onboardingRelief('w1-1', 3, true).freeAirstrike).toBe(true)
    expect(onboardingRelief('w1-2', 1, true).freeAirstrike).toBe(false)
    expect(onboardingRelief('w1-1', 0, false).freeAirstrike).toBe(false)
    expect(onboardingRelief('w1-1', 5, true).freeAirstrike).toBe(false)
  })
  it('the first knock-off beat runs on the first five stages only', () => {
    expect(onboardingRelief('w1-3', 2, true).firstKnockBeat).toBe(true)
    expect(onboardingRelief('w1-3', 5, true).firstKnockBeat).toBe(false)
  })
  it('the shop sells it in the Specials tab, with its own icon, sounds and strings', () => {
    const s = SPECIAL_PUCKS.find((x) => x.id === 'airstrike')!
    expect(s.price).toBeGreaterThan(0)
    expect(s.pack).toBeGreaterThan(0)
    expect(SNAP_CUES).toEqual(expect.arrayContaining(['airship', 'bomb-drop']))
    const en = readFileSync(join(process.cwd(), 'src/i18n/locales/en.ts'), 'utf8')
    expect(en).toMatch(/'airstrike': \{ 'name': 'Air Strike'/)
    expect(en).toMatch(/'airstrike': \{ 'packHelp':/)
  })
})
