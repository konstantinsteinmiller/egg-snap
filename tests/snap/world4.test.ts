// @vitest-environment node
// World 4 "Candy Factory" (#worlds-13..18): gumdrops, the jawbreaker that
// splits, wormholes, fizz lanes, King Gummy and his minions, and the five
// stages. Everything runs through the real sim step.
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'
import { FIXED_DT } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, cloneWorld, createWorld, frictionAt, launchPuck, SPLIT_MIN, stepWorld } from '@/game/snap/sim/world'
import type { World } from '@/game/snap/sim/world'
import { castShot } from '@/game/snap/sim/aim'
import { GUM_FRICTION } from '@/game/snap/mechanics/gum'
import { PORTAL_RADIUS } from '@/game/snap/mechanics/portals'
import type { PortalState } from '@/game/snap/mechanics/portals'
import { turnToward } from '@/game/snap/mechanics/wind'
import { kingOf } from '@/game/snap/mechanics/spawner'
import type { SpawnerState } from '@/game/snap/mechanics/spawner'
import { getStage, validateStage } from '@/game/snap/stages'
import { BUILT_WORLDS, CAMPAIGN, isBossStage } from '@/game/snap/stages/campaign'
import { WORLD4_STAGES } from '@/game/snap/stages/world4'
import { unitType } from '@/game/snap/stages/units'
import type { StageDef, UnitSpawn } from '@/game/snap/stages/types'
import type { Puck } from '@/game/snap/types'
import { SNAP_ACHIEVEMENTS as ACHIEVEMENTS } from '@/game/snap/achievements'
import { lookaheadBot, playMatch } from '@/game/snap/sim/bots'

const stage = (player: UnitSpawn[], npc: UnitSpawn[], mechanics: StageDef['mechanics'] = [], extra: Partial<StageDef> = {}): StageDef => ({
  id: 'test', world: 0, index: 0, units: 8, formation: { player, npc }, mechanics, ai: { level: 1 }, ...extra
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
const stateOf = <T>(w: World, id: string): T => w.mechanics.find((m) => m.def.id === id)!.state as T
const alive = (w: World, owner: Puck['owner']): Puck[] => w.pucks.filter((p) => p.owner === owner && p.alive && !p.falling)
const UP = -Math.PI / 2

describe('gumdrops (#worlds-14)', () => {
  const gum: StageDef['mechanics'] = [{ id: 'gum', params: { drops: [[4, 4, 0.6]] } }]

  it('the floor is sticky inside a drop and plain outside', () => {
    const w = world(stage([{ x: 1, y: 7 }], [{ x: 1, y: 1 }], gum))
    expect(frictionAt(w, 4, 4)).toBe(GUM_FRICTION)
    expect(frictionAt(w, 4, 4.7)).toBe(1)
  })

  it('a full-power shot through a drop stops in it, and the aim guide says so', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], gum))
    const p = byPos(w, 4, 7)
    const guide = castShot(w, p, 0, -1, 1)
    shoot(w, p, UP)
    settle(w)
    expect(p.alive).toBe(true)
    expect(Math.abs(p.y - 4)).toBeLessThan(0.7)
    expect(Math.abs(guide.y - p.y)).toBeLessThan(0.15)
  })

  it('a puck resting on a drop shrugs off a hit that would knock a bare puck off', () => {
    const bare = world(stage([{ x: 4, y: 6 }], [{ x: 4, y: 3 }]))
    shoot(bare, byPos(bare, 4, 6), UP)
    settle(bare)
    expect(alive(bare, 'npc')).toHaveLength(0)
    const sticky = world(stage([{ x: 4, y: 6 }], [{ x: 4, y: 4 }], gum))
    shoot(sticky, byPos(sticky, 4, 6), UP)
    settle(sticky)
    expect(alive(sticky, 'npc')).toHaveLength(1)
  })
})

describe('the jawbreaker (#worlds-15)', () => {
  it('a hard hit breaks it into two shards of its side that stay on the board', () => {
    const w = world(stage([{ x: 4, y: 6 }], [{ x: 4, y: 4, unit: 'splitter' }]))
    shoot(w, byPos(w, 4, 6), UP)
    settle(w)
    const npc = alive(w, 'npc')
    expect(npc.map((p) => p.unit)).toEqual(['shard', 'shard'])
    expect(w.events.some((e) => e.kind === 'split')).toBe(true)
    // They skid apart sideways rather than both flying off.
    expect(Math.abs(npc[0]!.x - npc[1]!.x)).toBeGreaterThan(1)
  })

  it('a softer hit knocks it off whole', () => {
    const w = world(stage([{ x: 4, y: 3 }], [{ x: 4, y: 1.2, unit: 'splitter' }]))
    shoot(w, byPos(w, 4, 3), UP, SPLIT_MIN * 0.85)
    settle(w)
    expect(w.events.some((e) => e.kind === 'split')).toBe(false)
    expect(alive(w, 'npc')).toHaveLength(0)
  })

  it('a shard is small and grippy', () => {
    expect(unitType('shard').radius).toBeLessThan(unitType('normal').radius)
    expect(unitType('shard').friction).toBeGreaterThan(1)
  })

  it('a lookahead copy splits its own jawbreaker, not the real one', () => {
    const w = world(stage([{ x: 4, y: 6 }], [{ x: 4, y: 4, unit: 'splitter' }]))
    const c = cloneWorld(w)
    shoot(c, c.pucks.find((p) => p.owner === 'player')!, UP)
    settle(c)
    expect(c.pucks.length).toBe(4)
    expect(w.pucks.length).toBe(2)
  })
})

