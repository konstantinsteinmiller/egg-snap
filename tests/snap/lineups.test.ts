// Places, line-ups, rails and the pigeon (owner 28 Dec 2026, roadmap #tables and #lineups): stages 1-10 each have a
// line-up of their own on both sides, an open middle, and a few rails at the edge that catch some eggs.
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'
import { AWAY_S, birdAt, lift, PERCH, targetOf, turnsToTake, type PigeonState } from '@/game/snap/mechanics/pigeon'
import { RAIL_OUT, railAt } from '@/game/snap/mechanics/walls'
import { brainFor } from '@/game/snap/sim/ai/index'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, cloneWorld, createWorld, launchPuck, stepWorld, type SimEvent, type World } from '@/game/snap/sim/world'
import { castShot } from '@/game/snap/sim/aim'
import { getStage } from '@/game/snap/stages'
import { CAMPAIGN } from '@/game/snap/stages/campaign'
import type { StageDef, UnitSpawn } from '@/game/snap/stages/types'

const TEN = CAMPAIGN.slice(0, 10), U = 8
type Bar = [number, number, number, number]
const railsOf = (s: StageDef): Bar[] => (s.mechanics ?? []).filter((m) => m.id === 'rails').flatMap((m) => m.params!.segments as Bar[])
const stage = (player: UnitSpawn[], npc: UnitSpawn[], mechanics: StageDef['mechanics'] = []): StageDef => ({ id: 'test', world: 0, index: 0, units: U, formation: { player, npc }, mechanics, ai: { level: 1 } })
/** A line-up's shape, wherever it stands and whichever way round: every gap between two of its pieces. */
const shape = (us: UnitSpawn[]): string => us.flatMap((a, i) => us.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))).sort((a, b) => a - b).map((d) => Math.round(d * 10 + 1e-6)).join()

describe('the line-ups of stages 1-10', () => {
  it('no side meets the same line-up twice; only the rink shows the same team on both sides', () => {
    for (const side of ['npc', 'player'] as const) expect(new Set(TEN.map((s) => shape(s.formation[side]))).size, side).toBe(10)
    expect(TEN.filter((s) => shape(s.formation.npc) === shape(s.formation.player)).map((s) => s.id)).toEqual(['w1-4'])
  })
  it('no barrier between the two sides: from the player\'s half a good part of the straight lanes is open (Clank\'s arm aside: it turns)', () => {
    for (const s of TEN) {
      const w = createWorld({ ...s, mechanics: s.mechanics!.filter((m) => m.id !== 'arm'), formation: { player: [{ x: 4, y: 7.5 }], npc: [{ x: 4, y: -5 }] } }, { rng: () => 0.5 }), p = w.pucks.find((q) => q.owner === 'player')!; let open = 0
      for (let i = 0; i <= 20; i++) { p.x = 1.4 + i * 0.26; p.y = 6.4; const c = castShot(w, p, 0, -1, 1); if (c.end !== 'element' || c.d > 5.4) open++ }
      expect(open, s.id).toBeGreaterThanOrEqual(9)
    }
  })
})

describe('the places of stages 1-10', () => {
  it('stage 1 is the plain chessboard, every other one a place of its own', () => {
    expect(TEN[0]!.place).toBeUndefined(); const p = TEN.slice(1).map((s) => s.place); expect(p.every(Boolean)).toBe(true); expect(new Set(p).size).toBe(9)
  })
  it('the football goal is the only thing at stage 8 that acts; the holes of the golf course look like cups', () => {
    expect(getStage('w2-3').mechanics!.map((m) => m.id)).toEqual(['goal', 'rails']); expect(getStage('w2-2').mechanics![0]!.params!.look).toBe('cup')
  })
})

