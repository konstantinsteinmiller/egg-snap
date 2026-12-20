// @vitest-environment node
// World 5 "Magnet Lab" (#worlds-19..24): attract and repel posts, magnet
// units that drag their neighbours, switch plates that swap the gates,
// Dr. Ohm's polarity flip, and the five stages. Everything runs through the
// real sim step.
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { FIXED_DT } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, createWorld, frictionAt, launchPuck, stepWorld } from '@/game/snap/sim/world'
import type { World } from '@/game/snap/sim/world'
import { castShot } from '@/game/snap/sim/aim'
import { MAGNET_CORE, MAGNET_GRIP, flipsNext, polarityOf } from '@/game/snap/mechanics/magnets'
import type { MagnetState } from '@/game/snap/mechanics/magnets'
import type { PlateState } from '@/game/snap/mechanics/plates'
import { getStage, validateStage } from '@/game/snap/stages'
import { BUILT_WORLDS, CAMPAIGN, isBossStage } from '@/game/snap/stages/campaign'
import { WORLD5_STAGES } from '@/game/snap/stages/world5'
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
const settle = (w: World, maxS = 12): void => {
  for (let t = 0; t < maxS; t += FIXED_DT) {
    stepWorld(w, FIXED_DT)
    if (!anyMoving(w)) break
  }
}
const stateOf = <T>(w: World, id: string): T => w.mechanics.find((m) => m.def.id === id)!.state as T
const ctxOf = (w: World, id: string) => { const m = w.mechanics.find((x) => x.def.id === id)!; return { world: w, params: m.params, state: m.state } as never }
const endTurn = (w: World, shooter: Puck['owner'] = 'player'): void => {
  for (const m of w.mechanics) m.def.onTurnEnd?.({ world: w, params: m.params, state: m.state } as never, shooter)
}
const dist = (p: Puck, x: number, y: number): number => Math.hypot(p.x - x, p.y - y)

describe('attract posts (#worlds-20)', () => {
  const post = (pol: 1 | -1): StageDef['mechanics'] => [{ id: 'magnets', params: { posts: [[4, 4, pol]] } }]

  it('a medium shot passing beside the post is bent in, caught and stops on it', () => {
    const w = world(stage([{ x: 4.9, y: 7 }], [{ x: 0.6, y: 0.6 }], post(1)))
    const p = byPos(w, 4.9, 7)
    launchPuck(w, p, 0, -6, 'player')
    settle(w)
    expect(p.alive).toBe(true)
    expect(dist(p, 4, 4)).toBeLessThan(MAGNET_CORE + p.radius + 0.25)
  })

  it('the same shot with no magnet runs straight past', () => {
    const w = world(stage([{ x: 4.9, y: 7 }], [{ x: 0.6, y: 0.6 }]))
    const p = byPos(w, 4.9, 7)
    launchPuck(w, p, 0, -6, 'player')
    settle(w)
    expect(p.x).toBeCloseTo(4.9, 5)
  })

  it('the ring round an attracting post grips; a repelling post has no grip', () => {
    const a = world(stage([{ x: 1, y: 7 }], [{ x: 1, y: 1 }], post(1)))
    const r = world(stage([{ x: 1, y: 7 }], [{ x: 1, y: 1 }], post(-1)))
    expect(frictionAt(a, 4, 4.8)).toBe(MAGNET_GRIP)
    expect(frictionAt(a, 4, 6)).toBe(1)
    expect(frictionAt(r, 4, 4.8)).toBe(1)
  })

  it('a resting puck inside the field is never pulled between turns', () => {
    const w = world(stage([{ x: 4, y: 5.1 }], [{ x: 0.6, y: 0.6 }], post(1)))
    for (let i = 0; i < 240; i++) stepWorld(w, FIXED_DT)
    expect(byPos(w, 4, 5.1)).toBeDefined()
  })

  it('a puck held on the post shrugs off a soft knock that moves a bare puck away', () => {
    const run = (mech: StageDef['mechanics']): number => {
      const w = world(stage([{ x: 4, y: 6.4 }], [{ x: 4, y: 4.75 }, { x: 0.6, y: 0.6 }], mech))
      const target = byPos(w, 4, 4.75)
      launchPuck(w, byPos(w, 4, 6.4), 0, -5, 'player')
      settle(w)
      return dist(target, 4, 4.75)
    }
    expect(run([])).toBeGreaterThan(0.8)
    expect(run(post(1))).toBeLessThan(0.45)
  })

  it('the aim guide ends at the post', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], post(1)))
    const g = castShot(w, byPos(w, 4, 7), 0, -1, 1)
    expect(g.end).toBe('element')
    expect(g.y).toBeCloseTo(4 + MAGNET_CORE + 0.4, 1)
  })
})

