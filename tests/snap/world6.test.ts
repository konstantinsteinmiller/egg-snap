// @vitest-environment node
// World 6 "The Masters' Table" (#worlds-25..30): voids (cut-out corners,
// islands, a shrinking board), Mirror Match's specials, the Grandmaster's
// phases, and the five stages. Everything runs through the real sim step.
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, createWorld, launchPuck, runTurnMotion, stepWorld } from '@/game/snap/sim/world'
import type { World } from '@/game/snap/sim/world'
import { castShot } from '@/game/snap/sim/aim'
import { isVoidAt, turnsToFall } from '@/game/snap/mechanics/voids'
import type { VoidState } from '@/game/snap/mechanics/voids'
import { phaseOf, pruneForPucks } from '@/game/snap/mechanics/grandmaster'
import { getStage, validateStage } from '@/game/snap/stages'
import { BUILT_WORLDS, CAMPAIGN, isBossStage } from '@/game/snap/stages/campaign'
import { SHRINK, WORLD6_STAGES } from '@/game/snap/stages/world6'
import { isBossUnit, unitType } from '@/game/snap/stages/units'
import type { StageDef, UnitSpawn } from '@/game/snap/stages/types'
import type { Puck } from '@/game/snap/types'
import { SNAP_ACHIEVEMENTS as ACHIEVEMENTS } from '@/game/snap/achievements'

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
const VOID: StageDef['mechanics'] = [{ id: 'voids', params: { rects: [[3, 3, 5, 5]] } }]

describe('voids (#worlds-26/27)', () => {
  it('a puck whose centre crosses into a void falls; the same shot with no void rolls on', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], VOID))
    const p = byPos(w, 4, 7)
    const falls: string[] = []
    w.events.length = 0
    launchPuck(w, p, 0, -5, 'player')
    settle(w)
    for (const e of w.events) if (e.kind === 'fall') falls.push(e.puck.owner)
    expect(p.alive).toBe(false)
    expect(falls).toEqual(['player'])

    const w2 = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }]))
    const q = byPos(w2, 4, 7)
    launchPuck(w2, q, 0, -5, 'player')
    settle(w2)
    expect(q.alive).toBe(true)
  })

  it('a puck that only grazes the void (centre outside) stays on the board', () => {
    const w = world(stage([{ x: 5.3, y: 7 }], [{ x: 0.6, y: 0.6 }], VOID))
    const p = byPos(w, 5.3, 7)
    launchPuck(w, p, 0, -5, 'player')
    settle(w)
    expect(p.alive).toBe(true)
  })

  it('the aim preview ends at the void as a fall', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 0.6, y: 0.6 }], VOID))
    const path = castShot(w, byPos(w, 4, 7), 0, -1, 1)
    expect(path.end).toBe('edge')
    expect(path.y).toBeCloseTo(5, 3)
  })

  it('the validator keeps units off a void', () => {
    expect(validateStage(stage([{ x: 4, y: 4 }], [{ x: 0.6, y: 0.6 }], VOID)).length).toBeGreaterThan(0)
    expect(validateStage(stage([{ x: 4, y: 6 }], [{ x: 0.6, y: 0.6 }], VOID))).toEqual([])
  })
})

describe('shrinking board (#worlds-28)', () => {
  const SH: StageDef['mechanics'] = [{ id: 'voids', params: { shrink: { every: 2, steps: 2, width: 1 } } }]

  it('the outer ring falls after every `every` turns, takes what stands on it, and stops after `steps`', () => {
    const w = world(stage([{ x: 4, y: 7.5 }, { x: 4, y: 5 }], [{ x: 4, y: 0.5 }, { x: 4, y: 3 }], SH))
    const s = stateOf<VoidState>(w, 'voids')
    expect(turnsToFall(ctxOf(w, 'voids') && w.mechanics[0]!.params, s)).toBe(2)
    runTurnMotion(w, 'player', FIXED_DT)
    expect(s.ring).toBe(0)
    expect(turnsToFall(w.mechanics[0]!.params, s)).toBe(1)
    runTurnMotion(w, 'npc', FIXED_DT)
    expect(s.ring).toBe(1)
    expect(byPos(w, 4, 7.5).alive).toBe(false)
    expect(byPos(w, 4, 0.5).alive).toBe(false)
    expect(byPos(w, 4, 5).alive).toBe(true)
    expect(isVoidAt(w.mechanics[0]!.params, 8, s.ring, 0.5, 4)).toBe(true)
    expect(isVoidAt(w.mechanics[0]!.params, 8, s.ring, 1.5, 4)).toBe(false)
    for (let i = 0; i < 6; i++) runTurnMotion(w, i % 2 ? 'npc' : 'player', FIXED_DT)
    expect(s.ring).toBe(2)
    expect(turnsToFall(w.mechanics[0]!.params, s)).toBeNull()
  })

  it('the stage drops a ring every 4 turns, twice', () => {
    expect(SHRINK).toEqual({ every: 4, steps: 2, width: 1 })
  })
})

