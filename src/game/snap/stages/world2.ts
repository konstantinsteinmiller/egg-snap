// World 2 "Workshop": stages 6-10 (#worlds-2..6). Each brings one new idea,
// named by its "New!" card. Same targets as world 1 (`pnpm balance w2-N`):
// a full-power shot at the nearest puck must lose (< 25 %), a deliberate
// player must win (> 60 %), both openers counted (#base-20).
import type { StageDef, UnitSpawn } from './types'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))

/** Stage 6 "Crates": wooden crates block the lanes and break after two hits. */
export const crates: StageDef = {
  id: 'w2-1',
  world: 2,
  index: 6,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.9, 5.1], 1.8)]
  },
  mechanics: [{ id: 'crates', params: { crates: [[1.7, 4, 1.3, 0.8], [4, 4, 1.3, 0.8], [6.3, 4, 1.3, 0.8], [2.9, 3.0, 0.8, 0.8], [5.1, 3.0, 0.8, 0.8]] } }],
  ai: { level: 2, profile: 'planner' },
  opener: 'player',
  newIdea: 'w2_1',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 7 "Loose Screws": holes in the middle swallow any puck that rolls over them. */
export const looseScrews: StageDef = {
  id: 'w2-2',
  world: 2,
  index: 7,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.9, 5.1], 1.8)]
  },
  mechanics: [{ id: 'holes', params: { holes: [[1.7, 4, 0.5], [4, 4, 0.5], [6.3, 4, 0.5], [2.9, 3.0, 0.42], [5.1, 3.0, 0.42]] } }],
  ai: { level: 2, profile: 'planner' },
  opener: 'player',
  newIdea: 'w2_2',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 8 "V-Formation": staggered ranks shelter each other; light pucks fly far.
 *  Both sides stand in a V, a light puck in each middle rank and one behind
 *  the point; the crate (stage 6) closes the straight lane between the points. */
const V: UnitSpawn[] = [
  { x: 4, y: 2.9 }, ...row([3.3, 4.7], 2.2), ...row([2.6, 5.4], 1.5, 'light'), ...row([1.9, 6.1], 0.8), { x: 4, y: 1.6, unit: 'light' }
]
export const vFormation: StageDef = {
  id: 'w2-3',
  world: 2,
  index: 8,
  units: 8,
  formation: {
    player: V.map((u) => ({ ...u, x: 8 - u.x, y: 8 - u.y })),
    npc: V
  },
  mechanics: [{ id: 'crates', params: { crates: [[4, 4, 1.1, 0.7]] } }],
  ai: { level: 2, profile: 'planner' },
  opener: 'player',
  newIdea: 'w2_3',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 9 "Conveyor": belts carry resting pucks towards the edge every turn.
 *  Each side's front rank starts on a belt: move it, or lose it. */
export const conveyor: StageDef = {
  id: 'w2-4',
  world: 2,
  index: 9,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.0, 4.0, 6.0], 5.7)],
    // Offset from the player's belt rank, so no lane is a straight line.
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([1.4, 4.0, 6.6], 2.3)]
  },
  // The upper belt runs right, the lower one left; both run off the board.
  mechanics: [{ id: 'conveyor', params: { belts: [[0, 2.3, 8, 2.3], [8, 5.7, 0, 5.7]], width: 1 } }],
  ai: { level: 2, profile: 'planner' },
  opener: 'player',
  newIdea: 'w2_4',
  stars: { pucksLeft: 4, shots: 3 }
}

/** Stage 10 "Clank" (boss): a steel arm on a hub turns 45° every turn and sweeps the board. */
export const clank: StageDef = {
  id: 'w2-5',
  world: 2,
  index: 10,
  units: 8,
  formation: {
    player: [...row([0.9, 2.0, 3.1, 4.9, 6.0, 7.1], 7.3), ...row([2.5, 5.5], 6.2)],
    npc: [...row([0.9, 2.0, 3.1, 4.9, 6.0, 7.1], 0.7), ...row([2.5, 5.5], 1.8)]
  },
  mechanics: [{ id: 'arm', params: { pivot: [4, 4], reach: 2.7, angle: 0 } }],
  ai: { level: 2, profile: 'planner' },
  opener: 'player',
  newIdea: 'w2_5',
  stars: { pucksLeft: 4, shots: 4 }
}

export const WORLD2_STAGES: StageDef[] = [crates, looseScrews, vFormation, conveyor, clank]
