// @vitest-environment node
// World 2 "Workshop" (#worlds-1..6): crates, screw holes, light units,
// conveyor belts and Clank's arm, and the five stages. Everything runs
// through the real sim step.
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { ahead, anyMoving, cloneWorld, createWorld, launchPuck, livingOnBoard, runTurnMotion, startTurnMotion, stepWorld } from '@/game/snap/sim/world'
import type { SimEvent, World } from '@/game/snap/sim/world'
import { castShot } from '@/game/snap/sim/aim'

import { brainFor } from '@/game/snap/sim/ai/index'
import { CRATE_HIT_MIN } from '@/game/snap/mechanics/crates'
import type { CrateState } from '@/game/snap/mechanics/crates'
import { CONVEYOR_STEP } from '@/game/snap/mechanics/conveyor'
import { ARM_SPEED_DEG, ARM_START_S, type ArmState } from '@/game/snap/mechanics/arm'
import { getStage, validateStage } from '@/game/snap/stages'
import { BUILT_WORLDS, CAMPAIGN, isBossStage } from '@/game/snap/stages/campaign'
import { WORLD2_STAGES } from '@/game/snap/stages/world2'
import { unitType } from '@/game/snap/stages/units'
import type { StageDef, UnitSpawn } from '@/game/snap/stages/types'
import type { Puck } from '@/game/snap/types'
import { SNAP_ACHIEVEMENTS as ACHIEVEMENTS } from '@/game/snap/achievements'
import { lookaheadBot, playMatch } from '@/game/snap/sim/bots'

const stage = (player: UnitSpawn[], npc: UnitSpawn[], mechanics: StageDef['mechanics'] = []): StageDef => ({
  id: 'test', world: 0, index: 0, units: 8, formation: { player, npc }, mechanics, ai: { level: 1 }
})
const world = (s: StageDef): World => createWorld(s, { rng: createRng(7) })
const byPos = (w: World, x: number, y: number): Puck => w.pucks.find((p) => p.x === x && p.y === y)!
const settle = (w: World, maxS = 12): number => {
  let t = 0
  for (; t < maxS; t += FIXED_DT) {
    stepWorld(w, FIXED_DT)
    if (!anyMoving(w)) break
  }
  return t
}
const shoot = (w: World, p: Puck, angle: number, speed = MAX_LAUNCH_SPEED): void =>
  launchPuck(w, p, Math.cos(angle) * speed, Math.sin(angle) * speed, p.owner)
const events = (w: World, kind: SimEvent['kind']): SimEvent[] => w.events.filter((e) => e.kind === kind)
const stateOf = <T>(w: World, id: string): T => w.mechanics.find((m) => m.def.id === id)!.state as T
const UP = -Math.PI / 2

describe('crates (#worlds-2)', () => {
  const crate = { id: 'crates', params: { crates: [[4, 4, 2, 0.8]] } }

  it('a crate stops a shot, cracks on the first hit and breaks on the second', () => {
    // Two shooters under the crate, one per hit (a shot may bounce back off the table).
    const w = world(stage([{ x: 3.4, y: 6 }, { x: 4.6, y: 6 }, { x: 1, y: 7.5 }], [{ x: 4, y: 2 }, { x: 7, y: 0.6 }], [crate]))
    const crateEvents = (): boolean[] => events(w, 'crate').map((e) => (e as Extract<SimEvent, { kind: 'crate' }>).broken)
    const [first, second] = [byPos(w, 3.4, 6), byPos(w, 4.6, 6)]
    shoot(w, first, UP, 9)
    settle(w)
    const st = stateOf<CrateState>(w, 'crates')
    expect(st.hp[0]).toBe(1)
    // The shot bounced back off the crate: it never got past it.
    expect(first.y).toBeGreaterThan(4.4)
    expect(livingOnBoard(w, 'npc')).toHaveLength(2)
    expect(crateEvents()).toEqual([false])
    shoot(w, second, UP, 9)
    settle(w)
    expect(st.hp[0]).toBe(0)
    expect(crateEvents()).toEqual([false, true])
    // With the crate gone the lane is open: the aim guide now runs on to the foe.
    first.x = 4; first.y = 6.5; first.vx = 0; first.vy = 0
    const lane = castShot(w, first, 0, -1, 1)
    expect(lane.end).toBe('puck')
    expect(lane.owner).toBe('npc')
  })

  it('a gentle nudge does not count as a hit', () => {
    const w = world(stage([{ x: 4, y: 5 }, { x: 1, y: 7.5 }], [{ x: 7, y: 0.6 }], [crate]))
    shoot(w, byPos(w, 4, 5), UP, CRATE_HIT_MIN * 0.8)
    settle(w)
    expect(stateOf<CrateState>(w, 'crates').hp[0]).toBe(2)
  })

  it('a bomb blast breaks every crate in its radius at once', () => {
    const blast = unitType('bomb').blast!
    const w = world(stage([{ x: 4, y: 6, unit: 'bomb' }, { x: 1, y: 7.5 }], [{ x: 7, y: 0.6 }],
      [{ id: 'crates', params: { crates: [[4, 4, 2, 0.8], [4 + blast * 0.6, 3, 0.6, 0.6], [0.6, 0.6, 0.6, 0.6]] } }]))
    shoot(w, byPos(w, 4, 6), UP, 12)
    settle(w)
    const st = stateOf<CrateState>(w, 'crates')
    expect(st.hp.slice(0, 2)).toEqual([0, 0])
    expect(st.hp[2]).toBe(2)
  })

  it('the aim guide stops at a standing crate', () => {
    const w = world(stage([{ x: 4, y: 6 }], [{ x: 4, y: 1 }], [crate]))
    const shot = castShot(w, byPos(w, 4, 6), 0, -1, 1)
    expect(shot.end).not.toBe('edge')
    expect(shot.y).toBeGreaterThan(4.3)
    expect(shot.y).toBeLessThan(5)
  })
})