describe('repel posts (#worlds-21)', () => {
  const post: StageDef['mechanics'] = [{ id: 'magnets', params: { posts: [[4, 4, -1]] } }]

  it('a slow puck heading for the post turns back before it touches', () => {
    const w = world(stage([{ x: 4, y: 6.2 }], [{ x: 0.6, y: 0.6 }], post))
    const p = byPos(w, 4, 6.2)
    launchPuck(w, p, 0, -4, 'player')
    let closest = 9
    for (let t = 0; t < 6; t += FIXED_DT) {
      stepWorld(w, FIXED_DT)
      closest = Math.min(closest, dist(p, 4, 4))
      if (!anyMoving(w)) break
    }
    expect(closest).toBeGreaterThan(MAGNET_CORE + p.radius + 0.05)
    expect(p.y).toBeGreaterThan(5)
  })

  it('a fast puck reaches it and bounces off hard; an attracting post soaks the blow', () => {
    const after = (pol: 1 | -1): number => {
      const w = world(stage([{ x: 4, y: 6.5 }], [{ x: 0.6, y: 0.6 }], [{ id: 'magnets', params: { posts: [[4, 4, pol]] } }]))
      const p = byPos(w, 4, 6.5)
      launchPuck(w, p, 0, -14, 'player')
      let hit = false
      let speed = 0
      for (let t = 0; t < 3 && !hit; t += FIXED_DT) {
        stepWorld(w, FIXED_DT)
        hit = w.events.some((e) => e.kind === 'magnet')
        if (hit) speed = Math.hypot(p.vx, p.vy)
        w.events.length = 0
      }
      expect(hit).toBe(true)
      return speed
    }
    expect(after(-1)).toBeGreaterThan(after(1) * 3)
  })
})

describe('magnet units (#worlds-22)', () => {
  const mags: StageDef['mechanics'] = [{ id: 'magnets', params: {} }]

  it('a magnet puck knocked away drags its resting neighbour along; a plain puck does not', () => {
    const run = (unit: UnitSpawn['unit']): Puck => {
      const w = world(stage([{ x: 4, y: 6.4 }], [{ x: 4, y: 3, unit }, { x: 4.9, y: 3 }, { x: 0.6, y: 0.6 }], mags))
      const neighbour = byPos(w, 4.9, 3)
      launchPuck(w, byPos(w, 4, 6.4), 0, -10, 'player')
      settle(w)
      return neighbour
    }
    const still = run('normal')
    expect([still.x, still.y]).toEqual([4.9, 3])
    const dragged = run('magnet')
    expect(!dragged.alive || dragged.falling || dragged.y < 2.4).toBe(true)
  })

  it('dragging is paid for: a magnet with company travels less far than a bare one, and the striker is never dragged', () => {
    const run = (company: boolean): { travel: number; striker: Puck } => {
      const npc: UnitSpawn[] = [{ x: 4, y: 5, unit: 'magnet' }, { x: 0.6, y: 0.6 }]
      if (company) npc.push({ x: 3.1, y: 5 }, { x: 4.9, y: 5 })
      const w = world(stage([{ x: 4, y: 7 }], npc, mags))
      const m = byPos(w, 4, 5)
      const striker = byPos(w, 4, 7)
      launchPuck(w, striker, 0, -7, 'player')
      settle(w)
      return { travel: 5 - m.y, striker }
    }
    const alone = run(false)
    const carried = run(true)
    expect(carried.travel).toBeLessThan(alone.travel)
    for (const r of [alone, carried]) expect(r.striker.alive && !r.striker.falling && r.striker.y > 4).toBe(true)
  })
})

describe('switch plates (#worlds-23)', () => {
  const lab: StageDef['mechanics'] = [{ id: 'plates', params: { plates: [[4, 5]], gates: [[2, 3, 6, 3, 0], [2, 2, 6, 2, 1]] } }]

  it('amber gates stand at the start; a puck rolling onto a plate swaps the sets', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], lab))
    expect(stateOf<PlateState>(w, 'plates').raised).toEqual([true, false])
    launchPuck(w, byPos(w, 4, 7), 0, -3, 'player')
    settle(w)
    const s = stateOf<PlateState>(w, 'plates')
    expect(s.phase).toBe(1)
    expect(s.raised).toEqual([false, true])
  })

  it('a standing gate bounces a puck like a wall, and the guide stops there; a sunk one lets it through', () => {
    const gate: StageDef['mechanics'] = [{ id: 'plates', params: { plates: [[7.5, 7.5]], gates: [[2, 3, 6, 3, 0], [2, 5.5, 6, 5.5, 1]] } }]
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], gate))
    const p = byPos(w, 4, 7)
    expect(castShot(w, p, 0, -1, 1).end).toBe('element')
    launchPuck(w, p, 0, -8, 'player')
    settle(w)
    expect(p.y).toBeGreaterThan(3)
  })

  it('a gate never rises into a puck: it waits until the slot is clear', () => {
    const w = world(stage([{ x: 4, y: 7 }, { x: 4, y: 2 }], [{ x: 0.6, y: 0.6 }], lab))
    launchPuck(w, byPos(w, 4, 7), 0, -3, 'player')
    settle(w)
    const s = stateOf<PlateState>(w, 'plates')
    expect(s.phase).toBe(1)
    expect(s.raised).toEqual([false, false])
  })
})

