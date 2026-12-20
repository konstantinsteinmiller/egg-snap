// World 4 "Candy Factory": stages 16-20 (#worlds-13..18). The NPC keeps its
// special pucks (#worlds-7). Same targets as worlds 1-3 (`pnpm balance w4-N`):
// a full-power shot at the nearest puck must lose (< 25 %), a deliberate
// player must win (> 60 %), both openers.
import type { StageDef, UnitSpawn } from './types'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))

/** Stage 16 "Gumdrops": jelly drops stop a puck dead, a striker included. */
export const gumdrops: StageDef = {
  id: 'w4-1',
  world: 4,
  index: 16,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.3, 5.7], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.3, 5.7], 1.8)]
  },
  // World 2's crates return: two small ones, mirrored.
  mechanics: [
    { id: 'gum', params: { drops: [[2.3, 4, 0.55], [5.7, 4, 0.55], [4, 3.1, 0.45], [4, 4.9, 0.45]] }, scatter: { key: 'drops', amount: 0.2 } },
    { id: 'crates', params: { crates: [[0.9, 3.4, 0.8, 0.8], [7.1, 4.6, 0.8, 0.8]] } }
  ],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w4_1',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 17 "Jawbreakers": hit one hard and it breaks into two small pucks. */
export const jawbreakers: StageDef = {
  id: 'w4-2',
  world: 4,
  index: 17,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.6, 5.4], 6.1, 'splitter')],
    npc: [...row([1.4, 3.1, 4.9, 6.6], 1.9, 'splitter'), ...row([2.3, 4, 5.7], 0.7)]
  },
  ai: { level: 1.8, profile: 'planner', specials: { bomb: 1 } },
  opener: 'player',
  newIdea: 'w4_2',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 18 "Wormholes": in at one swirl, out at its twin. */
export const wormholes: StageDef = {
  id: 'w4-3',
  world: 4,
  index: 18,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.9, 5.1], 1.8)]
  },
  mechanics: [
    { id: 'portals', params: { pairs: [[1.2, 4.6, 6.8, 2.6], [6.8, 5.4, 1.2, 3.4]] } },
    { id: 'walls', params: { segments: [[3.1, 4, 4.9, 4]] } }
  ],
  ai: { level: 1.4, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w4_3',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 19 "Fizz": soda lanes bend a moving puck with their flow; aim upstream. */
export const fizz: StageDef = {
  id: 'w4-4',
  world: 4,
  index: 19,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), { x: 2.3, y: 6.2 }, { x: 5.7, y: 6.2 }, { x: 0.55, y: 5.9, unit: 'bomb' }],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), { x: 2.3, y: 1.8 }, { x: 5.7, y: 1.8 }, { x: 7.45, y: 2.1, unit: 'bomb' }]
  },
  mechanics: [{ id: 'wind', params: { lanes: [[4, 3.2, 8, 1.1, 6, 0], [4, 4.8, 8, 1.1, -6, 0]] } }],
  ai: { level: 2, profile: 'planner', specials: { orbit: 1 } },
  opener: 'player',
  newIdea: 'w4_4',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 20 "King Gummy" (boss): every 3 turns he pops out a minion; knock him off to stop it. */
export const kingGummy: StageDef = {
  id: 'w4-5',
  world: 4,
  index: 20,
  units: 8,
  formation: {
    player: [...row([0.9, 2.0, 3.1, 4.9, 6.0, 7.1], 7.3), ...row([2.5, 5.5], 6.2)],
    npc: [{ x: 4, y: 1.3, unit: 'king' }, ...row([1.0, 2.2, 5.8, 7.0], 0.8), ...row([2.4, 5.6], 2.1)]
  },
  mechanics: [
    { id: 'spawner', params: { every: 3, max: 2 } },
    { id: 'gum', params: { drops: [[1.7, 4, 0.45], [6.3, 4, 0.45]] } }
  ],
  ai: { level: 2.6, profile: 'planner', specials: { bomb: 1 } },
  opener: 'player',
  newIdea: 'w4_5',
  stars: { pucksLeft: 4, shots: 5 }
}

export const WORLD4_STAGES: StageDef[] = [gumdrops, jawbreakers, wormholes, fizz, kingGummy]
