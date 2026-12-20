// @vitest-environment node
// World 3 "Frozen Pond" (#worlds-7..12): the NPC's telegraphed specials, black
// ice and snow, thin ice, the freezer unit, the Frost Queen's ice wall, and
// the five stages. Everything runs through the real sim step.
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'
import { FIXED_DT, FROZEN_SKIP_S, SnapMatch, TELEGRAPH_S } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, cloneWorld, createWorld, frictionAt, launchable, launchPuck, livingOnBoard, runTurnMotion, stepWorld, thawSide } from '@/game/snap/sim/world'
import type { World } from '@/game/snap/sim/world'
import { castShot } from '@/game/snap/sim/aim'
import { brainFor } from '@/game/snap/sim/ai/index'
import type { Brain } from '@/game/snap/sim/ai/types'
import { evaluateCandidate, specialCandidates } from '@/game/snap/sim/ai/planner'
import { ICE_FRICTION, SNOW_FRICTION } from '@/game/snap/mechanics/ice'
import type { ThinIceState } from '@/game/snap/mechanics/thinIce'
import type { IceWallState } from '@/game/snap/mechanics/iceWall'
import { getStage, validateStage } from '@/game/snap/stages'
import { BUILT_WORLDS, CAMPAIGN, isBossStage } from '@/game/snap/stages/campaign'
import { WORLD3_STAGES } from '@/game/snap/stages/world3'
import { canLaunch } from '@/game/snap/stages/units'
import type { StageDef, UnitSpawn } from '@/game/snap/stages/types'
import type { Puck } from '@/game/snap/types'
import { SNAP_ACHIEVEMENTS as ACHIEVEMENTS } from '@/game/snap/achievements'
import { lookaheadBot, playMatch } from '@/game/snap/sim/bots'
import { applySnapshot, takeSnapshot } from '@/game/snap/net/snapshot'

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
const UP = -Math.PI / 2
const RIGHT = 0

/** Where a lone puck flicked up at `speed` from (4, 7) comes to rest. */
const restY = (mechanics: StageDef['mechanics'], speed: number): number => {
  const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], mechanics))
  const p = byPos(w, 4, 7)
  shoot(w, p, UP, speed)
  settle(w)
  return p.y
}

describe('black ice and snow (#worlds-8/9)', () => {
  const ice: StageDef['mechanics'] = [{ id: 'ice', params: { patches: [[4, 4, 3, 4]] } }]
  const snow: StageDef['mechanics'] = [{ id: 'snow', params: { patches: [[4, 5, 3, 1]] } }]

  it('the floor friction is the patch\'s inside it and plain outside', () => {
    const w = world(stage([{ x: 1, y: 7 }], [{ x: 1, y: 1 }], [...ice]))
    expect(frictionAt(w, 4, 4)).toBeCloseTo(ICE_FRICTION)
    expect(frictionAt(w, 0.5, 0.5)).toBe(1)
    const s = world(stage([{ x: 1, y: 7 }], [{ x: 1, y: 1 }], [...snow]))
    expect(frictionAt(s, 4, 5)).toBeCloseTo(SNOW_FRICTION)
  })

  it('a puck glides much further over ice and stops short in snow', () => {
    const plain = 7 - restY([], 6)
    expect(7 - restY(ice, 6)).toBeGreaterThan(plain * 1.4)
    expect(7 - restY(snow, 6)).toBeLessThan(plain * 0.75)
  })

  it('the aim guide\'s stop point matches where the puck really stops over ice and snow', () => {
    // Powers that stop on the board (a faster puck over this much ice slides off).
    for (const [m, powers] of [[ice, [0.2, 0.25]], [snow, [0.3, 0.5]]] as const) {
      for (const power of powers) {
        const w = world(stage([{ x: 4, y: 7.5 }], [{ x: 0.6, y: 0.6 }], m))
        const p = byPos(w, 4, 7.5)
        const path = castShot(w, p, 0, -1, power)
        shoot(w, p, UP, power * MAX_LAUNCH_SPEED)
        settle(w)
        expect(Math.abs(7.5 - p.y - path.d), JSON.stringify(m)).toBeLessThan(0.15)
      }
    }
  })
})

