// The ported Snap engine: setup, the sim-time turn flow, the pause probe,
// a real pull-and-release shot through the fixed step, and the board layout
// inside the small canvas.
import { beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => { vi.resetModules() })

const load = async () => {
  const mod = await import('@/game/snap/engine')
  return { mod, engine: mod.default() }
}

describe('snap engine', () => {
  it('lays out 8 pucks a side and waits for the start', async () => {
    const { mod, engine } = await load()
    engine.initGame({ perSide: 8 })
    expect(engine.phase.value).toBe('tap_to_start')
    const pucks = mod.__pucks()
    expect(pucks.filter((p) => p.owner === 'player')).toHaveLength(8)
    expect(pucks.filter((p) => p.owner === 'npc')).toHaveLength(8)
    expect(engine.playerPucksLeft.value).toBe(8)
  })

  it('announces the turn, then hands control over on sim time', async () => {
    const { mod, engine } = await load()
    engine.initGame({ perSide: 8, playerFirst: true, autoStart: true })
    expect(engine.phase.value).toBe('deciding_turn')
    expect(engine.announceOwner.value).toBe('player')
    mod.__stepFor(1)
    expect(engine.phase.value).toBe('player_turn')
    expect(engine.announceOwner.value).toBeNull()
  })

  it('a pull back from a puck launches it forward and passes the turn', async () => {
    const { mod, engine } = await load()
    engine.initGame({ perSide: 8, playerFirst: true, autoStart: true })
    mod.__stepFor(1)
    const me = mod.__pucks().find((p) => p.owner === 'player')!
    engine.beginDrag(me.x, me.y)
    expect(engine.isDragging.value).toBe(true)
    engine.updateDrag(me.x, me.y + 2)
    expect(engine.dragPower.value).toBeGreaterThan(0.5)
    engine.releaseDrag()
    expect(engine.phase.value).toBe('player_launched')
    mod.__stepFor(0.1)
    const moved = mod.__pucks().find((p) => p.id === me.id)!
    expect(moved.y).toBeLessThan(me.y)
    mod.__stepFor(8)
    expect(['deciding_turn', 'npc_turn', 'npc_launched', 'player_turn', 'game_over']).toContain(engine.phase.value)
  })

  it('releasing inside the puck cancels instead of firing', async () => {
    const { mod, engine } = await load()
    engine.initGame({ perSide: 8, playerFirst: true, autoStart: true })
    mod.__stepFor(1)
    const me = mod.__pucks().find((p) => p.owner === 'player')!
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x + 0.1, me.y)
    engine.releaseDrag()
    expect(engine.phase.value).toBe('player_turn')
    expect(engine.isDragging.value).toBe(false)
  })

  it('a pull that leaves the board area still aims (input outside the canvas)', async () => {
    const { mod, engine } = await load()
    engine.initGame({ perSide: 8, playerFirst: true, autoStart: true })
    mod.__stepFor(1)
    const me = mod.__pucks().find((p) => p.owner === 'player')!
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x, me.y + 6)
    expect(engine.dragPower.value).toBe(1)
  })

  it('the NPC thinks on sim time, so a pause holds it', async () => {
    const { mod, engine } = await load()
    engine.initGame({ perSide: 8, playerFirst: false, autoStart: true })
    mod.__stepFor(1)
    expect(engine.phase.value).toBe('npc_turn')
    // Without stepping (a paused sim), no wall-clock time makes it shoot.
    await new Promise((r) => setTimeout(r, 30))
    expect(engine.phase.value).toBe('npc_turn')
    mod.__stepFor(1)
    expect(engine.phase.value).toBe('npc_launched')
  })

  it('fits the board in the small canvas with a margin on every side', async () => {
    const { mod, engine } = await load()
    engine.setViewport(380, 380)
    const r = engine.getBoardRect()
    const margin = r.cell * mod.BOARD_MARGIN
    expect(r.size).toBeCloseTo(r.cell * 8)
    expect(r.x).toBeCloseTo(margin)
    expect(r.y).toBeCloseTo(margin)
    expect(r.x + r.size + margin).toBeCloseTo(380)
    const back = engine.pixelToBoard(r.x + r.cell * 2.5, r.y + r.cell * 7.5)
    expect(back.x).toBeCloseTo(2.5)
    expect(back.y).toBeCloseTo(7.5)
  })

  it('a forced result ends the match', async () => {
    const { mod, engine } = await load()
    engine.initGame({ perSide: 8, autoStart: true })
    mod.__forceResult('win')
    expect(engine.phase.value).toBe('game_over')
    expect(engine.gameResult.value).toBe('win')
    expect(engine.npcEmotion.value).toBe('lose')
  })
})
