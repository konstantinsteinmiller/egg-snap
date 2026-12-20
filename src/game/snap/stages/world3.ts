// World 3 "Frozen Pond": stages 11-15 (#worlds-7..12). From here on the NPC
// carries special pucks (`ai.specials`) and fires one when it beats its best
// plain shot, shown on the puck before it launches (#worlds-7). Same targets
// as worlds 1-2 (`pnpm balance w3-N`): a full-power shot at the nearest puck
// must lose (< 25 %), a deliberate player must win (> 60 %), both openers.
import type { StageDef, UnitSpawn } from './types'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))

/** Stage 11 "Black Ice": slick puddles carry a puck on and on, yours too. */
export const blackIce: StageDef = {
  id: 'w3-1',
  world: 3,
  index: 11,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.3, 5.7], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.3, 5.7], 1.8)]
  },
  mechanics: [{ id: 'ice', params: { patches: [[2.2, 4, 2.4, 3.2], [5.8, 4, 2.4, 3.2], [4, 4, 1.2, 1.2]] } }],
  ai: { level: 1.6, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w3_1',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 12 "Snowdrift": drifts swallow a shot's speed; find the clear lanes. */
export const snowdrift: StageDef = {
  id: 'w3-2',
  world: 3,
  index: 12,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.9, 5.1], 1.8)]
  },
  // World 1's bumpers return: two posts, mirrored.
  mechanics: [
    { id: 'snow', params: { patches: [[2.6, 3.3, 2.4, 0.9], [5.4, 4.7, 2.4, 0.9]] } },
    { id: 'bumpers', params: { posts: [[1.1, 4.7], [6.9, 3.3]] }, scatter: { key: 'posts', amount: 0.2 } }
  ],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w3_2',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 13 "Thin Ice": every crossing cracks a tile; the second one breaks it. */
const THIN: [number, number, number, number][] = []
for (const y of [3.5, 4.5]) for (const x of [1.5, 2.5, 3.5, 4.5, 5.5, 6.5]) THIN.push([x, y, 1, 1])
export const thinIce: StageDef = {
  id: 'w3-3',
  world: 3,
  index: 13,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), { x: 2.0, y: 6.1 }, { x: 4.0, y: 6.1 }, { x: 6.0, y: 6.1 }, { x: 0.55, y: 5.9, unit: 'bomb' }],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), { x: 2.0, y: 1.9 }, { x: 4.0, y: 1.9 }, { x: 6.0, y: 1.9 }, { x: 7.45, y: 2.1, unit: 'bomb' }]
  },
  mechanics: [{ id: 'thinIce', params: { tiles: THIN } }],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w3_3',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 14 "Freezer": frost pucks freeze whatever they touch for a turn. */
const FREEZER_NPC: UnitSpawn[] = [
  ...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.3, 5.7], 1.8), { x: 4, y: 1.9, unit: 'freezer' }
]
export const freezer: StageDef = {
  id: 'w3-4',
  world: 3,
  index: 14,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), { x: 4, y: 6.1, unit: 'freezer' }, ...row([2.3, 5.7], 6.2)],
    npc: FREEZER_NPC
  },
  mechanics: [{ id: 'ice', params: { patches: [[4, 4, 2.2, 1.4]] } }],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w3_4',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 15 "Frost Queen" (boss): an ice wall splits the board and grows back every 3 turns. */
const WALL: [number, number, number, number][] = [0.75, 2.05, 3.35, 4.65, 5.95, 7.25].map((x) => [x, 4, 1.25, 0.55])
export const frostQueen: StageDef = {
  id: 'w3-5',
  world: 3,
  index: 15,
  units: 8,
  formation: {
    player: [...row([0.9, 2.0, 3.1, 4.9, 6.0, 7.1], 7.3), ...row([2.5, 5.5], 6.2)],
    npc: [...row([0.9, 2.0, 3.1, 4.9, 6.0, 7.1], 0.7), ...row([2.5, 5.5], 1.8)]
  },
  mechanics: [{ id: 'iceWall', params: { blocks: WALL, hp: 1, every: 3 } }],
  ai: { level: 2, profile: 'planner', specials: { bomb: 1, orbit: 1 } },
  opener: 'player',
  newIdea: 'w3_5',
  stars: { pucksLeft: 4, shots: 4 }
}

export const WORLD3_STAGES: StageDef[] = [blackIce, snowdrift, thinIce, freezer, frostQueen]
