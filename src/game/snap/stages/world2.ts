// World 2 "Workshop": stages 6-10 (#worlds-2..6). Each brings one new idea,
// named by its "New!" card. Same targets as world 1 (`pnpm balance w2-N`):
// a full-power shot at the nearest puck must lose (< 25 %), a deliberate
// player must win (> 60 %), both openers counted (#base-20).
//
// Since 28 Dec 2026 (owner, roadmap #lineups) no two line-ups of the campaign's first ten stages are alike, neither the
// rival's nor the player's, and what used to stand as a barrier between the two has moved: crates and steel rails stand
// at the board's edge and catch eggs, the middle is open. Who brings which line-up: setup.ts.
//
// Each stage is a place of its own too (roadmap #tables): the harbour, mini golf, the football pitch, the checkout,
// Clank's works. Four of them only give the stage's old rule a home; the football pitch has a new one (mechanics/goal.ts).
import { railAt } from '../mechanics/walls'
import type { StageDef, UnitSpawn } from './types'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))

/** Stage 6 "Harbour": cargo stands at the board's edge like a fence. They stop an egg twice, then they burst and the
 *  edge behind them is open: break the rival's, keep your own. One stands loose in the middle.
 *  The rival's nine form a horseshoe with one in the middle (a bomb there: a full shot at it won 31 % by itself); the player's two threes and a bomb stand like two trucks at a gate. */
