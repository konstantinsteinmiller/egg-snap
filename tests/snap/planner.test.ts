// @vitest-environment node
// The simulation-based NPC (#base-6): it never self-kills on purpose while a
// safe shot exists, its openers vary and never repeat back to back, and its
// work is spread over the think pause.
import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'
import { classicStage, getStage } from '@/game/snap/stages'
import type { StageDef, UnitSpawn } from '@/game/snap/stages'
import { NPC_STYLES } from '@/game/snap/stages/difficulty'
import { createRng } from '@/game/snap/sim/rng'
import type { Rng } from '@/game/snap/sim/rng'
import { createWorld } from '@/game/snap/sim/world'
import { FIXED_DT, NPC_THINK_S, SnapMatch } from '@/game/snap/sim/match'
import {
  CANDIDATES_PER_STEP, NEVER_MISS_AT, SEEK_MAX, __lastOpenerKey, __resetOpenerMemory, behindBy, candidateShots, choosePlan, evaluateCandidate, mindWalls, plannerBrain, seekShots, solidFirst
} from '@/game/snap/sim/ai/planner'

const randomFormation = (rng: Rng, n: number, taken: UnitSpawn[]): UnitSpawn[] => {
  const out: UnitSpawn[] = []
  while (out.length < n) {
    const u = { x: 0.5 + rng() * 7, y: 0.5 + rng() * 7 }
    if ([...taken, ...out].every((o) => Math.hypot(o.x - u.x, o.y - u.y) > 0.85)) out.push(u)
  }
  return out
}

const randomBoard = (seed: number): StageDef => {
  const rng = createRng(seed)
  const npc = randomFormation(rng, 2 + Math.floor(rng() * 6), [])
  const player = randomFormation(rng, 2 + Math.floor(rng() * 6), npc)
  return { ...classicStage(8), id: `random-${seed}`, formation: { player, npc } }
}

beforeEach(() => { __resetOpenerMemory() })

describe('planner NPC', () => {
  it('never picks a self-kill while a safe shot exists (40 random boards, levels 1 and 20)', () => {
    let safeExisted = 0
    for (let seed = 1; seed <= 40; seed++) {
      const w = createWorld(randomBoard(seed), { rng: createRng(seed) })
      const evaluated = candidateShots(w, 'npc', createRng(seed)).map((c) => evaluateCandidate(w, 'npc', c))
      if (!evaluated.some((e) => e.ownLost === 0)) continue
      safeExisted++
      for (const level of [1, 20]) {
        for (let k = 0; k < 5; k++) {
          const plan = choosePlan(evaluated, level, createRng(seed * 100 + k), { opener: k % 2 === 0 })
          expect(plan!.ownLost, `board ${seed} level ${level}`).toBe(0)
        }
      }
    }
    expect(safeExisted).toBeGreaterThan(30)
  })

  it('prefers a kill over a miss on an open board', () => {
    const stage: StageDef = { ...classicStage(8), formation: { npc: [{ x: 4, y: 3 }], player: [{ x: 4, y: 6.8 }, { x: 1, y: 3 }] } }
    const w = createWorld(stage, { rng: createRng(1) })
    const evaluated = candidateShots(w, 'npc', createRng(1)).map((c) => evaluateCandidate(w, 'npc', c))
    const plan = choosePlan(evaluated, 20, createRng(2), { scoreNoise: false })
    expect(plan!.theirLost).toBeGreaterThanOrEqual(1)
  })

  it('does not repeat its opener back to back, and openings vary', () => {
    const keys: string[] = []
    for (let i = 0; i < 12; i++) {
      const m = new SnapMatch({ stage: classicStage(8), playerFirst: false, npcLevel: 5, brain: plannerBrain(), rng: createRng(i + 1) })
      m.start()
      for (let t = 0; t < 3 && m.phase !== 'npc_launched'; t += FIXED_DT) m.step(FIXED_DT)
      expect(m.phase).toBe('npc_launched')
      keys.push(__lastOpenerKey()!)
    }
    for (let i = 1; i < keys.length; i++) expect(keys[i], `match ${i}`).not.toBe(keys[i - 1])
    // The opening board has three lines that knock off three pucks; variety
    // never trades a kill away, so these three rotate.
    expect(new Set(keys).size).toBeGreaterThanOrEqual(3)
  })

  it('spreads its work over the think pause', () => {
    const w = createWorld(classicStage(8), { rng: createRng(1) })
    const n = candidateShots(w, 'npc', createRng(1)).length
    expect(n).toBeLessThanOrEqual(Math.floor(NPC_THINK_S / FIXED_DT) * CANDIDATES_PER_STEP)
  })
})

