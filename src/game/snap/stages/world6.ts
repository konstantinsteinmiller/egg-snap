// World 6 "The Masters' Table": stages 26-30 (#worlds-25..30). The board
// itself changes shape: cut-out corners, two islands, a board that shrinks,
// a mirror of the player's own specials, and the Grandmaster, who re-arranges
// the board in three phases with ideas from worlds 1-5. Same targets as
// worlds 1-5 (`pnpm balance w6-N`): a full-power shot at the nearest puck must
// lose (< 25 %), a deliberate player must win (> 60 %), both openers.
import type { StageDef, UnitSpawn } from './types'
import type { VoidRect } from '../mechanics/voids'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))
/** How far a void reaches past the board (over the frame band, so the edge rule and the void agree). */
const OUT = 0.6

/** Stage 26 "Cross Board": the four corners are gone, a plus-shaped board. */
export const CROSS_CORNER = 2.0
export const crossBoard: StageDef = {
  id: 'w6-1',
  world: 6,
  index: 26,
  units: 8,
  formation: {
    player: [...row([3.0, 4, 5.0], 7.1), ...row([3.5, 4.5], 6.0), { x: 1.3, y: 4.9 }, { x: 6.7, y: 4.9 }],
    npc: [...row([3.0, 5.0], 0.9), ...row([3.5, 4.5], 2.0), { x: 1.3, y: 3.1 }, { x: 6.7, y: 3.1 }]
  },
  mechanics: [{
    id: 'voids',
    params: {
      rects: [
        [-OUT, -OUT, CROSS_CORNER, CROSS_CORNER], [8 - CROSS_CORNER, -OUT, 8 + OUT, CROSS_CORNER],
        [-OUT, 8 - CROSS_CORNER, CROSS_CORNER, 8 + OUT], [8 - CROSS_CORNER, 8 - CROSS_CORNER, 8 + OUT, 8 + OUT]
      ] satisfies VoidRect[]
    }
  }],
  ai: { level: 1.3, profile: 'planner', specials: { bomb: 1 } },
  opener: 'player',
  newIdea: 'w6_1',
  stars: { pucksLeft: 4, shots: 4 }
}

/** Stage 27 "Island Hop": two islands, a gap down the middle, one plank bridge. */
export const GAP: [number, number] = [3.4, 4.6]
export const BRIDGE: [number, number] = [3.4, 4.6]
export const islandHop: StageDef = {
  id: 'w6-2',
  world: 6,
  index: 27,
  units: 8,
  formation: {
    player: [...row([0.9, 1.9, 2.9], 7.3), ...row([5.1, 6.1, 7.1], 7.3), { x: 1.9, y: 6.2 }, { x: 6.1, y: 6.2 }],
    npc: [...row([0.9, 1.9, 2.9], 0.7), ...row([5.1, 6.1, 7.1], 0.7), { x: 1.9, y: 1.8 }]
  },
  mechanics: [{
    id: 'voids',
    params: { rects: [[GAP[0], -OUT, GAP[1], BRIDGE[0]], [GAP[0], BRIDGE[1], GAP[1], 8 + OUT]] satisfies VoidRect[] }
  }],
  ai: { level: 1.6, profile: 'planner', specials: { bomb: 1 } },
  opener: 'player',
  newIdea: 'w6_2',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 28 "Shrinking Board": every 4 turns the outer ring of tiles falls away (twice). */
export const SHRINK = { every: 4, steps: 2, width: 1 }
export const shrinkingBoard: StageDef = {
  id: 'w6-3',
  world: 6,
  index: 28,
  units: 8,
  formation: {
    // Everyone starts inside the first ring: a ring takes only what was knocked out to it.
    player: [...row([1.6, 2.8, 4, 5.2, 6.4], 6.5), ...row([2.4, 4, 5.6], 5.5)],
    npc: [...row([1.6, 2.8, 4, 5.2, 6.4], 1.5), ...row([2.4, 4, 5.6], 2.5)]
  },
  mechanics: [{ id: 'voids', params: { shrink: SHRINK } }],
  ai: { level: 1.2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w6_3',
  stars: { pucksLeft: 4, shots: 5 }
}

/** Stage 29 "Mirror Match": the egg carries the specials you own (two of each at most),
 *  and each side keeps a pair of bombs on one flank, behind a wall, close
 *  enough that one sets off the other (turned through the centre: opposite flanks). */
export const mirrorMatch: StageDef = {
  id: 'w6-4',
  world: 6,
  index: 29,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2), ...row([0.6, 1.5], 5.6, 'bomb')],
    npc: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 0.7), { x: 5.1, y: 1.8 }, ...row([6.5, 7.4], 2.4, 'bomb')]
  },
  mechanics: [{ id: 'walls', params: { segments: [[0.9, 4, 2.7, 4], [5.3, 4, 7.1, 4]] } }],
  ai: { level: 1.2, profile: 'planner', specials: { bomb: 1, glue: 1 }, mirror: { cap: 2 } },
  opener: 'player',
  newIdea: 'w6_4',
  stars: { pucksLeft: 5, shots: 4 }
}

/** Stage 30 "The Grandmaster" (boss): three phases, each a board from an earlier world. */
export const grandmaster: StageDef = {
  id: 'w6-5',
  world: 6,
  index: 30,
  units: 8,
  formation: {
    player: [...row([0.9, 2.0, 3.1, 4.9, 6.0, 7.1], 7.3), ...row([2.5, 5.5], 6.2)],
    npc: [{ x: 4, y: 1.3, unit: 'master' }, ...row([1.0, 2.2, 5.8, 7.0], 0.8), ...row([2.4, 5.6], 2.1)]
  },
  mechanics: [{
    id: 'grandmaster',
    params: {
      at: [2, 4],
      phases: [
        // I: the toy table's bumpers (world 1)
        { mechanics: [{ id: 'bumpers', params: { posts: [[2.4, 4.1], [5.6, 4.1], [4, 3.3]] } }] },
        // II: the frozen pond with the candy factory's wind (worlds 3, 4)
        { mechanics: [
          { id: 'ice', params: { patches: [[4, 4.2, 6.4, 1.8]] } },
          { id: 'wind', params: { lanes: [[4, 3.0, 8, 1, 5, 0]] } }
        ] },
        // III: the magnet lab with gum (worlds 4, 5)
        { mechanics: [
          { id: 'magnets', params: { posts: [[2.3, 4.2, 1], [5.7, 4.2, -1]] } },
          { id: 'gum', params: { drops: [[4, 4.6, 0.5]] } }
        ] }
      ]
    }
  }],
  ai: { level: 1.6, profile: 'planner', specials: { bomb: 1, glue: 1 } },
  opener: 'player',
  newIdea: 'w6_5',
  stars: { pucksLeft: 4, shots: 6 }
}

export const WORLD6_STAGES: StageDef[] = [crossBoard, islandHop, shrinkingBoard, mirrorMatch, grandmaster]