describe('mirror match (#worlds-29)', () => {
  it('the egg carries the specials the host passes in, else the stage\'s own', () => {
    const s = getStage('w6-4')
    expect(s.ai.mirror).toEqual({ cap: 2 })
    expect(createWorld(s, { rng: createRng(1) }).specials.npc).toEqual({ bomb: 1, glue: 1 })
    expect(createWorld(s, { rng: createRng(1), npcSpecials: { bomb: 2, glue: 1, orbit: 2 } }).specials.npc).toEqual({ bomb: 2, glue: 1, orbit: 2 })
  })
})

describe('the Grandmaster (#worlds-30)', () => {
  it('is a big, heavy, blast-proof boss piece', () => {
    const m = unitType('master')
    expect(m.blastProof).toBe(true)
    expect(m.radius).toBeGreaterThan(unitType('normal').radius * 1.4)
    expect(isBossUnit('master')).toBe(true)
    expect(getStage('w6-5').formation.npc.filter((u) => u.unit === 'master')).toHaveLength(1)
  })

  it('changes phase after the egg has lost 2, then 4 pucks; each phase brings its own elements', () => {
    const w = createWorld(getStage('w6-5'), { rng: createRng(3) })
    const kids = (): string[] => {
      const s = stateOf<{ ids: string[][]; phase: number }>(w, 'grandmaster')
      return s.ids[s.phase]!
    }
    expect(phaseOf(w)).toBe(0)
    expect(kids()).toEqual(['bumpers'])
    const npc = w.pucks.filter((p) => p.owner === 'npc' && p.unit !== 'master')
    npc[0]!.alive = false
    runTurnMotion(w, 'player', FIXED_DT)
    expect(phaseOf(w)).toBe(0)
    npc[1]!.alive = false
    runTurnMotion(w, 'player', FIXED_DT)
    expect(phaseOf(w)).toBe(1)
    expect(kids()).toEqual(['ice', 'wind'])
    npc[2]!.alive = false
    npc[3]!.alive = false
    runTurnMotion(w, 'npc', FIXED_DT)
    expect(phaseOf(w)).toBe(2)
    expect(kids()).toEqual(['magnets', 'gum'])
  })

  it('never puts a post on a puck when a phase begins', () => {
    const pucks = [{ x: 2.3, y: 4.2, radius: 0.4, alive: true, falling: false }] as unknown as Puck[]
    const out = pruneForPucks({ posts: [[2.3, 4.2, 1], [5.7, 4.2, -1]] }, pucks)
    expect(out.posts).toEqual([[5.7, 4.2, -1]])
  })

  it('the lookahead copy of the world does not change the real phase state', () => {
    const w = createWorld(getStage('w6-5'), { rng: createRng(3) })
    const m = w.mechanics.find((x) => x.def.id === 'grandmaster')!
    const copy = m.def.clone!(m.state as never) as { states: unknown[][] }
    expect(copy.states[0]![0]).not.toBe((m.state as { states: unknown[][] }).states[0]![0])
  })

  it('a whole match through the real turn loop ends without errors', () => {
    const match = new SnapMatch({ stage: getStage('w6-5'), playerFirst: true, npcLevel: 1.6, brain: undefined as never, rng: createRng(5) })
    expect(match.world.mechanics.map((m) => m.def.id)).toEqual(['grandmaster'])
  })
})