describe('screw holes (#worlds-3)', () => {
  const hole = { id: 'holes', params: { holes: [[4, 4, 0.5]] } }

  it('a puck rolling over a hole sinks and is out, wherever it was going', () => {
    const w = world(stage([{ x: 4, y: 6 }, { x: 1, y: 7.5 }], [{ x: 4, y: 1 }], [hole]))
    const shooter = byPos(w, 4, 6)
    shoot(w, shooter, UP)
    settle(w)
    expect(shooter.alive).toBe(false)
    expect(events(w, 'fall').length).toBeGreaterThan(0)
    // It sank into the hole: the foe behind it was never touched.
    expect(byPos(w, 4, 1).alive).toBe(true)
  })

  it('knocking a foe into a hole takes it out', () => {
    const w = world(stage([{ x: 4, y: 7 }, { x: 1, y: 7.5 }], [{ x: 4, y: 5.2 }, { x: 7, y: 0.6 }], [hole]))
    shoot(w, byPos(w, 4, 7), UP, 9)
    settle(w)
    expect(livingOnBoard(w, 'npc').map((p) => p.x)).toEqual([7])
  })

  it('the aim guide ends at the hole like at the edge', () => {
    const w = world(stage([{ x: 4, y: 6 }], [{ x: 7, y: 1 }], [hole]))
    const shot = castShot(w, byPos(w, 4, 6), 0, -1, 1)
    expect(shot.end).toBe('edge')
    expect(shot.y).toBeGreaterThan(3.4)
  })

  it('the validator refuses a unit spawned on a hole', () => {
    expect(validateStage(stage([{ x: 4, y: 4 }], [{ x: 4, y: 1 }], [hole])).length).toBeGreaterThan(0)
  })
})

describe('light units (#worlds-4)', () => {
  it('a light puck flies much further than a normal one from the same hit', () => {
    const run = (unit?: 'light'): number => {
      const w = world(stage([{ x: 4, y: 7.5 }], [{ x: 4, y: 6, unit }, { x: 0.6, y: 0.6 }]))
      shoot(w, byPos(w, 4, 7.5), UP, 6)
      settle(w)
      const hit = w.pucks[1]!
      return hit.alive ? 6 - hit.y : 99
    }
    const normal = run()
    const light = run('light')
    expect(light).toBeGreaterThan(normal * 1.4)
  })
})

