// @vitest-environment node
// The difficulty switch (roadmap #6): Easy / Normal / Hard. Normal: 2 % aim
// error and one shot in ten aimed at a player puck and an own piece together.
// Easy: 12 % aim error, friendly fire on a quarter of the shots (a bounce off
// a player puck into its own), a bomb that catches one puck only, a glue puck
// that rolls off after its hit. Hard: no aim error, a sharper planner.
import { describe, expect, it } from 'vitest'
import { classicStage } from '@/game/snap/stages'
import type { StageDef } from '@/game/snap/stages'
import { NPC_STYLES, SNAP_DIFFICULTIES, npcStyleFor, settingOf, snapDifficultyOf } from '@/game/snap/stages/difficulty'
import { GLUE_DROP_TRY, choosePlan, evaluateCandidate, executePlan, specialCandidates } from '@/game/snap/sim/ai/planner'
import type { Evaluated } from '@/game/snap/sim/ai/planner'
import { createRng } from '@/game/snap/sim/rng'
import { createWorld } from '@/game/snap/sim/world'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'

const plan = (id: number, extra: Partial<Evaluated> = {}): Evaluated => ({
  puckId: id, angle: 0, power: 0.75, key: `k${id}`, score: 0, theirLost: 0, ownLost: 0, foeHits: 0, ownHits: 0, ...extra
})
/** An rng that always says "yes" to a chance roll (0 < any p). */
const yes = () => 0
/** And one that always says "no". */
const no = () => 0.999999

describe('the setting', () => {
  it('maps the shared user difficulty: medium is Normal, junk is Normal', () => {
    expect(SNAP_DIFFICULTIES).toEqual(['easy', 'normal', 'hard'])
    expect(snapDifficultyOf('easy')).toBe('easy')
    expect(snapDifficultyOf('medium')).toBe('normal')
    expect(snapDifficultyOf('hard')).toBe('hard')
    expect(snapDifficultyOf('x')).toBe('normal')
    expect(snapDifficultyOf(undefined)).toBe('normal')
    for (const d of SNAP_DIFFICULTIES) expect(snapDifficultyOf(settingOf(d))).toBe(d)
    expect(npcStyleFor('medium')).toBe(NPC_STYLES.normal)
  })
  it('holds the owner\'s numbers', () => {
    expect(NPC_STYLES.normal).toMatchObject({ aimError: 0.02, risky: 0.1, friendlyFire: 0, bombOne: false, glueDrop: false, levelScale: 1 })
    expect(NPC_STYLES.easy).toMatchObject({ aimError: 0.12, friendlyFire: 0.25, bombOne: true, glueDrop: true })
    expect(NPC_STYLES.hard.aimError).toBe(0)
    expect(NPC_STYLES.hard.levelScale).toBeGreaterThan(1)
  })
})

describe('aim error', () => {
  const offsets = (style: (typeof NPC_STYLES)['easy'], handicap?: { aimError: number; fullPower: number }): number[] => {
    const rng = createRng(9)
    const out: number[] = []
    for (let i = 0; i < 300; i++) {
      const s = executePlan(plan(1, { power: 1 }), 50, rng, false, handicap, style)
      expect(Math.hypot(s.vx, s.vy)).toBeCloseTo(MAX_LAUNCH_SPEED, 5)
      out.push(Math.abs(Math.atan2(s.vy, s.vx)))
    }
    return out
  }
  it('Normal misses by 60-100 % of 2 %, Easy of 12 %, Hard not at all', () => {
    for (const o of offsets(NPC_STYLES.normal)) expect(o).toBeGreaterThanOrEqual(Math.atan(0.02) * 0.6 - 1e-9)
    for (const o of offsets(NPC_STYLES.normal)) expect(o).toBeLessThanOrEqual(Math.atan(0.02) + 1e-9)
    for (const o of offsets(NPC_STYLES.easy)) expect(o).toBeGreaterThanOrEqual(Math.atan(0.12) * 0.6 - 1e-9)
    for (const o of offsets(NPC_STYLES.hard)) expect(o).toBe(0)
  })
  it('with a losing-run handicap the larger error counts, never the sum', () => {
    for (const o of offsets(NPC_STYLES.normal, { aimError: 0.12, fullPower: 0 })) expect(o).toBeLessThanOrEqual(Math.atan(0.12) + 1e-9)
  })
})

