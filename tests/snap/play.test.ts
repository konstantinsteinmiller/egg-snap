import { describe, expect, it } from 'vitest'
import { FIXED_DT, SnapMatch, type MatchOptions } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, livingOnBoard, type SimEvent } from '@/game/snap/sim/world'
import { getStage } from '@/game/snap/stages'
import { nudgeShot } from '@/game/snap/sim/nudge'
import { nearMiss, evaluateCandidate } from '@/game/snap/sim/ai/planner'
import { TEETER_S, TEETER_SAVE, TEETER_SPEED, rageNeed } from '@/game/snap/sim/play'
import type { Shot } from '@/game/snap/sim/ai/types'
import type { StageDef } from '@/game/snap/stages/types'

// The playful rules of a campaign match (sim/play.ts, sim/nudge.ts).
type Spot = { x: number; y: number }
const board = (player: Spot[], npc: Spot[]): StageDef => ({ ...getStage('w1-1'), mechanics: [], formation: { player, npc } }) as StageDef
const brain = (shot: Shot | null = null) => ({ begin: () => {}, work: () => {}, decide: () => shot })
const make = (stage: StageDef, o: Partial<MatchOptions> = {}) => { const m = new SnapMatch({ stage, playerFirst: true, npcLevel: 1, brain: brain(), rng: createRng(3), play: { teeter: true, grip: true }, ...o }); m.start(); return m }
const until = (m: SnapMatch, done: () => boolean, s = 12): SimEvent[] => { const got: SimEvent[] = []; for (let i = 0; i < s / FIXED_DT && !done(); i++) { m.step(FIXED_DT); got.push(...m.world.events.splice(0)) } return got }
const toPlayer = (m: SnapMatch) => until(m, () => m.phase === 'player_turn')

describe('an egg that only just reaches the edge', () => {
  // rolls to the left edge and is this fast as its middle passes it
  const roll = (v: number, play = { teeter: true }) => { const m = make(board([{ x: 4, y: 7 }], [{ x: 0.4, y: 4 }, { x: 4, y: 1 }]), { play }); toPlayer(m); const p = m.world.pucks.find((q) => q.owner === 'npc')!; p.x = -0.31; p.vx = -v; return { m, p, seen: until(m, () => !anyMoving(m.world), 3) } }
  it('waves its arms, then drops', () => {
    const { p, seen } = roll((TEETER_SPEED + TEETER_SAVE) / 2), t = seen.findIndex((e) => e.kind === 'teeter'), f = seen.findIndex((e) => e.kind === 'fall')
    expect(t).toBeGreaterThanOrEqual(0); expect(f).toBeGreaterThan(t); expect(p.alive).toBe(false)
  })
  it('rocks back when it was as good as standing', () => { const { m, p, seen } = roll(TEETER_SAVE * 0.9); expect(seen.find((e) => e.kind === 'teeter')).toMatchObject({ falls: false }); expect(p.alive && !p.falling).toBe(true); expect(anyMoving(m.world)).toBe(false) })
  it('falls at once when it is fast, and in plain matches', () => { expect(roll(4).seen.some((e) => e.kind === 'teeter')).toBe(false); expect(roll(1, {} as never).seen.some((e) => e.kind === 'teeter')).toBe(false) })
  it('holds the turn up for its second only', () => { const { m } = roll(1.2); expect(m.world.time).toBeLessThan(0.85 + TEETER_S + 1.5) })
})

describe('the block', () => {
  const shot = (press: number | null, o: Partial<MatchOptions> = {}) => {
    const stage = board([{ x: 4, y: 6 }, { x: 1, y: 7 }], [{ x: 4, y: 1.5 }, { x: 7, y: 1 }])
    const m = make(stage, { playerFirst: false, block: true, ...o }), id = m.world.pucks.find((p) => p.owner === 'npc')!.id
    m.brain.decide = () => ({ puckId: id, vx: 0, vy: 18 })
    until(m, () => m.phase === 'npc_launched')
    const mine = m.world.pucks.find((p) => p.owner === 'player')!, foe = m.world.pucks.find((p) => p.id === id)!
    const probe = make(stage, { playerFirst: false }); probe.brain.decide = m.brain.decide; until(probe, () => probe.phase === 'npc_launched'); const t0 = probe.world.time
    until(probe, () => probe.world.pucks.some((p) => p.owner === 'player' && p.vy !== 0)); const hit = probe.world.time - t0, from = m.world.time
    let said: string | null = null, back = 0; const events: SimEvent[] = []
    while (m.phase === 'npc_launched') { if (press !== null && !said && m.world.time - from >= hit - press) said = m.brace() ?? 'no'; m.step(FIXED_DT); back = Math.min(back, foe.vy); events.push(...m.world.events.splice(0)) }
    return { m, mine, said, back, events }
  }
  it('without a press the piece goes flying', () => expect(shot(null).mine.y).toBeGreaterThan(6.5))
  it('stands like a rock when pressed in time', () => { const r = shot(0.18); expect(r.mine.y).toBeCloseTo(6, 5); expect(r.events.find((e) => e.kind === 'block')).toMatchObject({ perfect: false }); expect(r.back).toBeLessThan(0) })
  it('sends the shot back faster than it came when pressed at the moment', () => { const r = shot(0.04); expect(r.events.find((e) => e.kind === 'block')).toMatchObject({ perfect: true }); expect(r.back).toBeLessThan(shot(0.18).back * 1.1) })
  it('a moment late still counts, too early does not', () => { expect(shot(-0.05).mine.y).toBeCloseTo(6, 1); expect(shot(0.28).mine.y).toBeGreaterThan(6.5) })
  it('is not there unless the match allows it', () => expect(shot(0.1, { block: false }).mine.y).toBeGreaterThan(6.5))
})

