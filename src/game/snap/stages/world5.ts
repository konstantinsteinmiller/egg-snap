// World 5 "Magnet Lab": stages 21-25 (#worlds-19..24). The NPC keeps its
// special pucks (#worlds-7). Same targets as worlds 1-4 (`pnpm balance w5-N`):
// a full-power shot at the nearest puck must lose (< 25 %), a deliberate
// player must win (> 60 %), both openers.
import type { StageDef, UnitSpawn } from './types'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))

/** Stage 21 "Attract": magnet posts pull a passing puck in and hold it. */
export const attract: StageDef = {
  id: 'w5-1',
  world: 5,
  index: 21,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.3, 5.7], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.3, 5.7], 1.8)]
  },
  mechanics: [{ id: 'magnets', params: { posts: [[2.4, 3.4, 1], [5.6, 3.4, 1]] } }],
  ai: { level: 1.6, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w5_1',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 22 "Repel": repulsor posts push moving pucks away and bounce them hard. */
export const repel: StageDef = {
  id: 'w5-2',
  world: 5,
  index: 22,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), { x: 2.3, y: 6.2 }, { x: 5.7, y: 6.2 }, { x: 0.55, y: 5.9, unit: 'bomb' }],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), { x: 2.3, y: 1.8 }, { x: 5.7, y: 1.8 }, { x: 7.45, y: 2.1, unit: 'bomb' }]
  },
  mechanics: [{ id: 'magnets', params: { posts: [[2.2, 3.7, -1], [5.8, 3.7, -1], [4, 2.6, -1]] } }],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w5_2',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 23 "Polarity": a moving magnet puck drags its neighbours with it. */
export const polarity: StageDef = {
  id: 'w5-3',
  world: 5,
  index: 23,
  units: 8,
  formation: {
    player: [...row([1.3, 3.3, 4.7, 6.7], 7.2), ...row([2.3, 5.7], 7.2, 'magnet'), ...row([2.3, 5.7], 6.2)],
    npc: [...row([1.3, 3.3, 4.7, 6.7], 0.8), ...row([2.3, 5.7], 0.8, 'magnet'), ...row([2.3, 5.7], 1.8)]
  },
  mechanics: [{ id: 'magnets', params: {} }],
  ai: { level: 2.5, profile: 'planner', specials: { orbit: 1 } },
  opener: 'player',
  newIdea: 'w5_3',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 24 "Trapdoors": a puck rolling onto a switch plate swaps which gates stand. */
export const trapdoors: StageDef = {
  id: 'w5-4',
  world: 5,
  index: 24,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.3, 5.7], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.3, 5.7], 1.8)]
  },
  mechanics: [
    {
      id: 'plates',
      params: {
        plates: [[4, 5.3], [4, 2.7]],
        gates: [[0.7, 4, 2.3, 4, 0], [5.7, 4, 7.3, 4, 0], [3.2, 4, 4.8, 4, 1]]
      }
    },
    { id: 'walls', params: { segments: [[2.3, 4, 3.2, 4], [4.8, 4, 5.7, 4]] } }
  ],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w5_4',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 25 "Dr. Ohm" (boss): every magnet flips after each turn; he is one too. */
export const drOhm: StageDef = {
  id: 'w5-5',
  world: 5,
  index: 25,
  units: 8,
  formation: {
    player: [...row([0.9, 2.0, 3.1, 4.9, 6.0, 7.1], 7.3), ...row([2.5, 5.5], 6.2)],
    npc: [{ x: 4, y: 1.3, unit: 'ohm' }, ...row([1.0, 2.2, 5.8, 7.0], 0.8), ...row([2.4, 5.6], 2.1)]
  },
  mechanics: [{ id: 'magnets', params: { posts: [[2.4, 4.2, 1], [5.6, 4.2, -1]], flip: true } }],
  ai: { level: 1.4, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w5_5',
  stars: { pucksLeft: 4, shots: 5 }
}

export const WORLD5_STAGES: StageDef[] = [attract, repel, polarity, trapdoors, drOhm]