describe('rails at the edge', () => {
  it('every stage but Crates has some: few, not the same left and right, and most of the edge stays open (the rink has its boards)', () => {
    for (const s of TEN) {
      const r = railsOf(s); if (s.id === 'w2-1') { expect(r).toEqual([]); continue }
      expect(r.length, s.id).toBeGreaterThanOrEqual(2); expect(r.length, s.id).toBeLessThanOrEqual(s.place === 'rink' ? 8 : 4)
      const key = (q: Bar): string => [[q[0], q[1]], [q[2], q[3]]].map((e) => e.map((v) => v.toFixed(2)).join()).sort().join('|'), turned = r.map(([a, b, c, d]) => key([U - a, b, U - c, d])).sort()
      expect(r.map(key).sort(), s.id).not.toEqual(turned)
      if (s.place !== 'rink') expect(r.reduce((m, [a, b, c, d]) => m + Math.hypot(c - a, d - b), 0), s.id).toBeLessThan(U * 4 * 0.5)
    }
  })
  it('an egg that would drop bounces back from one, and drops beside it', () => {
    const run = (x: number): boolean => {
      const w = createWorld(stage([{ x, y: 6 }], [{ x: 0.6, y: 0.6 }], [{ id: 'rails', params: { segments: [railAt('bottom', 2, 5)] } }])), p = w.pucks.find((q) => q.owner === 'player')!
      launchPuck(w, p, 0, 9, 'player'); for (let i = 0; i < 2000 && anyMoving(w); i++) stepWorld(w, FIXED_DT); return p.alive
    }
    expect(run(3.5)).toBe(true); expect(run(6.8)).toBe(false)
    expect(railAt('left', 1, 2)).toEqual([-RAIL_OUT, 1, -RAIL_OUT, 2])
  })
})

describe('the pigeon of stage 5', () => {
  const S = getStage('w1-5'), stateOf = (w: World): PigeonState => w.mechanics.find((m) => m.def.id === 'pigeon')!.state as PigeonState
  const match = (s: StageDef): SnapMatch => { const m = new SnapMatch({ stage: s, playerFirst: true, npcLevel: 1, brain: brainFor('planner'), rng: createRng(3) }); m.start(); while (m.phase !== 'player_turn') m.step(FIXED_DT); return m }
  /** A push that moves nothing else, and everything that happens until it is the player's turn again. */
  const turn = (m: SnapMatch): SimEvent[] => {
    const all: SimEvent[] = [], p = m.world.pucks.filter((q) => q.owner === 'player' && q.alive).sort((a, b) => b.y - a.y)[0]!; m.world.events.length = 0
    m.launch(p, 0, -0.6, 'player'); for (let i = 0; i < 6000 && (m.phase !== 'player_turn' || i < 2) && m.phase !== 'game_over'; i++) { m.step(FIXED_DT); all.push(...m.world.events); m.world.events.length = 0 } return all
  }
  const birds = (e: SimEvent[]): string[] => e.filter((q): q is Extract<SimEvent, { kind: 'pigeon' }> => q.kind === 'pigeon').map((q) => q.what)
  // a rival that can do nothing: its shots would knock its own about
  const calm = (npc: UnitSpawn[]): StageDef => stage([{ x: 1, y: 7 }, { x: 3, y: 7 }, { x: 5, y: 7 }, { x: 7, y: 7 }], npc, [{ id: 'pigeon', params: { every: 3 } }])

  it('sits by after one shot, chooses an egg after two and takes that very egg after three', () => {
    const w = createWorld(calm([{ x: 4, y: 2.6, unit: 'heavy' }, { x: 2, y: 1 }, { x: 6, y: 1 }])), def = w.mechanics[0]!.def, ctx = { world: w, params: w.mechanics[0]!.params, state: stateOf(w) } as never, s = stateOf(w), got: string[] = []
    const shot = (): void => { def.turnMotion!(ctx, 'player'); got.push(...birds(w.events)); w.events.length = 0; def.turnMotion!(ctx, 'npc') }
    shot(); expect(got).toEqual([]); expect(turnsToTake(s, { every: 3 })).toBe(2)
    shot(); expect(got).toEqual(['land']); const q = targetOf(w, s)!; expect(q.owner).toBe('npc'); expect(q.radius).toBeLessThan(0.5); expect(q.x).toBe(2)
    shot(); expect(got).toEqual(['land', 'take']); expect(q.falling && q.taken).toBe(true); expect(w.pucks.filter((p) => p.falling)).toEqual([q])
    for (let i = 0; i < 180; i++) stepWorld(w, FIXED_DT)
    expect(q.alive).toBe(false); expect(w.knockedOff).toEqual({ player: 0, npc: 1 })
  })
  it('never the boss, never the last egg; an egg that is gone by then lets it leave with nothing', () => {
    const run = (npc: UnitSpawn[], n: number, after?: (w: World, i: number) => void): { w: World; got: string[] } => {
      const w = createWorld(calm(npc)), m = w.mechanics[0]!, got: string[] = []
      for (let i = 0; i < n; i++) { m.def.turnMotion!({ world: w, params: m.params, state: m.state } as never, 'player'); got.push(...birds(w.events)); w.events.length = 0; for (let k = 0; k < 150; k++) stepWorld(w, FIXED_DT); after?.(w, i) }
      return { w, got }
    }
    const a = run([{ x: 4, y: 2.6, unit: 'heavy' }, { x: 2, y: 1 }], 12); expect(a.w.pucks.find((p) => p.unit === 'heavy')!.alive).toBe(true); expect(a.got.filter((g) => g === 'take')).toHaveLength(1)
    const b = run([{ x: 2, y: 1 }], 12); expect(b.got).toEqual([]); expect(b.w.knockedOff.npc).toBe(0)
    const c = run([{ x: 2, y: 1 }, { x: 4, y: 1 }, { x: 6, y: 1 }], 3, (w, i) => { if (i === 1) { const q = targetOf(w, stateOf(w))!; q.alive = false } }); expect(c.got).toEqual(['land', 'leave'])
  })
  it('the match waits for its flight, and the rival still has its turn', () => {
    const m = match(S), seen: string[] = []; for (let i = 0; i < 4 && m.phase === 'player_turn'; i++) seen.push(...birds(turn(m)))
    expect(seen[0]).toBe('land'); expect(m.world.pucks.some((p) => p.falling)).toBe(false)
  })
  it('a lookahead copy has a bird of its own', () => {
    const w = createWorld(S), c = cloneWorld(w); stateOf(c).turns = 2; expect(stateOf(w).turns).toBe(0)
  })
  it('it sits on the armrest, carries the egg up and off to the left, and comes back', () => {
    const w = createWorld(S), s = stateOf(w); expect(birdAt(w, s)).toMatchObject({ x: PERCH.x, y: PERCH.y, gone: false })
    expect(lift(0).x).toBeCloseTo(0); expect(lift(1).x).toBeLessThan(-8); expect(lift(0.5).h).toBeGreaterThan(1)
    w.time = 5; s.leftAt = 5; expect(birdAt(w, s).gone).toBe(true); w.time = 5 + AWAY_S + 0.01; expect(birdAt(w, s)).toMatchObject({ x: PERCH.x, gone: false })
  })
})