describe('what a shot touches', () => {
  // The egg at the top shoots straight down a file: a player puck, then the
  // egg's own puck behind it.
  const stage: StageDef = {
    ...classicStage(8),
    formation: { npc: [{ x: 4, y: 1.5 }, { x: 4, y: 6.2 }, { x: 1, y: 1 }], player: [{ x: 4, y: 4 }, { x: 7, y: 7 }] }
  }
  it('counts the foes and own pieces it sets moving, and the bounce order', () => {
    const w = createWorld(stage, { rng: createRng(1) })
    const shooter = w.pucks.find((p) => p.owner === 'npc' && p.y < 2 && p.x === 4)!
    const down = evaluateCandidate(w, 'npc', { puckId: shooter.id, angle: Math.PI / 2, power: 1, key: 'down' })
    expect(down.foeHits).toBeGreaterThanOrEqual(1)
    expect(down.ownHits).toBeGreaterThanOrEqual(1)
    expect(down.ownAfterFoe).toBe(true)
    const away = evaluateCandidate(w, 'npc', { puckId: shooter.id, angle: 0, power: 0.4, key: 'away' })
    expect(away.foeHits).toBe(0)
    expect(away.ownAfterFoe).toBe(false)
  })
})

describe('the deliberate mistakes', () => {
  const kill = plan(1, { score: 20, theirLost: 2, foeHits: 2 })
  const both = plan(2, { score: 4, foeHits: 1, ownHits: 1 })
  const ff = plan(3, { score: -6, foeHits: 1, ownHits: 1, ownAfterFoe: true, ownLost: 1 })
  const ffSoft = plan(4, { score: 2, foeHits: 1, ownHits: 1, ownAfterFoe: true })
  const suicide = plan(5, { score: -1000, foeHits: 1, ownHits: 1, ownAfterFoe: true, ownLost: 1 })

  it('without a style the egg takes its best shot', () => {
    expect(choosePlan([kill, both, ff], 5, yes, { scoreNoise: false })).toBe(kill)
  })
  it('Normal: one shot in ten hits a player puck and an own piece together', () => {
    expect(choosePlan([kill, both], 5, yes, { scoreNoise: false, style: NPC_STYLES.normal })).toBe(both)
    expect(choosePlan([kill, both], 5, no, { scoreNoise: false, style: NPC_STYLES.normal })).toBe(kill)
  })
  it('Easy: friendly fire, best one that knocks an own puck off, never a match-losing one', () => {
    expect(choosePlan([kill, ffSoft, ff, suicide], 5, yes, { scoreNoise: false, style: NPC_STYLES.easy })).toBe(ff)
    expect(choosePlan([kill, ffSoft], 5, yes, { scoreNoise: false, style: NPC_STYLES.easy })).toBe(ffSoft)
    expect(choosePlan([kill, suicide], 5, yes, { scoreNoise: false, style: NPC_STYLES.easy })).toBe(kill)
  })
  it('Easy: a bomb that would catch two or more player pucks is not shot', () => {
    const bomb2 = plan(6, { score: 30, special: 'bomb', foeHits: 2, theirLost: 2 })
    const bomb1 = plan(7, { score: 12, special: 'bomb', foeHits: 1, theirLost: 1 })
    expect(choosePlan([bomb2, bomb1], 5, no, { scoreNoise: false, style: NPC_STYLES.easy })).toBe(bomb1)
    expect(choosePlan([bomb2, bomb1], 5, no, { scoreNoise: false, style: NPC_STYLES.normal })).toBe(bomb2)
  })
  it('Easy: with glue in stock it tries the roll-off glue shot', () => {
    expect(GLUE_DROP_TRY).toBeGreaterThan(0)
    const drop = plan(8, { score: -8, special: 'glue', foeHits: 1, shooterLost: true })
    expect(choosePlan([kill, drop], 5, yes, { scoreNoise: false, style: NPC_STYLES.easy })).toBe(drop)
    expect(choosePlan([kill, drop], 5, no, { scoreNoise: false, style: NPC_STYLES.easy })).toBe(kill)
  })
  it('Easy adds full-power glue tries on the lines that reach a player puck', () => {
    const w = createWorld({ ...classicStage(8), ai: { ...classicStage(8).ai, specials: { glue: 1 } } }, { rng: createRng(1) })
    const done = [plan(w.pucks.find((p) => p.owner === 'npc')!.id, { score: 3, foeHits: 1, power: 0.5 })]
    const easy = specialCandidates(w, 'npc', done, NPC_STYLES.easy)
    const normal = specialCandidates(w, 'npc', done, NPC_STYLES.normal)
    expect(easy.filter((c) => c.special === 'glue' && c.power === 1).length).toBeGreaterThan(normal.filter((c) => c.special === 'glue' && c.power === 1).length)
  })
})