// Owner 27 Dec 2026: "not fully charging against walls to get bounced off into death".
describe('the egg and its walls', () => {
  // 16 matches a stage, before → after: shots that died off a solid 15-28 % → 6-8 % (w1-3, w1-4, w2-1), 18 % → 2 % (w3-5)
  const walled = ['w1-3', 'w2-1', 'w2-3', 'w3-5', 'w6-4']
  it('fires a shot that would come back off a solid and kill it softer: it stays on the board', () => {
    let deadly = 0, saved = 0
    for (const id of walled) { const w = createWorld(getStage(id), { rng: createRng(3) }); for (const p of w.pucks.filter((q) => q.owner === 'npc' && q.unit !== 'bomb')) for (let a = 0.3; a < 2.9; a += 0.26) {
      if (!solidFirst(w, p, a, 1)) continue
      const shot = { puckId: p.id, vx: Math.cos(a) * MAX_LAUNCH_SPEED, vy: Math.sin(a) * MAX_LAUNCH_SPEED }, look = (s: { vx: number; vy: number }) => evaluateCandidate(w, 'npc', { puckId: p.id, angle: Math.atan2(s.vy, s.vx), power: Math.hypot(s.vx, s.vy) / MAX_LAUNCH_SPEED, key: '' })
      const e = look(shot), got = mindWalls(w, 'npc', shot)
      if (e.shooterLost && e.theirLost <= e.ownLost) { deadly++; const now = look(got); if (!now.shooterLost || now.theirLost > now.ownLost) saved++ } else expect(got).toBe(shot)
    } }
    expect(deadly).toBeGreaterThan(10); expect(saved / deadly).toBeGreaterThan(0.7) // 74 %; the rest stand too near the edge and aim again (RE_AIMS)
  })
  it('leaves a board without solids exactly as it was', () => {
    const w = createWorld(getStage('w1-1'), { rng: createRng(1) }), p = w.pucks.find((q) => q.owner === 'npc')!, shot = { puckId: p.id, vx: 0, vy: -MAX_LAUNCH_SPEED }
    expect(solidFirst(w, p, -1.57, 1)).toBe(false); expect(mindWalls(w, 'npc', shot)).toBe(shot)
  })
})

// Owner 27 Dec 2026: "never miss his target if 2+ units behind the player", a minimal error at two, none beyond.
describe('an egg that has fallen behind never misses', () => {
  const wild = { aimError: 0.85, fullPower: 0.95, nearMiss: true }
  const board = (npc: number, player: number, seed: number) => {
    const rng = createRng(seed), taken: UnitSpawn[] = []
    const spots = (n: number, y0: number) => { const out: UnitSpawn[] = []; while (out.length < n) { const u = { x: 0.6 + rng() * 6.8, y: y0 + rng() * 2.4 }; if ([...taken, ...out].every((o) => Math.hypot(o.x - u.x, o.y - u.y) > 0.9)) out.push(u) } taken.push(...out); return out }
    // equal at the start (what a stage gives the player is no arrears), then pieces of the egg's are gone
    const w = createWorld({ ...classicStage(8), id: `behind-${seed}`, formation: { npc: spots(player, 0.5), player: spots(player, 5) } }, { rng })
    w.pucks.filter((p) => p.owner === 'npc').slice(npc).forEach((p) => { p.alive = false })
    return w
  }
  const hitRate = (npc: number, player: number, style = NPC_STYLES.easy) => {
    let hits = 0; const n = 25
    for (let seed = 1; seed <= n; seed++) {
      const w = board(npc, player, seed), brain = plannerBrain(wild, style)
      brain.begin(w, 'npc', 1); const s = brain.decide(w, 'npc', 1)!
      if ((evaluateCandidate(w, 'npc', { puckId: s.puckId, angle: Math.atan2(s.vy, s.vx), power: Math.hypot(s.vx, s.vy) / MAX_LAUNCH_SPEED, key: '' }).foeHits ?? 0) > 0) hits++
    }
    return hits / n
  }
  it('from two behind on every shot hits, however loose the stage, the losing run and Easy make it', () => {
    expect(NEVER_MISS_AT).toBe(2)
    expect(hitRate(4, 6)).toBe(1)
    expect(hitRate(2, 6)).toBe(1)
    expect(hitRate(1, 4)).toBe(1)
  })
  it('one behind it still misses as loosely as it is told to', () => { expect(hitRate(5, 6)).toBeLessThan(0.9) })
  it('a boss that starts with fewer pieces is not behind yet', () => {
    const w = createWorld(getStage('w1-5'), { rng: createRng(1) })
    expect(behindBy(w, 'npc')).toBe(0)
    w.pucks.filter((p) => p.owner === 'npc' && p.unit !== 'boss').slice(0, 2).forEach((p) => { p.alive = false })
    expect(behindBy(w, 'npc')).toBe(2)
  })
  it('on a turning arm\'s board a piece the arm pushes is no hit', () => {
    const w = createWorld(getStage('w2-5'), { rng: createRng(1) }); (w.mechanics.find((m) => m.def.id === 'arm')!.state as { angle: number }).angle = 1.3 // (level it shuts every lane)
    const hit = candidateShots(w, 'npc', createRng(1)).find((c) => (evaluateCandidate(w, 'npc', c).foeHits ?? 0) > 0)
    expect(hit).toBeDefined()
    // every piece said to move by itself from the start: none of them counts as hit
    expect(evaluateCandidate(w, 'npc', hit!, new Map(w.pucks.map((q) => [q.id, 0]))).foeHits).toBe(0)
  })
  it('the wider search stays small enough for the think pause', () => {
    for (const id of ['w2-1', 'w1-3', 'w3-5', 'w6-3']) expect(seekShots(createWorld(getStage(id), { rng: createRng(2) }), 'npc').length, id).toBeLessThanOrEqual(SEEK_MAX)
  })
})
