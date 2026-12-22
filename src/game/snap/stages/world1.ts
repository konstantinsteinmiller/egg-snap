// World 1 "Toy Table": stages 1-5 (#base-24..28). Each brings one new idea,
// named by its "New!" card (#base-29). Layouts are balance-tested
// (`pnpm balance w1-N`): from stage 3 a full-power shot at the nearest puck
// must lose (< 25 %), a deliberate player must win (> 60 %).
import type { StageDef, UnitSpawn } from './types'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))

/** Stage 1 "First Flick": 5 against 5, the enemy close to the far edge. */
export const firstFlick: StageDef = {
  id: 'w1-1',
  world: 1,
  index: 1,
  units: 8,
  formation: {
    player: row([1.6, 2.8, 4, 5.2, 6.4], 7.1),
    npc: row([1.6, 2.8, 4, 5.2, 6.4], 0.75)
  },
  ai: { level: 1, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_1',
  stars: { pucksLeft: 3, shots: 2 }
}

/** Stage 2 "Short Fuse": the player's bomb; the enemy stands in tight groups. */
export const shortFuse: StageDef = {
  id: 'w1-2',
  world: 1,
  index: 2,
  units: 8,
  formation: {
    player: [...row([1.2, 2.6, 5.4, 6.8], 7.3), { x: 4, y: 6.6, unit: 'bomb' }, { x: 4, y: 7.6 }],
    npc: [
      { x: 1.9, y: 0.8 }, { x: 2.9, y: 0.8 }, { x: 2.4, y: 1.7 },
      { x: 5.1, y: 0.8 }, { x: 6.1, y: 0.8 }, { x: 5.6, y: 1.7 }
    ]
  },
  ai: { level: 1, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_2',
  stars: { pucksLeft: 3, shots: 2 }
}

/** Stage 3 "The Divider": two walls block the straight lanes; bank around them. */
export const theDivider: StageDef = {
  id: 'w1-3',
  world: 1,
  index: 3,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2)],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), ...row([2.9, 5.1], 1.8)]
  },
  // Each wall turns by its own −10° to 23° every match (owner 22 Dec 2026: two level bars were dull).
  mechanics: [{ id: 'walls', params: { segments: [[1.2, 4, 3.1, 4], [4.9, 4, 6.8, 4]] }, turn: { key: 'segments', minDeg: -10, maxDeg: 23 } }],
  ai: { level: 2, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_3',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 4 "Pinball Corner": rubber bumpers throw pucks back faster. */
export const pinballCorner: StageDef = {
  id: 'w1-4',
  world: 1,
  index: 4,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), { x: 2.9, y: 6.2 }, { x: 5.1, y: 6.2 }, { x: 0.55, y: 5.9, unit: 'bomb' }],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), { x: 2.9, y: 1.8 }, { x: 5.1, y: 1.8 }, { x: 7.45, y: 2.1, unit: 'bomb' }]
  },
  // Posts sit in the straight lanes: a full-power shot straight up comes back faster.
  // Stage 2's bomb comes back, one per side (owner 2026-12-20). The centre post
  // in front of the egg's lines is gone (owner 21 Dec 2026): four posts.
  mechanics: [{ id: 'bumpers', params: { posts: [[2.9, 4], [5.1, 4], [1.2, 3.4], [6.8, 3.4]] }, scatter: { key: 'posts', amount: 0.25 } }],
  ai: { level: 2, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_4',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 5 "Big Yolk" (boss): one huge, heavy egg that takes several hits. */
export const bigYolk: StageDef = {
  id: 'w1-5',
  world: 1,
  index: 5,
  units: 8,
  formation: {
    player: [...row([0.9, 2.0, 3.1, 4.9, 6.0, 7.1], 7.3), ...row([2.5, 5.5], 6.2)],
    // The egg stands forward: hit it head-on at full power and the striker
    // bounces straight back off your own edge; glancing hits walk it out.
    // Its three guards shelter behind it.
    npc: [{ x: 4, y: 2.8, unit: 'heavy' }, ...row([3.0, 5.0], 1.8), { x: 4, y: 1.0 }]
  },
  ai: { level: 1, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w1_5',
  stars: { pucksLeft: 4, shots: 5 }
}

export const WORLD1_STAGES: StageDef[] = [firstFlick, shortFuse, theDivider, pinballCorner, bigYolk]