describe('the rules of the other places', () => {
  const shot = (id: string, from: UnitSpawn, dx: number, dy: number, power: number): { p: World['pucks'][number]; w: World } => {
    const s = getStage(id), w = createWorld({ ...s, formation: { player: [from], npc: [{ x: 4, y: 0.6 }] } }), p = w.pucks.find((q) => q.owner === 'player')!; launchPuck(w, p, dx * power * MAX_LAUNCH_SPEED, dy * power * MAX_LAUNCH_SPEED, 'player')
    for (let i = 0; i < 3000 && anyMoving(w); i++) stepWorld(w, FIXED_DT); return { p, w }
  }
  it('bowling: what rolls into a gutter is gone, a bumper sends it back', () => {
    expect(shot('w1-2', { x: 4, y: 2.6 }, -1, 0, 0.4).p.alive).toBe(false); expect(shot('w1-2', { x: 4, y: 6 }, -1, 0, 0.4).p.alive).toBe(true)
  })
  it('kitchen: the pan keeps what rolls into it', () => { const { p } = shot('w1-3', { x: 4.6, y: 4.9 }, 1, 0, 0.35); expect(p.alive).toBe(false); expect(p.holed).toBe(true) })
  it('rink: a shot runs further than on wood; the goal is open, the boards beside it are not', () => {
    expect(shot('w1-4', { x: 4, y: 5 }, 0, 1, 0.5).p.alive).toBe(false); expect(shot('w1-4', { x: 1, y: 5 }, 0, 1, 0.5).p.alive).toBe(true)
  })
})
