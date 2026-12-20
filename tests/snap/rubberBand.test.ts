// Rubber-banding after campaign losses (owner 2026-12-20): after one loss the
// player opens and the egg aims with ~5 % error; after two in a row it aims
// with ~12 % and mostly swings at full power (plain pucks only: a heavy
// boss's full-power shove is its best shot). A win ends the run.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HANDICAP_ONE_LOSS, HANDICAP_TWO_LOSSES, nextLossStreak, rubberBand } from '@/game/snap/stages/rubberBand'
import { choosePlan, executePlan } from '@/game/snap/sim/ai/planner'
import type { Evaluated } from '@/game/snap/sim/ai/planner'
import { createRng } from '@/game/snap/sim/rng'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

describe('rubber band rule', () => {
  it('no handicap without a loss; the saved opener stays', () => {
    expect(rubberBand(0, 'npc')).toEqual({ opener: 'npc', handicap: null })
    expect(rubberBand(0, 'player')).toEqual({ opener: 'player', handicap: null })
  })
  it('one loss: the player opens, ~5 % aim error, no full-power habit', () => {
    expect(rubberBand(1, 'npc')).toEqual({ opener: 'player', handicap: HANDICAP_ONE_LOSS })
    expect(HANDICAP_ONE_LOSS).toEqual({ aimError: 0.05, fullPower: 0 })
  })
  it('two or more: ~12 % aim error and mostly full power', () => {
    for (const n of [2, 3, 7]) expect(rubberBand(n, 'npc')).toEqual({ opener: 'player', handicap: HANDICAP_TWO_LOSSES })
    expect(HANDICAP_TWO_LOSSES.aimError).toBe(0.12)
    expect(HANDICAP_TWO_LOSSES.fullPower).toBeGreaterThanOrEqual(0.7)
  })
  it('a win ends the run, a loss extends it, a draw keeps it', () => {
    expect(nextLossStreak(2, 'win')).toBe(0)
    expect(nextLossStreak(1, 'lose')).toBe(2)
    expect(nextLossStreak(1, 'draw')).toBe(1)
  })
})

describe('the save keeps the run', () => {
  it('counts campaign losses in a row and hands the next match to the player', async () => {
    const snap = (await import('@/use/useSnapState')).default()
    const play = (r: 'win' | 'lose' | 'draw') => {
      const band = snap.nextCampaignBand.value
      snap.recordResult(r, 0, { stageId: 'w1-1', stars: r === 'win' ? 1 : 0, opener: band.opener })
      return band
    }
    expect(play('win').handicap).toBeNull() // first match ever
    expect(play('lose').opener).toBe('npc') // alternation: the egg opens match 2
    const after1 = play('lose')
    expect(after1).toEqual({ opener: 'player', handicap: HANDICAP_ONE_LOSS })
    expect(snap.nextCampaignBand.value).toEqual({ opener: 'player', handicap: HANDICAP_TWO_LOSSES })
    play('win')
    expect(snap.state.value.lossStreak).toBe(0)
    expect(snap.nextCampaignBand.value.handicap).toBeNull()
  })
  it('hydrates junk to 0', async () => {
    const { hydrateSnapProgress } = await import('@/use/useSnapState')
    expect(hydrateSnapProgress({ lossStreak: -3.5 }).lossStreak).toBe(0)
    expect(hydrateSnapProgress({ lossStreak: 'x' }).lossStreak).toBe(0)
    expect(hydrateSnapProgress({ lossStreak: 2 }).lossStreak).toBe(2)
  })
})

describe('the handicapped egg', () => {
  const plan = (id: number, power: number, score: number): Evaluated =>
    ({ puckId: id, angle: 0, power, key: `${id}:${power}`, score, theirLost: 0, ownLost: 0 })

  it('aims off by 60-100 % of the error, to either side', () => {
    const rng = createRng(4)
    const offs: number[] = []
    for (let i = 0; i < 400; i++) {
      const s = executePlan(plan(1, 1, 0), 50, rng, false, HANDICAP_TWO_LOSSES)
      offs.push(Math.atan2(s.vy, s.vx))
      expect(Math.hypot(s.vx, s.vy)).toBeCloseTo(MAX_LAUNCH_SPEED, 5)
    }
    const max = Math.atan(0.12)
    for (const o of offs) expect(Math.abs(o)).toBeGreaterThanOrEqual(max * 0.6 - 1e-9)
    for (const o of offs) expect(Math.abs(o)).toBeLessThanOrEqual(max + 1e-9)
    expect(offs.some((o) => o < 0) && offs.some((o) => o > 0)).toBe(true)
  })

  it('mostly picks a full-power plan on a losing run, never for a heavy puck', () => {
    const pool = [plan(1, 0.5, 30), plan(1, 1, 5), plan(2, 1, 20)]
    let full = 0
    let heavy = 0
    for (let i = 0; i < 300; i++) {
      const p = choosePlan(pool, 50, createRng(i + 1), { scoreNoise: false, handicap: HANDICAP_TWO_LOSSES, swingIds: new Set([1]) })!
      if (p.power === 1) full++
      if (p.puckId === 2) heavy++
    }
    expect(full / 300).toBeGreaterThan(0.7)
    // puck 2 (a heavy boss) is never forced into the swing pool
    expect(heavy).toBe(0)
    // without a handicap the best plan wins
    expect(choosePlan(pool, 50, createRng(1), { scoreNoise: false })!.power).toBe(0.5)
  })
})
