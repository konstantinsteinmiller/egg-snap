// @vitest-environment node
// Mechanic registry (#base-4): a mechanic written and registered here, in the
// test, runs in the sim and draws on the board canvas with no engine edit.
import { afterEach, describe, expect, it } from 'vitest'
import { __unregisterMechanic, registerMechanic } from '@/game/snap/sim/mechanics'
import type { MechanicContext } from '@/game/snap/sim/mechanics'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { cloneWorld, createWorld, launchPuck, livingOnBoard, stepWorld } from '@/game/snap/sim/world'
import { legacyBrain } from '@/game/snap/sim/ai/legacy'
import { classicStage, validateStage } from '@/game/snap/stages'
import type { StageDef } from '@/game/snap/stages'
import { renderBoard } from '@/game/snap/render/boardRenderer'
import { createVfx } from '@/game/snap/render/vfx'
import { createRecorder } from './helpers/recordingContext'

interface DummyState { steps: number; collisions: number; firstImpacts: number; turnEnds: string[]; draws: number }

const registerDummy = () => registerMechanic<DummyState>({
  id: 'test-dummy',
  setup: (_w, params) => ({ steps: 0, collisions: 0, firstImpacts: 0, turnEnds: [], draws: Number(params.start ?? 0) }),
  onStep: (ctx) => { ctx.state.steps++ },
  onCollision: (ctx) => { ctx.state.collisions++ },
  onFirstImpact: (ctx) => { ctx.state.firstImpacts++ },
  onTurnEnd: (ctx, shooter) => { ctx.state.turnEnds.push(shooter) },
  draw: (g, ctx: MechanicContext<DummyState>, view) => {
    ctx.state.draws++
    g.fillRect(view.x, view.y, view.cell, view.cell)
  }
})

const dummyStage = (): StageDef => ({
  ...classicStage(2),
  id: 'dummy',
  formation: { player: [{ x: 4, y: 6 }, { x: 1, y: 7.5 }], npc: [{ x: 4, y: 4 }, { x: 7, y: 0.5 }] },
  mechanics: [{ id: 'test-dummy', params: { start: 5 } }]
})

afterEach(() => { __unregisterMechanic('test-dummy') })

describe('mechanic registry', () => {
  it('an unknown mechanic fails validation', () => {
    expect(validateStage(dummyStage())).toContain('unknown mechanic "test-dummy"')
  })

  it('a registered mechanic gets its params, steps, collisions, first impact and turn end', () => {
    registerDummy()
    expect(validateStage(dummyStage())).toEqual([])
    const m = new SnapMatch({ stage: dummyStage(), playerFirst: true, npcLevel: 1, brain: legacyBrain(), rng: createRng(1) })
    const state = m.world.mechanics[0]!.state as DummyState
    expect(state.draws).toBe(5)
    m.start()
    for (let t = 0; t < 1; t += FIXED_DT) m.step(FIXED_DT)
    expect(m.phase).toBe('player_turn')
    const me = m.world.pucks.find((p) => p.owner === 'player' && p.x === 4)!
    m.launch(me, 0, -14, 'player')
    for (let t = 0; t < 6 && m.phase === 'player_launched'; t += FIXED_DT) m.step(FIXED_DT)
    expect(state.steps).toBeGreaterThan(100)
    expect(state.collisions).toBeGreaterThanOrEqual(1)
    expect(state.firstImpacts).toBe(1)
    expect(state.turnEnds).toEqual(['player'])
  })

  it('lookahead clones carry an independent copy of the mechanic state', () => {
    registerDummy()
    const w = createWorld(dummyStage(), { rng: createRng(1) })
    const c = cloneWorld(w)
    launchPuck(c, livingOnBoard(c, 'player')[0]!, 0, -10, 'player')
    stepWorld(c, FIXED_DT)
    expect((c.mechanics[0]!.state as DummyState).steps).toBe(1)
    expect((w.mechanics[0]!.state as DummyState).steps).toBe(0)
  })

  it('the board renderer calls its draw hook in the elements layer', () => {
    registerDummy()
    const w = createWorld(dummyStage(), { rng: createRng(1) })
    const rec = createRecorder()
    renderBoard(rec.ctx, 380, 380, {
      rect: { x: 20, y: 20, size: 340, cell: 42.5 }, units: 8, world: w, vfx: createVfx(),
      boardSkin: 'wood', time: 0, hint: null, selectedId: -1, drag: null
    })
    expect((w.mechanics[0]!.state as DummyState).draws).toBe(6)
    const dummyCall = rec.log.indexOf('fillRect(20,20,42.5,42.5)')
    const firstPuck = rec.log.findIndex((l) => l.startsWith('radial'))
    const lastSquare = rec.log.lastIndexOf('fillRect(317.5,317.5,43,43)')
    expect(dummyCall).toBeGreaterThan(lastSquare)
    expect(dummyCall).toBeLessThan(firstPuck)
  })
})