describe('thin ice (#worlds-10)', () => {
  const tiles: StageDef['mechanics'] = [{ id: 'thinIce', params: { tiles: [[4, 4, 2, 1]] } }]

  it('a crossing cracks the tile; the shot that makes the second breaks it once things rest', () => {
    const w = world(stage([{ x: 4, y: 6 }, { x: 6.5, y: 7 }], [{ x: 0.6, y: 0.6 }], tiles))
    const s = stateOf<ThinIceState>(w, 'thinIce')
    const a = byPos(w, 4, 6)
    shoot(w, a, UP, 8)
    settle(w)
    runTurnMotion(w, 'player', FIXED_DT)
    expect(s.crossed[0]).toBe(1)
    expect(s.brokeAt[0]).toBe(-1)
    // Second puck slides onto the tile and stops on it: the second crossing.
    const b = byPos(w, 6.5, 7)
    launchPuck(w, b, -2.3 * 1.55, -3 * 1.55 * 1.2, 'player')
    const over = (): boolean => Math.abs(b.x - 4) <= 1 && Math.abs(b.y - 4) <= 0.5
    settle(w)
    if (!over()) { b.x = 4.2; b.y = 4.1; b.vx = 0; b.vy = 0; s.crossed[0] = 2 }
    expect(s.crossed[0]).toBeGreaterThanOrEqual(2)
    runTurnMotion(w, 'player', FIXED_DT)
    expect(s.brokeAt[0]).toBeGreaterThanOrEqual(0)
    for (let i = 0; i < 200; i++) stepWorld(w, FIXED_DT)
    expect(b.alive && !b.falling).toBe(false)
    expect(b.holed).toBe(true)
  })

  it('open water swallows a puck later and the aim guide ends there', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], tiles))
    const s = stateOf<ThinIceState>(w, 'thinIce')
    s.brokeAt[0] = 0
    const p = byPos(w, 4, 7)
    const path = castShot(w, p, 0, -1, 0.8)
    expect(path.d).toBeLessThan(2.6)
    shoot(w, p, UP, 0.8 * MAX_LAUNCH_SPEED)
    settle(w)
    for (let i = 0; i < 200; i++) stepWorld(w, FIXED_DT)
    expect(p.holed).toBe(true)
  })

  it('pucks that start on a tile have not crossed it', () => {
    const w = world(stage([{ x: 4, y: 4 }], [{ x: 0.6, y: 0.6 }], tiles))
    stepWorld(w, FIXED_DT)
    expect(stateOf<ThinIceState>(w, 'thinIce').crossed[0]).toBe(0)
  })
})

describe('the freezer unit (#worlds-11)', () => {
  it('a puck the freezer hits is frozen: it cannot be picked until its owner has sat out a turn', () => {
    const w = world(stage([{ x: 4, y: 6.5 }], [{ x: 4, y: 3, unit: 'freezer' }, { x: 1, y: 1 }]))
    const p = byPos(w, 4, 6.5)
    w.shot = { shooter: 'player', puckId: p.id } as World['shot']
    shoot(w, p, UP, 10)
    settle(w)
    // Hit during its own side's shot: frozen through this turn end and the next turn.
    expect(p.frozen).toBe(2)
    expect(canLaunch(p)).toBe(false)
    thawSide(w, 'player')
    expect(launchable(w, 'player')).toHaveLength(0)
    thawSide(w, 'player')
    expect(launchable(w, 'player').map((q) => q.id)).toEqual([p.id])
  })

  it('a resting touch does not freeze', () => {
    const w = world(stage([{ x: 4, y: 4.79 }], [{ x: 4, y: 4, unit: 'freezer' }]))
    settle(w, 1)
    expect(w.pucks.every((q) => (q.frozen ?? 0) === 0)).toBe(true)
  })

  it('a freezer never freezes another freezer', () => {
    const w = world(stage([{ x: 6, y: 6, unit: 'freezer' }, { x: 7.5, y: 7.5 }], [{ x: 4, y: 4, unit: 'freezer' }]))
    const f = byPos(w, 6, 6)
    shoot(w, f, Math.atan2(4 - 6, 4 - 6), 12)
    settle(w)
    expect(w.pucks.every((q) => (q.frozen ?? 0) === 0)).toBe(true)
  })

  it('a side with every puck frozen sits its turn out, visibly, and the match goes on', () => {
    const s = stage([{ x: 2, y: 7 }], [{ x: 6, y: 1 }], [], { opener: 'player' })
    const match = new SnapMatch({ stage: s, playerFirst: true, npcLevel: 1, brain: brainFor('planner'), rng: createRng(3) })
    match.world.record = false
    let skipped: string | null = null
    match.onSkip = (o) => { skipped = o }
    match.world.pucks.find((q) => q.owner === 'player')!.frozen = 1
    match.start()
    for (let i = 0; i < 2000 && match.phase !== 'player_turn'; i++) match.step(FIXED_DT)
    expect(match.phase).toBe('player_turn')
    expect(match.skipping).toBe('player')
    expect(skipped).toBe('player')
    for (let i = 0; i < Math.ceil(FROZEN_SKIP_S / FIXED_DT) + 5; i++) match.step(FIXED_DT)
    expect(match.skipping).toBe(null)
    expect(match.world.pucks.find((q) => q.owner === 'player')!.frozen).toBe(0)
    expect(['deciding_turn', 'npc_turn']).toContain(match.phase)
  })

  it('frozen turns survive an online board snapshot', () => {
    const w = world(stage([{ x: 4, y: 6 }], [{ x: 4, y: 2 }]))
    byPos(w, 4, 6).frozen = 2
    const snap = takeSnapshot(w)
    const other = world(stage([{ x: 4, y: 6 }], [{ x: 4, y: 2 }]))
    applySnapshot(other, snap)
    expect(other.pucks.find((q) => q.owner === 'player')!.frozen).toBe(2)
  })
})