describe('the fists on the table', () => {
  it('knocks at least one egg off, never the player\'s last piece, once per match, and the turn goes on', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const m = make(board([{ x: 4, y: 6.9 }], [{ x: 2, y: 2 }, { x: 4, y: 3 }, { x: 6, y: 2.4 }]), { rng: createRng(seed) }); toPlayer(m)
      expect(m.slam()).toBe(true); until(m, () => !m.slamming)
      expect(livingOnBoard(m.world, 'npc').length, `seed ${seed}`).toBeLessThan(3); expect(livingOnBoard(m.world, 'player').length, `seed ${seed}`).toBe(1)
      if (m.phase !== 'game_over') { expect(m.phase).toBe('player_turn'); expect(m.slam()).toBe(false) }
    }
  })
  it('needs a few losses first', () => { expect(rageNeed(5)).toBe(2); expect(rageNeed(9)).toBe(4); expect(rageNeed(3)).toBe(2) })
})

describe('the first matches help', () => {
  const s1 = getStage('w1-1')
  it('the first shot of all always takes two, wherever it was aimed forward', () => {
    let worst = 9
    for (let deg = -35; deg <= 35; deg += 7) for (const v of [8, 16, 27]) for (const from of [0, 2, 4]) {
      const m = make(s1, { fright: true }); toPlayer(m)
      const p = m.world.pucks.filter((q) => q.owner === 'player')[from]!, a = ((-90 + deg) * Math.PI) / 180
      const n = nudgeShot(m.world, 'player', p.id, Math.cos(a) * v, Math.sin(a) * v, { first: true, budgetMs: 1e9 }), before = m.left.npc
      m.launch(p, n.vx, n.vy, 'player'); until(m, () => m.phase !== 'player_launched')
      worst = Math.min(worst, before - m.left.npc)
    }
    expect(worst).toBeGreaterThanOrEqual(2)
  })
  it('later shots bend by 6 degrees at most, and never a good one', () => {
    const m = make(s1); toPlayer(m); const p = m.world.pucks.find((q) => q.owner === 'player')!
    for (let deg = -30; deg <= 30; deg += 5) { const a = ((-90 + deg) * Math.PI) / 180, vx = Math.cos(a) * 20, vy = Math.sin(a) * 20, n = nudgeShot(m.world, 'player', p.id, vx, vy, { budgetMs: 1e9 }); expect(Math.abs(n.bent)).toBeLessThanOrEqual(6); expect(Math.hypot(n.vx, n.vy)).toBeCloseTo(20, 6) }
  })
  it('stops looking when its time is up', () => { const m = make(s1); toPlayer(m); let t = 0; const p = m.world.pucks.find((q) => q.owner === 'player')!; expect(nudgeShot(m.world, 'player', p.id, 14, -1, { first: true, budgetMs: 5, now: () => (t += 10) }).bent).toBe(0) })
  it('a miss of the egg passes close by, a hit stays a hit', () => {
    const m = make(board([{ x: 4, y: 6 }], [{ x: 4, y: 1.5 }])); toPlayer(m); const p = m.world.pucks.find((q) => q.owner === 'npc')!, hit = { puckId: p.id, vx: 0, vy: 15 }
    expect(nearMiss(m.world, 'npc', hit)).toEqual(hit)
    const wide = nearMiss(m.world, 'npc', { puckId: p.id, vx: 14, vy: 6 }), a = Math.atan2(wide.vy, wide.vx), gap = Math.sin(Math.abs(Math.PI / 2 - a)) * 4.5
    expect(gap).toBeGreaterThan(0.8); expect(gap).toBeLessThan(1); expect(evaluateCandidate(m.world, 'npc', { puckId: p.id, angle: a, power: 0.55, key: '' }).foeHits).toBe(0)
  })
})

describe('the dare', () => {
  it('is over after one shot, hit or not', () => {
    for (const [vy, want] of [[-20, 'win'], [-3, 'lose']] as const) { const m = make(board([{ x: 4, y: 6 }], [{ x: 4, y: 1 }]), { oneShot: true, play: undefined }); toPlayer(m); m.launch(m.world.pucks.find((p) => p.owner === 'player')!, 0, vy, 'player'); until(m, () => m.phase === 'game_over'); expect(m.result).toBe(want) }
  })
})