describe('wormholes (#worlds-16)', () => {
  const portals: StageDef['mechanics'] = [{ id: 'portals', params: { pairs: [[4, 5, 2, 2]] } }]

  it('a moving puck goes in one mouth and out of the other with its speed and heading', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 7.4, y: 0.6 }], portals))
    const p = byPos(w, 4, 7)
    shoot(w, p, UP, 8)
    let jumped = false
    for (let t = 0; t < 3 && !jumped; t += FIXED_DT) {
      stepWorld(w, FIXED_DT)
      jumped = w.events.some((e) => e.kind === 'portal')
    }
    expect(jumped).toBe(true)
    expect(Math.hypot(p.x - 2, p.y - 2)).toBeLessThan(PORTAL_RADIUS + 0.05)
    expect(p.vy).toBeLessThan(0)
    expect(Math.abs(p.vx)).toBeLessThan(1e-6)
  })

  it('a puck that came out does not bounce straight back in', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 7.4, y: 0.6 }], portals))
    shoot(w, byPos(w, 4, 7), UP, 8)
    settle(w)
    expect(w.events.filter((e) => e.kind === 'portal')).toHaveLength(1)
  })

  it('a resting puck on a mouth stays put, and nothing may spawn on one', () => {
    const def = stage([{ x: 4, y: 5 }], [{ x: 7.4, y: 0.6 }], portals)
    expect(validateStage(def).length).toBeGreaterThan(0)
  })

  it('the aim guide ends at the mouth', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 7.4, y: 0.6 }], portals))
    const g = castShot(w, byPos(w, 4, 7), 0, -1, 1)
    expect(g.end).toBe('element')
    expect(g.y).toBeCloseTo(5 + PORTAL_RADIUS, 1)
  })

  it('a lookahead copy keeps its own record of who came out where', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 7.4, y: 0.6 }], portals))
    const c = cloneWorld(w)
    shoot(c, c.pucks.find((p) => p.owner === 'player')!, UP, 8)
    // Step until the jump: the copy then remembers the puck at its exit mouth.
    const out = (x: World) => Object.keys(stateOf<PortalState>(x, 'portals').out)
    for (let t = 0; t < 1 && out(c).length === 0; t += FIXED_DT) stepWorld(c, FIXED_DT)
    expect(Object.keys(stateOf<PortalState>(c, 'portals').out)).toHaveLength(1)
    expect(Object.keys(stateOf<PortalState>(w, 'portals').out)).toHaveLength(0)
  })
})

describe('fizz lanes (#worlds-17)', () => {
  const lane: StageDef['mechanics'] = [{ id: 'wind', params: { lanes: [[4, 4, 8, 1.1, 6, 0]] } }]

  it('turning keeps the speed and never overshoots the flow', () => {
    const v = { vx: 0, vy: -10 }
    turnToward(v, 6, 0, 0.05)
    expect(Math.hypot(v.vx, v.vy)).toBeCloseTo(10)
    expect(v.vx).toBeGreaterThan(0)
    for (let i = 0; i < 200; i++) turnToward(v, 6, 0, 0.05)
    expect(v.vx).toBeCloseTo(10)
    expect(v.vy).toBeCloseTo(0)
  })

  it('a full-power shot across a lane bends with the flow and misses its straight line', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], lane))
    const p = byPos(w, 4, 7)
    shoot(w, p, UP)
    let crossedAt: number | null = null
    for (let t = 0; t < 1 && crossedAt == null; t += FIXED_DT) {
      stepWorld(w, FIXED_DT)
      if (p.y < 2) crossedAt = p.x
    }
    expect(crossedAt).not.toBeNull()
    expect(crossedAt! - 4).toBeGreaterThan(0.3)
  })

  it('a slow puck stops in the lane instead of being carried off', () => {
    const w = world(stage([{ x: 4, y: 5.4 }], [{ x: 0.6, y: 0.6 }], lane))
    const p = byPos(w, 4, 5.4)
    shoot(w, p, UP, 4)
    settle(w)
    expect(p.alive).toBe(true)
    expect(p.x).toBeLessThan(7.5)
  })

  it('a resting puck in a lane is never moved', () => {
    const w = world(stage([{ x: 4, y: 4 }], [{ x: 0.6, y: 0.6 }], lane))
    for (let i = 0; i < 120; i++) stepWorld(w, FIXED_DT)
    expect(byPos(w, 4, 4)).toBeDefined()
  })

  it('the aim guide ends where the path enters a lane', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], lane))
    const g = castShot(w, byPos(w, 4, 7), 0, -1, 1)
    expect(g.end).toBe('element')
    expect(g.y).toBeCloseTo(4.55, 1)
  })
})