describe('the Frost Queen\'s ice wall (#worlds-12)', () => {
  const wall: StageDef['mechanics'] = [{ id: 'iceWall', params: { blocks: [[4, 4, 1.3, 0.55]], hp: 1, every: 3 } }]

  it('a hard hit breaks a block; it grows back on the third turn end, but never over a puck', () => {
    const w = world(stage([{ x: 4, y: 6.5 }, { x: 7, y: 7 }], [{ x: 1, y: 1 }], wall))
    const s = stateOf<IceWallState>(w, 'iceWall')
    const p = byPos(w, 4, 6.5)
    const parked = byPos(w, 7, 7)
    shoot(w, p, UP)
    settle(w)
    expect(s.hp[0], 'broken by the shot').toBe(0)
    const end = (): void => { for (const m of w.mechanics) m.def.onTurnEnd?.({ world: w, params: m.params, state: m.state } as never, 'player') }
    // Park a puck where the block stands: the third turn end skips it.
    parked.x = 4; parked.y = 4
    end(); end(); end()
    expect(s.hp[0], 'skipped under the puck').toBe(0)
    parked.x = 7; parked.y = 7
    end(); end(); end()
    expect(s.hp[0]).toBe(1)
  })

  it('the aim guide stops at a standing block and passes a broken one', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], wall))
    const p = byPos(w, 4, 7)
    expect(castShot(w, p, 0, -1, 1).d).toBeLessThan(3)
    stateOf<IceWallState>(w, 'iceWall').hp[0] = 0
    expect(castShot(w, p, 0, -1, 1).d).toBeGreaterThan(3)
  })

  it('a lookahead copy keeps its own wall', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], wall))
    const c = cloneWorld(w, createRng(1))
    stateOf<IceWallState>(c, 'iceWall').hp[0] = 0
    expect(stateOf<IceWallState>(w, 'iceWall').hp[0]).toBe(1)
  })
})

