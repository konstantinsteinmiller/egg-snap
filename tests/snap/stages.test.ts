// @vitest-environment node
// Stage data (#base-5): schema, loader, validator; the classic board is a
// stage file and builds the same match the old hardcoded setup did.
import { describe, expect, it } from 'vitest'
import { classicStage, getStage, listStages, validateStage } from '@/game/snap/stages'
import type { StageDef } from '@/game/snap/stages'
import { createWorld } from '@/game/snap/sim/world'

const base = (): StageDef => classicStage(8)

describe('stages', () => {
  it('every listed stage is valid', () => {
    for (const s of listStages()) expect(validateStage(s), s.id).toEqual([])
  })

  it('the classic board loads as a stage file with the shipped layout', () => {
    const s = getStage('classic')
    expect(s.formation.player).toHaveLength(8)
    expect(s.formation.npc).toHaveLength(8)
    const w = createWorld(s)
    // Same order and places as the old engine: npc/player interleaved,
    // back rows at y 0.5 and 7.5, x at the cell centres.
    expect(w.pucks.map((p) => `${p.owner[0]}${p.x},${p.y}`).slice(0, 4)).toEqual(['n0.5,0.5', 'p0.5,7.5', 'n1.5,0.5', 'p1.5,7.5'])
    expect(w.pucks.every((p) => p.radius === 0.4 && p.mass === 1 && p.unit === 'normal')).toBe(true)
  })

  it('an unknown stage id throws', () => {
    expect(() => getStage('nope')).toThrow(/unknown stage/)
  })

  it('catches overlapping spawns', () => {
    const s = base()
    s.formation.player = [{ x: 3, y: 6 }, { x: 3.5, y: 6 }]
    expect(validateStage(s).join()).toMatch(/player\[0\] overlaps player\[1\]/)
  })

  it('catches pucks not fully on the board', () => {
    const s = base()
    s.formation.npc = [{ x: 0.2, y: 3 }, { x: 4, y: 8.1 }]
    const errors = validateStage(s).join()
    expect(errors).toMatch(/npc\[0\].*not fully on the board/)
    expect(errors).toMatch(/npc\[1\].*not fully on the board/)
  })

  it('catches empty sides, unknown units, unknown mechanics and a bad AI level', () => {
    const s = base()
    s.formation.player = []
    s.formation.npc = [{ x: 4, y: 1, unit: 'dragon' as never }]
    s.mechanics = [{ id: 'teleporter' }]
    s.ai = { level: 0 }
    const errors = validateStage(s).join()
    expect(errors).toMatch(/player formation is empty/)
    expect(errors).toMatch(/unknown unit "dragon"/)
    expect(errors).toMatch(/unknown mechanic "teleporter"/)
    expect(errors).toMatch(/ai level 0 < 1/)
  })

  it('accepts touching but not overlapping pucks', () => {
    const s = base()
    s.formation.player = [{ x: 3, y: 6 }, { x: 3.8, y: 6 }]
    expect(validateStage(s)).toEqual([])
  })
})