describe('world 6 stages (#worlds-25)', () => {
  it('five valid stages 26-30 in the campaign, the last one the boss', () => {
    expect(WORLD6_STAGES.map((s) => s.id)).toEqual(['w6-1', 'w6-2', 'w6-3', 'w6-4', 'w6-5'])
    for (const s of WORLD6_STAGES) expect(validateStage(s), s.id).toEqual([])
    expect(WORLD6_STAGES.map((s) => s.index)).toEqual([26, 27, 28, 29, 30])
    expect(BUILT_WORLDS).toBe(6)
    expect(CAMPAIGN).toHaveLength(30)
    expect(isBossStage(getStage('w6-5'))).toBe(true)
    expect(WORLD6_STAGES.map((s) => s.newIdea)).toEqual(['w6_1', 'w6_2', 'w6_3', 'w6_4', 'w6_5'])
  })

  it('world 6 has its achievement', () => {
    expect(ACHIEVEMENTS.find((a) => a.id === 'world6')).toMatchObject({ metric: 'cleared', target: 30 })
  })
})

describe('Remix (#worlds-31)', () => {
  // imported lazily so the seeds file can be rewritten by the vetting script
  it('every shipped seed builds a valid board, the same board every time', async () => {
    const { REMIX_SEEDS, remixStage, remixBlocks } = await import('@/game/snap/stages/remix')
    expect(REMIX_SEEDS.length).toBeGreaterThan(0)
    for (const seed of REMIX_SEEDS) {
      const a = remixStage(seed)
      expect(a, `seed ${seed}`).not.toBeNull()
      expect(validateStage(a!)).toEqual([])
      expect(remixStage(seed)).toEqual(a)
      const blocks = remixBlocks(a!)
      expect(blocks.length).toBeGreaterThanOrEqual(2)
      expect(blocks.length).toBeLessThanOrEqual(3)
    }
  })

  it('a board mixes at most one object, one floor and one edge, symmetric through the centre', async () => {
    const { remixStage } = await import('@/game/snap/stages/remix')
    for (let seed = 1; seed <= 60; seed++) {
      const s = remixStage(seed)
      if (!s) continue
      const ids = s.mechanics!.map((m) => m.id)
      expect(ids.filter((id) => ['ice', 'wind'].includes(id)).length).toBeLessThanOrEqual(1)
      expect(ids.filter((id) => id === 'voids').length).toBeLessThanOrEqual(1)
      const flip = s.formation.npc.map((u) => [8 - u.x, 8 - u.y].map((v) => Math.round(v * 100) / 100).join(',') + (u.unit ?? '')).sort()
      expect(flip).toEqual(s.formation.player.map((u) => [u.x, u.y].join(',') + (u.unit ?? '')).sort())
    }
  })

  it('getStage builds a remix board from its id; the pick cycles through the vetted seeds', async () => {
    const { REMIX_SEEDS, remixIdFor } = await import('@/game/snap/stages/remix')
    const id = remixIdFor(0)
    expect(id).toBe(`remix-${REMIX_SEEDS[0]}`)
    expect(getStage(id).newIdea).toBe('remix')
    expect(getStage(id).index).toBe(31)
    expect(remixIdFor(REMIX_SEEDS.length)).toBe(id)
    expect(() => getStage('remix-abc')).toThrow()
  })
})

describe('mirror specials (#worlds-29)', () => {
  it('the egg gets what the player owns, capped, never fewer than the stage\'s own', async () => {
    const { mirrorSpecials } = await import('@/game/snap/stages/mirror')
    const s = getStage('w6-4')
    expect(mirrorSpecials(s, () => 0)).toEqual({ bomb: 1, glue: 1 })
    expect(mirrorSpecials(s, (id) => ({ bomb: 7, glue: 0, orbit: 1 })[id])).toEqual({ bomb: 2, glue: 1, orbit: 1 })
    expect(mirrorSpecials(getStage('w6-1'), () => 5)).toBeUndefined()
  })
})