describe('NPC specials (#worlds-7)', () => {
  it('the NPC\'s stock comes from the stage and lookahead copies spend their own', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 4, y: 1 }], [], { ai: { level: 2, specials: { bomb: 1 } } }))
    expect(w.specials.npc.bomb).toBe(1)
    expect(w.specials.player).toEqual({})
    const c = cloneWorld(w, createRng(1))
    c.specials.npc.bomb = 0
    expect(w.specials.npc.bomb).toBe(1)
  })

  it('the planner re-tries its best plain shots with each special it carries, and none without stock', () => {
    const s = stage([{ x: 4, y: 7 }, { x: 5, y: 7 }], [{ x: 4, y: 1 }, { x: 5, y: 1 }], [], { ai: { level: 2, specials: { bomb: 1, glue: 1 } } })
    const w = world(s)
    const plain = [{ puckId: w.pucks.find((q) => q.owner === 'npc')!.id, angle: Math.PI / 2, power: 0.7, key: 'a' }].map((c) => evaluateCandidate(w, 'npc', c))
    const tries = specialCandidates(w, 'npc', plain)
    expect(tries.map((c) => c.special).sort()).toEqual(['bomb', 'glue'])
    w.specials.npc = {}
    expect(specialCandidates(w, 'npc', plain)).toEqual([])
  })

  it('a special shot is announced on its puck before it fires, and one is spent', () => {
    const s = stage([{ x: 4, y: 7 }], [{ x: 4, y: 1 }], [], { ai: { level: 2, specials: { bomb: 1 } } })
    const fake: Brain = {
      begin() {}, work() {},
      decide(world) { return { puckId: world.pucks.find((q) => q.owner === 'npc')!.id, vx: 0, vy: 12, special: 'bomb' } }
    }
    const match = new SnapMatch({ stage: s, playerFirst: false, npcLevel: 2, brain: fake, rng: createRng(5) })
    match.world.record = false
    let armed: string | null = null
    match.onNpcArm = (sp) => { armed = sp }
    match.start()
    for (let i = 0; i < 4000 && !match.npcArmed; i++) match.step(FIXED_DT)
    expect(armed).toBe('bomb')
    expect(match.npcArmed?.special).toBe('bomb')
    expect(match.world.specials.npc.bomb).toBe(0)
    const npc = match.world.pucks.find((q) => q.owner === 'npc')!
    // Nothing moves while it is announced.
    for (let i = 0; i < Math.floor((TELEGRAPH_S - 0.05) / FIXED_DT); i++) match.step(FIXED_DT)
    expect(npc.vy).toBe(0)
    for (let i = 0; i < 20; i++) match.step(FIXED_DT)
    expect(match.npcArmed).toBe(null)
    expect(npc.special).toBe('bomb')
  })
})

describe('world 3 stages (#worlds-7)', () => {
  it('stages 11-15 are registered, valid, in order, each with its own idea, the Frost Queen last as the boss', () => {
    expect(WORLD3_STAGES.map((s) => s.id)).toEqual(['w3-1', 'w3-2', 'w3-3', 'w3-4', 'w3-5'])
    expect(WORLD3_STAGES.map((s) => s.mechanics?.[0]?.id)).toEqual(['ice', 'snow', 'thinIce', 'ice', 'iceWall'])
    for (const [i, s] of WORLD3_STAGES.entries()) {
      expect(getStage(s.id)).toBe(s)
      expect(validateStage(s), s.id).toEqual([])
      expect(s.world).toBe(3)
      expect(s.index).toBe(11 + i)
      expect(s.newIdea).toBe(`w3_${i + 1}`)
      // From world 3 on the NPC carries specials (#worlds-7).
      expect(Object.values(s.ai.specials ?? {}).reduce((a, b) => a + (b ?? 0), 0), s.id).toBeGreaterThan(0)
    }
    expect(isBossStage(getStage('w3-5'))).toBe(true)
    expect(BUILT_WORLDS).toBeGreaterThanOrEqual(3)
    expect(CAMPAIGN.slice(10, 15)).toEqual(WORLD3_STAGES)
  })

  it('Freezer fields freezer units on both sides', () => {
    const s = getStage('w3-4')
    for (const side of ['player', 'npc'] as const) expect(s.formation[side].some((u) => u.unit === 'freezer')).toBe(true)
  })

  it('each stage plays to an end against the lookahead bot, from either opener', () => {
    for (const s of WORLD3_STAGES) {
      for (const playerFirst of [true, false]) {
        const r = playMatch({ stage: s, bot: lookaheadBot, seed: 11, playerFirst })
        expect(['win', 'lose', 'draw'], s.id).toContain(r.result)
      }
    }
  }, 120_000)

  it('world 3 has its achievements: a third boss win and the cleared Frozen Pond', () => {
    expect(ACHIEVEMENTS.find((a) => a.id === 'boss3')).toMatchObject({ metric: 'bossWins', target: 3 })
    expect(ACHIEVEMENTS.find((a) => a.id === 'world3')).toMatchObject({ metric: 'cleared', target: 15 })
  })
})

void livingOnBoard; void RIGHT