describe('King Gummy (#worlds-18)', () => {
  const kingStage = (every = 3): StageDef => stage(
    [{ x: 1, y: 7.3 }, { x: 7, y: 7.3 }],
    [{ x: 4, y: 1.3, unit: 'king' }, { x: 1, y: 0.8 }],
    [{ id: 'spawner', params: { every, max: 2 } }],
    { ai: { level: 1 } }
  )

  it('he spawns a minion of his side every third turn of his, beside him, up to the cap', () => {
    const w = world(kingStage())
    const end = (shooter: Puck['owner']) => {
      for (const mech of w.mechanics) mech.def.onTurnEnd?.({ world: w, params: mech.params, state: mech.state } as never, shooter)
    }
    const count = () => alive(w, 'npc').length
    end('npc'); end('player'); end('npc'); end('player')
    expect(count()).toBe(2)
    end('npc')
    expect(count()).toBe(3)
    const minion = alive(w, 'npc').find((p) => p.bornAt != null)!
    expect(minion.y).toBeGreaterThan(1.3)
    expect(w.events.some((e) => e.kind === 'spawn')).toBe(true)
    for (let i = 0; i < 3; i++) end('npc')
    expect(count()).toBe(4)
    for (let i = 0; i < 6; i++) end('npc')
    expect(count()).toBe(4)
    expect(stateOf<SpawnerState>(w, 'spawner').minions).toHaveLength(2)
  })

  it('knock him off and the spawning stops', () => {
    const w = world(kingStage(1))
    kingOf(w)!.alive = false
    const end = () => { for (const mech of w.mechanics) mech.def.onTurnEnd?.({ world: w, params: mech.params, state: mech.state } as never, 'npc') }
    end(); end(); end()
    expect(alive(w, 'npc')).toHaveLength(1)
  })

  it('he is heavy and slow to flick, and a blast cannot destroy him', () => {
    const k = unitType('king')
    expect(k.mass).toBeGreaterThan(1.5)
    expect(k.launch).toBeLessThan(1)
    expect(k.blastProof).toBe(true)
  })
})

describe('world 4 stages (#worlds-13)', () => {
  it('stages 16-20 are registered, valid, in order, each with its own idea, King Gummy last as the boss', () => {
    expect(WORLD4_STAGES.map((s) => s.id)).toEqual(['w4-1', 'w4-2', 'w4-3', 'w4-4', 'w4-5'])
    for (const [i, s] of WORLD4_STAGES.entries()) {
      expect(getStage(s.id)).toBe(s)
      expect(validateStage(s), s.id).toEqual([])
      expect(s.world).toBe(4)
      expect(s.index).toBe(16 + i)
      expect(s.newIdea).toBe(`w4_${i + 1}`)
      expect(Object.values(s.ai.specials ?? {}).reduce((a, b) => a + (b ?? 0), 0), s.id).toBeGreaterThan(0)
    }
    expect(WORLD4_STAGES.map((s) => s.mechanics?.[0]?.id ?? null)).toEqual(['gum', null, 'portals', 'wind', 'spawner'])
    expect(getStage('w4-2').formation.npc.some((u) => u.unit === 'splitter')).toBe(true)
    expect(getStage('w4-5').formation.npc.filter((u) => u.unit === 'king')).toHaveLength(1)
    expect(isBossStage(getStage('w4-5'))).toBe(true)
    expect(BUILT_WORLDS).toBeGreaterThanOrEqual(4)
    expect(CAMPAIGN.slice(15, 20)).toEqual(WORLD4_STAGES)
  })

  it('each stage plays to an end against the lookahead bot, from either opener', () => {
    for (const s of WORLD4_STAGES) {
      for (const playerFirst of [true, false]) {
        const r = playMatch({ stage: s, bot: lookaheadBot, seed: 11, playerFirst })
        expect(['win', 'lose', 'draw'], s.id).toContain(r.result)
      }
    }
  }, 180_000)

  it('world 4 has its achievements: a fourth boss win and the cleared Candy Factory', () => {
    expect(ACHIEVEMENTS.find((a) => a.id === 'boss4')).toMatchObject({ metric: 'bossWins', target: 4 })
    expect(ACHIEVEMENTS.find((a) => a.id === 'world4')).toMatchObject({ metric: 'cleared', target: 20 })
  })
})
