// The football pitch (stage 8, owner 28 Dec 2026, roadmap #tables): an egg of the rival's in the net counts double.
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { CARD_K, nextOff, wayOff, type GoalState } from '@/game/snap/mechanics/goal'
import { WALL_THICKNESS } from '@/game/snap/mechanics/walls'
import { brainFor } from '@/game/snap/sim/ai/index'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { cloneWorld, createWorld, launchPuck, stepWorld, type SimEvent, type World } from '@/game/snap/sim/world'
import { getStage } from '@/game/snap/stages'
import type { StageDef, UnitSpawn } from '@/game/snap/stages/types'

const GOAL = [{ id: 'goal', params: { from: 2.7, to: 5.3 } }]
const stage = (player: UnitSpawn[], npc: UnitSpawn[]): StageDef => ({ id: 'test', world: 0, index: 0, units: 8, formation: { player, npc }, mechanics: GOAL, ai: { level: 1 } })
const stateOf = (w: World): GoalState => w.mechanics.find((m) => m.def.id === 'goal')!.state as GoalState
/** The player's first shot of a match, straight up from x, until it is somebody's turn again. */
const play = (s: StageDef, x: number, power = 22): { m: SnapMatch; said: SimEvent[] } => {
  const m = new SnapMatch({ stage: s, playerFirst: true, npcLevel: 1, brain: brainFor('planner'), rng: createRng(3) }), said: SimEvent[] = []; m.start(); while (m.phase !== 'player_turn') m.step(FIXED_DT)
  m.world.events.length = 0; const p = m.world.pucks.filter((q) => q.owner === 'player').sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]!
  m.launch(p, 0, -power, 'player'); for (let i = 0; i < 4000 && (m.phase === 'player_launched' || i < 2); i++) { m.step(FIXED_DT); said.push(...m.world.events); m.world.events.length = 0 } return { m, said }
}
const goals = (e: SimEvent[]): string => e.flatMap((q) => (q.kind === 'goal' ? [q.what] : [])).join()

describe('a goal counts double', () => {
  const foes: UnitSpawn[] = [{ x: 4, y: 0.8 }, { x: 1, y: 2 }, { x: 7, y: 3 }, { x: 7, y: 1.2 }]
  it('an egg through the mouth takes a second one along, once the shot is over', () => {
    const { m, said } = play(stage([{ x: 4, y: 5 }, { x: 1, y: 7 }], foes), 4)
    expect(goals(said)).toBe('in,off'); expect(m.world.knockedOff.npc).toBe(2); expect(m.world.pucks.some((p) => p.falling)).toBe(false)
  })
  it('an egg that drops beside the goal counts once', () => {
    const { m, said } = play(stage([{ x: 1, y: 5 }, { x: 4, y: 7 }], [{ x: 1, y: 0.8 }, { x: 4, y: 2 }, { x: 7, y: 3 }]), 1); expect(goals(said)).toBe(''); expect(m.world.knockedOff.npc).toBe(1)
  })
  it('the player loses nothing in there but the piece itself', () => {
    const { m, said } = play(stage([{ x: 4, y: 5 }, { x: 1, y: 7 }, { x: 7, y: 7 }], [{ x: 1, y: 2 }, { x: 7, y: 2 }]), 4, 24); expect(goals(said)).toBe(''); expect(m.world.knockedOff).toEqual({ player: 1, npc: 0 })
  })
  it('two goals with one shot cost two more; the last egg but one takes the last along, and the match is won', () => {
    const w = createWorld(stage([{ x: 1, y: 7 }], [...foes, { x: 3, y: 0.7 }])), at = (x: number) => w.pucks.find((p) => p.owner === 'npc' && Math.abs(p.x - x) < 0.01)!
    launchPuck(w, at(4), 0, -9, 'player'); launchPuck(w, at(3), 0, -9, 'player'); for (let i = 0; i < 200; i++) stepWorld(w, FIXED_DT)
    const g = w.mechanics[0]!, ctx = { world: w, params: g.params, state: g.state } as never; expect(stateOf(w).due).toBe(2); expect(g.def.turnMotion!(ctx, 'player')).toBe(true); expect(g.def.busy!(ctx)).toBe(true); expect(g.def.turnMotion!(ctx, 'npc')).toBe(false)
    for (let i = 0; i < 200; i++) stepWorld(w, FIXED_DT); expect(w.knockedOff.npc).toBe(4)
    const { m, said } = play(stage([{ x: 4, y: 5 }, { x: 1, y: 7 }], foes.slice(0, 2)), 4); expect(goals(said)).toBe('in,off'); expect(m.result).toBe('win')
  })
  it('a goal by the only egg left ends the match, and nobody has to go', () => { const { m, said } = play(stage([{ x: 4, y: 5 }, { x: 1, y: 7 }], foes.slice(0, 1)), 4); expect(goals(said)).toBe('in'); expect(m.result).toBe('win') })
  it('the one nearest to the goal goes; a lookahead copy keeps its own count', () => {
    const w = createWorld(stage([{ x: 1, y: 7 }], foes)), c = cloneWorld(w); expect(nextOff(w, GOAL[0]!.params)!.x).toBe(4); stateOf(c).inside.push(1); stateOf(c).due = 1; expect(stateOf(w)).toMatchObject({ inside: [], due: 0 })
  })
  it('whoever is sent off hops on the spot under the card, then over the nearer side and down', () => {
    const w = createWorld(stage([{ x: 1, y: 7 }], foes)), p = w.pucks.find((q) => q.x === 1 && q.owner === 'npc')!; p.sentOff = -1; p.taken = p.falling = true
    const at = (k: number): ReturnType<typeof wayOff> => { p.fallT = k; return wayOff(p, 8) }
    expect(at(0)).toEqual({ x: 0, h: 0, size: 1 }); expect(at(0.15).h).toBeGreaterThan(0.2); expect(at(CARD_K).h).toBeGreaterThan(0.5); expect(at(1).x).toBeLessThan(-2); expect(at(1).h).toBeCloseTo(-0.4); expect(at(1).size).toBeCloseTo(0)
    for (let k = 0, last = at(0); k <= 1; k += 0.02) { const q = at(k); expect(Math.hypot(q.x - last.x, q.h - last.h)).toBeLessThan(0.35); last = q }
  })
})

describe('the pitch of stage 8', () => {
  const s = getStage('w2-3'), rails = s.mechanics!.find((m) => m.id === 'rails')!.params!.segments as number[][], { from, to } = s.mechanics!.find((m) => m.id === 'goal')!.params as { from: number; to: number }
  it('its posts are the ends of the boards beside it, and nothing stands in the mouth', () => {
    const top = rails.filter((q) => q[1]! < 0 && q[3]! < 0); expect(top.map((q) => q[2])).toContain(from); expect(top.map((q) => q[0])).toContain(to)
    for (const q of top) expect(q[2]! + WALL_THICKNESS / 2 <= from + 0.14 || q[0]! - WALL_THICKNESS / 2 >= to - 0.14).toBe(true)
  })
  it('the keeper is its light egg, on the line', () => { const k = s.formation.npc.filter((u) => u.y < 1 && u.x > from && u.x < to); expect(k).toHaveLength(1); expect(k[0]!.unit).toBe('light') })
})