export const crates: StageDef = {
  id: 'w2-1',
  world: 2,
  index: 6,
  units: 8,
  place: 'harbour',
  formation: {
    player: [...row([1.2, 2.3], 7.2), { x: 1.75, y: 6.25 }, ...row([5.7, 6.8], 7.2), { x: 6.25, y: 6.25 }, ...row([3.5, 4.5], 6.7), { x: 4, y: 5.6, unit: 'bomb' }],
    npc: [{ x: 4, y: 1.7 }, ...row([2.2, 5.8], 2.4), ...row([2.0, 6.0], 1.45), ...row([2.55, 5.45], 0.65), ...row([3.5, 4.5], 0.6)]
  },
  mechanics: [{ id: 'crates', params: { crates: [[1.1, -0.02, 1.3, 0.56], [6.9, -0.02, 1.2, 0.56], [-0.02, 2.0, 0.56, 1.3], [8.02, 5.9, 0.56, 1.3], [2.9, 8.02, 1.3, 0.56], [5.35, 4.15, 0.9, 0.8]] } }],
  ai: { level: 2.4, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w2_1',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 7 "Mini Golf": holes swallow any puck that rolls over them, two of them right beside the rival. Its eight
 *  stand as the slot of a cross-head screw; the player's climb two flights of stairs. */
export const looseScrews: StageDef = {
  id: 'w2-2',
  world: 2,
  index: 7,
  units: 8,
  place: 'golf',
  formation: {
    player: [{ x: 0.9, y: 7.4 }, { x: 1.8, y: 6.9 }, { x: 2.7, y: 6.4 }, { x: 3.6, y: 5.9 }, { x: 4.5, y: 7.4 }, { x: 5.4, y: 6.9 }, { x: 6.3, y: 6.4 }, { x: 7.2, y: 5.9 }],
    npc: [...[0.5, 1.4, 2.3, 3.2].map((y) => ({ x: 4, y })), ...row([2.2, 3.1, 4.9, 5.8], 1.4)]
  },
  mechanics: [
    { id: 'holes', params: { holes: [[1.7, 4.3, 0.5], [6.1, 4.2, 0.5], [2.4, 2.7, 0.42], [6.9, 1.9, 0.42]], look: 'cup' }, scatter: { key: 'holes', amount: 0.22 } },
    { id: 'rails', params: { segments: [railAt('top', 1.6, 4.4), railAt('left', 5.4, 7.7), railAt('bottom', 5.2, 7)], look: 'timber' } }
  ],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w2_2',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 8 "Kick-Off": half a football pitch with one goal, right behind the rival. An egg of its own in there counts
 *  double: another one is shown the red card. Its eight come forward in a V and shelter each other, the keeper on the
 *  line and a light puck in each middle rank; light pucks fly far. The player's stand as a slingshot. */
const V: UnitSpawn[] = [
  { x: 4, y: 2.9 }, ...row([3.3, 4.7], 2.2), ...row([2.6, 5.4], 1.5, 'light'), ...row([1.9, 6.1], 0.8), { x: 4, y: 0.8, unit: 'light' }
]
export const vFormation: StageDef = {
  id: 'w2-3',
  world: 2,
  index: 8,
  units: 8,
  place: 'pitch',
  formation: {
    player: [{ x: 4, y: 7.45 }, { x: 4, y: 6.5 }, ...row([3.2, 4.8], 5.85), ...row([2.4, 5.6], 5.15), ...row([1.5, 6.5], 7.2, 'light')],
    npc: V
  },
  mechanics: [
    { id: 'goal', params: { from: 2.7, to: 5.3 } },
    { id: 'rails', params: { segments: [railAt('top', 1.1, 2.7), railAt('top', 5.3, 7.4), railAt('left', 1.2, 2.9), railAt('bottom', 0.6, 2.9)], look: 'hoarding' } }
  ],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w2_3',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Stage 9 "Checkout": belts carry resting pucks towards the edge every turn. The rival's come as a delivery: four on
 *  the belt, two pairs behind it, and a bomb that missed its stop; the player's stand as three parcels, two more on
 *  their belt: move them, or lose them. */
export const conveyor: StageDef = {
  id: 'w2-4',
  world: 2,
  index: 9,
  units: 8,
  place: 'checkout',
  formation: {
    player: [...row([1.3, 4, 6.7], 7.5), ...row([1.3, 4, 6.7], 6.65), ...row([2.7, 5.4], 5.7), { x: 0.5, y: 4.6, unit: 'bomb' }],
    npc: [...row([1.0, 1.9, 5.7, 6.6], 0.7), ...row([1.3, 2.9, 4.5, 6.1], 2.3), { x: 7.5, y: 3.4, unit: 'bomb' }]
  },
  // The upper belt runs right, the lower one left; both run off the board: no rail ever stands at their ends.
  mechanics: [
    { id: 'conveyor', params: { belts: [[0, 2.3, 8, 2.3], [8, 5.7, 0, 5.7]], width: 1 } },
    { id: 'rails', params: { segments: [railAt('top', 0.8, 3.2), railAt('right', 6.4, 7.8), railAt('bottom', 2.8, 5.2)], look: 'divider' } }
  ],
  ai: { level: 2, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w2_4',
  stars: { pucksLeft: 4, shots: 3 }
}

/** Stage 10 "Clank" (boss): a steel arm on a hub turns without a pause (owner 27 Dec 2026) and sweeps the board. The
 *  rival's eight stand as an H girder, the player's in a bow just outside the arm's reach. Two of
 *  the four rails stand behind the rival: its columns fell in threes to any full shot without them (53 % for one that
 *  only shoots hard). */
export const clank: StageDef = {
  id: 'w2-5',
  world: 2,
  index: 10,
  units: 8,
  place: 'forge',
  formation: {
    player: [...row([0.8, 7.2], 5.8), ...row([1.4, 6.6], 6.65), ...row([2.35, 5.65], 7.2), ...row([3.45, 4.55], 7.45)],
    npc: [...[0.5, 1.4, 2.3].flatMap((y) => row([2.3, 5.7], y)), ...row([3.4, 4.6], 1.4)]
  },
  mechanics: [
    { id: 'arm', params: { pivot: [4, 4], reach: 2.7, angle: 0 } },
    { id: 'rails', params: { segments: [railAt('top', 2.2, 4.4), railAt('top', 5.2, 7.2), railAt('left', 0.6, 2.4), railAt('right', 5.2, 6.6)], look: 'steel' } }
  ],
  ai: { level: 2.2, profile: 'planner', specials: { bomb: 1 } },
  opener: 'player',
  newIdea: 'w2_5',
  stars: { pucksLeft: 4, shots: 4 }
}

export const WORLD2_STAGES: StageDef[] = [crates, looseScrews, vFormation, conveyor, clank]