describe('Dr. Ohm (#worlds-24)', () => {
  const flipping: StageDef['mechanics'] = [{ id: 'magnets', params: { posts: [[2, 4, 1], [6, 4, -1]], flip: true } }]

  it('every magnet flips once a round (every second turn), and a post warns the turn before', () => {
    const w = world(stage([{ x: 1, y: 7 }], [{ x: 1, y: 1 }], flipping))
    const c = ctxOf(w, 'magnets')
    expect([polarityOf(c, 0), polarityOf(c, 1)]).toEqual([1, -1])
    expect(flipsNext(c)).toBe(false)
    endTurn(w)
    expect(flipsNext(c)).toBe(true)
    expect(polarityOf(c, 0)).toBe(1)
    endTurn(w, 'npc')
    expect([polarityOf(c, 0), polarityOf(c, 1)]).toEqual([-1, 1])
    expect(w.events.some((e) => e.kind === 'polarity')).toBe(true)
    endTurn(w); endTurn(w, 'npc')
    expect(stateOf<MagnetState>(w, 'magnets').sign).toBe(1)
  })

  it('after a flip the attracting post grips no more and the other one does', () => {
    const w = world(stage([{ x: 1, y: 7 }], [{ x: 1, y: 1 }], flipping))
    expect(frictionAt(w, 2, 4.7)).toBe(MAGNET_GRIP)
    expect(frictionAt(w, 6, 4.7)).toBe(1)
    endTurn(w); endTurn(w, 'npc')
    expect(frictionAt(w, 2, 4.7)).toBe(1)
    expect(frictionAt(w, 6, 4.7)).toBe(MAGNET_GRIP)
  })

  it('he is big, heavy, blast-proof, slow to flick and a magnet himself', () => {
    const o = unitType('ohm')
    expect(o.radius).toBeGreaterThan(unitType('normal').radius)
    expect(o.mass).toBeGreaterThan(1.5)
    expect(o.launch).toBeLessThan(1)
    expect(o.blastProof).toBe(true)
    expect(o.magnet).toBe(true)
    expect(unitType('magnet').magnet).toBe(true)
  })
})

describe('world 5 stages (#worlds-19)', () => {
  it('stages 21-25 are registered, valid, in order, each with its own idea, Dr. Ohm last as the boss', () => {
    expect(WORLD5_STAGES.map((s) => s.id)).toEqual(['w5-1', 'w5-2', 'w5-3', 'w5-4', 'w5-5'])
    for (const [i, s] of WORLD5_STAGES.entries()) {
      expect(getStage(s.id)).toBe(s)
      expect(validateStage(s), s.id).toEqual([])
      expect(s.world).toBe(5)
      expect(s.index).toBe(21 + i)
      expect(s.newIdea).toBe(`w5_${i + 1}`)
      expect(Object.values(s.ai.specials ?? {}).reduce((a, b) => a + (b ?? 0), 0), s.id).toBeGreaterThan(0)
    }
    expect(WORLD5_STAGES.map((s) => s.mechanics?.[0]?.id ?? null)).toEqual(['magnets', 'magnets', 'magnets', 'plates', 'magnets'])
    expect(getStage('w5-3').formation.npc.some((u) => u.unit === 'magnet')).toBe(true)
    expect(getStage('w5-5').formation.npc.filter((u) => u.unit === 'ohm')).toHaveLength(1)
    expect(isBossStage(getStage('w5-5'))).toBe(true)
    expect(BUILT_WORLDS).toBeGreaterThanOrEqual(5)
    expect(CAMPAIGN.slice(20, 25)).toEqual(WORLD5_STAGES)
  })

  it('each stage plays to an end against the lookahead bot, from either opener', () => {
    for (const s of WORLD5_STAGES) {
      for (const playerFirst of [true, false]) {
        const r = playMatch({ stage: s, bot: lookaheadBot, seed: 11, playerFirst })
        expect(['win', 'lose', 'draw'], s.id).toContain(r.result)
      }
    }
  }, 180_000)

  it('world 5 has its achievements: a fifth boss win and the cleared Magnet Lab', () => {
    expect(ACHIEVEMENTS.find((a) => a.id === 'boss5')).toMatchObject({ metric: 'bossWins', target: 5 })
    expect(ACHIEVEMENTS.find((a) => a.id === 'world5')).toMatchObject({ metric: 'cleared', target: 25 })
  })
})
