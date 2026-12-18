// Phase G (#base-57..60): hot-seat engine, versus arenas, best-of-3 series.
import { describe, expect, it } from 'vitest'
import useSnapEngine, { __stepFor, __pucks } from '@/game/snap/engine'
import { VERSUS_ARENAS, unlockedArenas, versusArena } from '@/game/snap/stages/versus'
import { validateStage } from '@/game/snap/stages/validate'
import { newSeries, openerSide, personAt, recordMatch, seriesWinner, swapSides } from '@/game/snap/versusSeries'

const engine = useSnapEngine()
const stepUntil = (pred: () => boolean, max = 30): boolean => {
  for (let t = 0; t < max; t += 0.1) { if (pred()) return true; __stepFor(0.1) }
  return pred()
}
/** Pull the side's puck nearest the middle straight back toward its own edge. */
const shoot = (side: 'player' | 'npc'): void => {
  const ps = engine.sidePuckUnits(side).sort((a, b) => Math.abs(a.x - 4) - Math.abs(b.x - 4))
  const p = ps[0]!
  const back = side === 'player' ? 1 : -1
  engine.beginDrag(p.x, p.y)
  engine.updateDrag(p.x + 0.02, p.y + back * 2)
  engine.releaseDrag()
}

describe('versus arenas (#base-60)', () => {
  it('are valid and mirror-symmetric', () => {
    for (const a of VERSUS_ARENAS) {
      expect(validateStage(a.stage), a.id).toEqual([])
      const top = a.stage.formation.npc.map((u) => `${u.x}:${(8 - u.y).toFixed(3)}:${u.unit ?? ''}`).sort()
      const bottom = a.stage.formation.player.map((u) => `${u.x}:${u.y.toFixed(3)}:${u.unit ?? ''}`).sort()
      expect(top, a.id).toEqual(bottom)
    }
  })
  it('unlock with the campaign ideas', () => {
    expect(unlockedArenas([]).map((a) => a.id)).toEqual(['table'])
    expect(unlockedArenas(['w1_1', 'w1_2', 'w1_3']).map((a) => a.id)).toEqual(['table', 'fuse', 'divider'])
    expect(versusArena('nope').id).toBe('table')
  })
})

describe('hot-seat engine (#base-58)', () => {
  it('waits for the second person on the top side and lets them shoot', () => {
    engine.setViewport(400, 400)
    engine.initGame({ stage: versusArena('table').stage, hotSeat: true, playerFirst: true, autoStart: true })
    expect(engine.hotSeat.value).toBe(true)
    expect(stepUntil(() => engine.phase.value === 'player_turn')).toBe(true)
    expect(engine.activeSide.value).toBe('player')
    // The top side cannot be grabbed on the bottom side's turn.
    const top = engine.sidePuckUnits('npc')[0]!
    engine.beginDrag(top.x, top.y)
    expect(engine.isDragging.value).toBe(false)
    shoot('player')
    expect(engine.phase.value).toBe('player_launched')
    expect(stepUntil(() => engine.phase.value === 'npc_turn' || engine.phase.value === 'game_over')).toBe(true)
    if (engine.phase.value === 'game_over') return
    // No brain: the top side's turn stands still until its person acts.
    __stepFor(4)
    expect(engine.phase.value).toBe('npc_turn')
    expect(engine.activeSide.value).toBe('npc')
    expect(engine.hint.value).toBeNull()
    shoot('npc')
    expect(engine.phase.value).toBe('npc_launched')
    expect(engine.shooter.value).toBe('npc')
    expect(stepUntil(() => engine.phase.value === 'player_turn' || engine.phase.value === 'game_over')).toBe(true)
  })

  it('counts the top person\'s knock-offs as their kills', () => {
    engine.setViewport(400, 400)
    engine.initGame({ stage: versusArena('table').stage, hotSeat: true, playerFirst: false, autoStart: true })
    expect(stepUntil(() => engine.phase.value === 'npc_turn')).toBe(true)
    // Aim the top middle puck straight at the bottom middle one, full power.
    const p = engine.sidePuckUnits('npc').sort((a, b) => Math.abs(a.x - 4) - Math.abs(b.x - 4))[0]!
    engine.beginDrag(p.x, p.y)
    engine.updateDrag(p.x, p.y - 3)
    engine.releaseDrag()
    const before = __pucks().filter((q) => q.owner === 'player' && q.alive).length
    stepUntil(() => engine.phase.value !== 'npc_launched')
    const after = __pucks().filter((q) => q.owner === 'player' && q.alive).length
    expect(engine.shotKills.value).toBe(before - after)
  })

  it('campaign matches still ignore NPC knock-offs and keep the brain', () => {
    engine.setViewport(400, 400)
    engine.initGame({ stage: versusArena('table').stage, playerFirst: false, autoStart: true })
    expect(engine.hotSeat.value).toBe(false)
    expect(stepUntil(() => engine.phase.value === 'npc_launched' || engine.phase.value === 'player_turn', 10)).toBe(true)
    expect(engine.shotKills.value).toBe(0)
  })
})

describe('best-of-3 series (#base-60)', () => {
  it('scores by person, alternates the opener and ends at two wins', () => {
    let s = newSeries('table')
    expect(openerSide(s)).toBe('player')
    s = recordMatch(s, 'win') // bottom = P1 wins
    expect(s.wins).toEqual({ p1: 1, p2: 0 })
    expect(openerSide(s)).toBe('npc')
    s = swapSides(s) // P1 now on top
    expect(personAt(s, 'npc')).toBe('p1')
    s = recordMatch(s, 'win') // bottom = P2 wins
    expect(s.wins).toEqual({ p1: 1, p2: 1 })
    expect(seriesWinner(s)).toBeNull()
    s = recordMatch(s, 'draw')
    expect(s.lastWinner).toBeNull()
    expect(seriesWinner(s)).toBeNull()
    s = recordMatch(s, 'lose') // top = P1 wins
    expect(seriesWinner(s)).toBe('p1')
    expect(s.played).toBe(4)
  })
})
