// @vitest-environment node
// The simulation-based NPC (#base-6): it never self-kills on purpose while a
// safe shot exists, its openers vary and never repeat back to back, and its
// work is spread over the think pause.
import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_LAUNCH_SPEED } from '@/game/snap/physics'
import { classicStage, getStage } from '@/game/snap/stages'
import type { StageDef, UnitSpawn } from '@/game/snap/stages'
import { createRng } from '@/game/snap/sim/rng'
import type { Rng } from '@/game/snap/sim/rng'
import { createWorld } from '@/game/snap/sim/world'
import { FIXED_DT, NPC_THINK_S, SnapMatch } from '@/game/snap/sim/match'
import {
  CANDIDATES_PER_STEP, __lastOpenerKey, __resetOpenerMemory, candidateShots, choosePlan, evaluateCandidate, mindWalls, plannerBrain, solidFirst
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