describe('conveyor belts (#worlds-5)', () => {
  const belt = { id: 'conveyor', params: { belts: [[0, 4, 8, 4]] } }

  it('after a shot, resting pucks on a belt move one step along it, off the end too', () => {
    const w = world(stage([{ x: 2, y: 4 }, { x: 4, y: 7 }], [{ x: 7.6, y: 4 }, { x: 4, y: 1 }], [belt]))
    const rider = byPos(w, 2, 4)
    const edge = byPos(w, 7.6, 4)
    const off = byPos(w, 4, 7)
    expect(startTurnMotion(w, 'player')).toBe(true)
    expect(anyMoving(w)).toBe(true)
    settle(w)
    expect(rider.x).toBeCloseTo(2 + CONVEYOR_STEP, 1)
    expect(rider.y).toBeCloseTo(4, 2)
    expect(off.x).toBe(4)
    expect(edge.alive).toBe(false)
  })

  it('belts stand still while nothing rides them', () => {
    const w = world(stage([{ x: 2, y: 6 }], [{ x: 4, y: 1 }], [belt]))
    expect(startTurnMotion(w, 'player')).toBe(false)
  })

  it('the planner and the hint see the belt move: a lookahead copy ends where the real world does', () => {
    const w = world(stage([{ x: 2, y: 4 }, { x: 4, y: 7 }], [{ x: 6, y: 4 }, { x: 4, y: 1 }], [belt]))
    w.record = false
    const copy = cloneWorld(w)
    startTurnMotion(w, 'player')
    settle(w)
    runTurnMotion(copy, 'player', FIXED_DT)
    expect(copy.pucks.map((p) => [p.alive, +p.x.toFixed(2), +p.y.toFixed(2)])).toEqual(w.pucks.map((p) => [p.alive, +p.x.toFixed(2), +p.y.toFixed(2)]))
  })

  it('a match runs the belt between turns and hands over only after it stops', () => {
    const s = stage([{ x: 4, y: 7 }, { x: 1, y: 7.5 }], [{ x: 2, y: 4 }, { x: 4, y: 0.6 }], [belt])
    const m = new SnapMatch({ stage: s, playerFirst: true, npcLevel: 1, brain: brainFor('planner'), rng: createRng(3) })
    m.world.record = false
    m.start()
    while (m.phase !== 'player_turn') m.step(FIXED_DT)
    const rider = m.world.pucks.find((p) => p.owner === 'npc' && p.y === 4)!
    m.launch(m.world.pucks.find((p) => p.x === 1)!, 0, -2, 'player')
    for (let i = 0; i < 3000 && m.phase !== 'npc_turn' && m.phase !== 'deciding_turn'; i++) m.step(FIXED_DT)
    expect(rider.x).toBeCloseTo(2 + CONVEYOR_STEP, 1)
  })
})

describe('Clank\'s arm (#worlds-6)', () => {
  const arm = { id: 'arm', params: { pivot: [4, 4], reach: 2.7, angle: 0 } }
  const quick = { id: 'arm', params: { ...arm.params, start: 0 } }
  const run = (w: ReturnType<typeof world>, s: number): void => { for (let i = Math.round(s / FIXED_DT); i > 0; i--) stepWorld(w, FIXED_DT) }

  it('turns all the time, at one speed, with nobody shooting; and that keeps no turn waiting', () => {
    const w = world(stage([{ x: 4, y: 7.4 }], [{ x: 4, y: 0.6 }], [arm]))
    const st = stateOf<ArmState>(w, 'arm')
    run(w, ARM_START_S - 0.1)
    expect(st.angle).toBe(0) // the helper is still setting the table
    run(w, 1.5)
    const seen: number[] = []
    for (let i = 0; i < 6; i++) { const a = st.angle; run(w, 1); seen.push(((st.angle - a) * 180) / Math.PI) }
    for (const d of seen) expect(d).toBeCloseTo(ARM_SPEED_DEG, 0)
    expect(anyMoving(w)).toBe(false)
    expect(startTurnMotion(w, 'player')).toBe(false)
  })

  it('turns while the player aims, while the egg thinks and while a shot flies', () => {
    const m = new SnapMatch({ stage: getStage('w2-5'), playerFirst: true, npcLevel: 2, brain: brainFor('planner'), rng: createRng(5) })
    m.start()
    const turned: Record<string, number> = {}
    let last = 0
    for (let i = 0; i < 120 * 14 && m.phase !== 'game_over'; i++) {
      m.step(FIXED_DT)
      const a = stateOf<ArmState>(m.world, 'arm').angle
      turned[m.phase] = (turned[m.phase] ?? 0) + a - last
      last = a
      if (m.phase === 'player_turn' && m.world.time > 5 && m.shots.player === 0) m.launch(m.world.pucks.find((p) => p.owner === 'player')!, 0, -9, 'player')
    }
    for (const phase of ['player_turn', 'player_launched', 'npc_turn', 'npc_launched']) expect(turned[phase], phase).toBeGreaterThan(0.05)
  })

  it('the arm blocks a shot like a wall', () => {
    const w = world(stage([{ x: 4.8, y: 6.5 }, { x: 1, y: 7.5 }], [{ x: 4.8, y: 1.5 }, { x: 7, y: 0.6 }], [arm]))
    const shooter = byPos(w, 4.8, 6.5)
    shoot(w, shooter, UP)
    settle(w)
    expect(byPos(w, 4.8, 1.5).alive).toBe(true)
    expect(shooter.y).toBeGreaterThan(4)
  })

  it('takes a resting piece along without throwing it, and leaves it beside its tip, on the board', () => {
    for (const [x, y] of [[5.6, 4.9], [4.9, 4.7], [6.4, 4.8], [4, 4.7]] as const) {
      const w = world(stage([{ x: 1, y: 7.6 }], [{ x, y }, { x: 7.6, y: 0.4 }], [quick]))
      const swept = byPos(w, x, y)
      let fastest = 0
      for (let t = 0; t < 45; t += FIXED_DT) { stepWorld(w, FIXED_DT); fastest = Math.max(fastest, Math.hypot(swept.vx, swept.vy)) }
      expect(fastest, `${x}`).toBe(0)
      expect(swept.alive && !swept.falling, `${x}`).toBe(true)
      const d = Math.hypot(swept.x - 4, swept.y - 4)
      expect(d, `${x}`).toBeGreaterThan(2.7 + 0.35)
      expect(d, `${x}`).toBeLessThan(3.4)
      const at = [swept.x, swept.y]
      run(w, 10)
      expect([swept.x, swept.y]).toEqual(at) // and there it stays
    }
  })

  it('looks ahead to where the arm will be when the shot leaves, and leaves other boards alone', () => {
    const w = world(stage([{ x: 1, y: 7.5 }], [{ x: 5.6, y: 4.9 }, { x: 4, y: 0.6 }], [quick])), then = ahead(w, 1.5)
    expect(stateOf<ArmState>(w, 'arm').angle).toBe(0)
    run(w, 1.5)
    expect(stateOf<ArmState>(then, 'arm').angle).toBeCloseTo(stateOf<ArmState>(w, 'arm').angle, 6)
    expect(then.pucks.map((p) => [p.x, p.y])).toEqual(w.pucks.map((p) => [p.x, p.y]))
    const plain = world(stage([{ x: 1, y: 7.5 }], [{ x: 4, y: 0.6 }], []))
    expect(ahead(plain, 1.5)).toBe(plain)
  })

  it('the egg plans for the very moment its shot leaves', () => {
    const asked: number[] = [], brain = brainFor('planner')
    let left = 0
    const m = new SnapMatch({ stage: getStage('w2-5'), playerFirst: false, npcLevel: 2, rng: createRng(3), brain: { ...brain, begin(w, s, l, at) { asked.push(w.time + at!.plain, w.time + at!.special); brain.begin(w, s, l, at) } } })
    m.start()
    while (m.shots.npc === 0) { m.step(FIXED_DT); left = m.world.time }
    expect(Math.min(...asked.map((t) => Math.abs(t - left)))).toBeLessThan(2.1 * FIXED_DT)
  })

  it('counts a piece it pushes off between two shots, and ends the match with the last one', () => {
    const m = new SnapMatch({ stage: stage([{ x: 4, y: 7.6 }], [{ x: 7.6, y: 0.5 }], [quick]), playerFirst: true, npcLevel: 1, brain: brainFor('planner'), rng: createRng(3) })
    m.start()
    while (m.phase !== 'player_turn') m.step(FIXED_DT)
    m.world.pucks.find((p) => p.owner === 'npc')!.x = 8.5 // over the edge, as a push would leave it
    for (let i = 0; i < 240 && m.result === null; i++) m.step(FIXED_DT)
    expect(m.result).toBe('win')
  })
})

describe('world 2 stages (#worlds-1)', () => {
  it('stages 6-10 are registered, valid, in order, each with its own idea, Clank last as the boss', () => {
    expect(WORLD2_STAGES.map((s) => s.id)).toEqual(['w2-1', 'w2-2', 'w2-3', 'w2-4', 'w2-5'])
    expect(WORLD2_STAGES.map((s) => s.mechanics?.[0]?.id)).toEqual(['crates', 'holes', 'goal', 'conveyor', 'arm'])
    for (const [i, s] of WORLD2_STAGES.entries()) {
      expect(getStage(s.id)).toBe(s)
      expect(validateStage(s), s.id).toEqual([])
      expect(s.world).toBe(2)
      expect(s.index).toBe(6 + i)
      expect(s.newIdea).toBe(`w2_${i + 1}`)
    }
    expect(isBossStage(getStage('w2-5'))).toBe(true)
    expect(BUILT_WORLDS).toBeGreaterThanOrEqual(2)
    expect(CAMPAIGN.slice(5, 10)).toEqual(WORLD2_STAGES)
  })

  it('the football pitch fields light units on both sides', () => {
    const s = getStage('w2-3')
    for (const side of ['player', 'npc'] as const) expect(s.formation[side].filter((u) => u.unit === 'light').length).toBeGreaterThan(0)
  })

  it('each stage plays to an end against the lookahead bot, from either opener', () => {
    for (const s of WORLD2_STAGES) {
      for (const playerFirst of [true, false]) {
        const r = playMatch({ stage: s, bot: lookaheadBot, seed: 11, playerFirst })
        expect(['win', 'lose', 'draw'], s.id).toContain(r.result)
      }
    }
  }, 90_000)

  it('world 2 has its achievements: a second boss win and the cleared Workshop', () => {
    expect(ACHIEVEMENTS.find((a) => a.id === 'boss2')).toMatchObject({ metric: 'bossWins', target: 2 })
    expect(ACHIEVEMENTS.find((a) => a.id === 'world2')).toMatchObject({ metric: 'cleared', target: 10 })
  })
})
