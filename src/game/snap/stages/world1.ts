// World 1 "Toy Table": stages 1-5 (#base-24..28). Each brings one new idea,
// named by its "New!" card (#base-29). Layouts are balance-tested
// (`pnpm balance w1-N`): from stage 3 a full-power shot at the nearest puck
// must lose (< 25 %), a deliberate player must win (> 60 %).
import type { StageDef, UnitSpawn } from './types'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))

/** Stage 1 "First Flick": 5 against 5, the enemy close to the far edge. The player's middle piece is a bomb (owner
 *  22 Dec 2026: the first shot can blow three of the egg's off at once, the surprise of the first seconds); a step
 *  ahead of the row (y 5.8: at 6.4 a wild beginner's own shots set it off, thrown-stage test 87 %), so a neighbour's
 *  shot does not touch it. The egg has none. */
export const firstFlick: StageDef = {
  id: 'w1-1',
  world: 1,
  index: 1,
  units: 8,
  formation: {
    player: [...row([1.6, 2.8, 5.2, 6.4], 7.1), { x: 4, y: 5.8, unit: 'bomb' }],
    npc: row([1.6, 2.8, 4, 5.2, 6.4], 0.75)
  },
  ai: { level: 1, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_1',
  stars: { pucksLeft: 3, shots: 2 }
}

/** Ten bowling pins, the tip towards the player: rows of four, three, two and one. */
const PINS: UnitSpawn[] = [4, 3, 2, 1].flatMap((n, i) => row(Array.from({ length: n }, (_, k) => 4 + (k - (n - 1) / 2) * 0.96), 0.8 + i * 0.84))

/** Stage 2 "Short Fuse": ten eggs stand like bowling pins, one of the back row a bomb, and the player's first shot is
 *  loaded with one of the two free Bomb Pucks (owner 27 Dec 2026: "more interesting than another row of eggs"; it was
 *  two groups of three against a row of six). The player's five stand in a bow, far apart, so the egg cannot take two
 *  or three at once (#rec-20), and carry no bomb unit of their own.
 *  Measured (scripts/balance/stage2-lineups.mjs, 60 matches each, two bombs): a rough aimer's first shot takes 7.8 of
 *  ten and 90 % win in about two shots; a fumbler wins 68 % (65 % before). With the bomb in the middle of the
 *  triangle the first shot took 9.7 and the match was over at once. */
export const shortFuse: StageDef = {
  id: 'w1-2',
  world: 1,
  index: 2,
  units: 8,
  formation: {
    player: [...row([1.4, 6.6], 6.6), ...row([2.7, 5.3], 7.1), { x: 4, y: 7.3 }],
    npc: PINS.map((p, i) => (i === 0 ? { ...p, unit: 'bomb' as const } : p))
  },
  ai: { level: 1, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_2',
  stars: { pucksLeft: 2, shots: 3 }
}

/** Stage 3 "The Divider": two walls block the straight lanes; bank around them. Ten eggs stand as in an egg box, two
 *  rows of five close to the far edge, the front middle one a bomb; the walls are the box's torn halves (roadmap #13:
 *  it was the third stage in a row with the same back row of six). 60 bot matches against the egg as tuned: a fumbler wins 30 %, a rough aimer
 *  35 % (25 and 40 % before); without the bomb 13 and 28 %: a tight block protects itself. */
export const theDivider: StageDef = {
  id: 'w1-3',
  world: 1,
  index: 3,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2)],
    npc: [...row([2.1, 3.05, 4, 4.95, 5.9], 0.45), ...row([2.1, 3.05], 1.35), { x: 4, y: 1.35, unit: 'bomb' }, ...row([4.95, 5.9], 1.35)]
  },
  // Each wall turns by its own −10° to 23° every match (owner 22 Dec 2026: two level bars were dull).
  mechanics: [{ id: 'walls', params: { segments: [[1.2, 4, 3.1, 4], [4.9, 4, 6.8, 4]], look: 'carton' }, turn: { key: 'segments', minDeg: -10, maxDeg: 23 } }],
  ai: { level: 2, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_3',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Nine in a diamond on its side, touching each other, as a rack leaves them. */
const RACK: UnitSpawn[] = [1, 2, 3, 2, 1].flatMap((n, i) => Array.from({ length: n }, (_, k) => ({ x: 4 + (i - 2) * 0.75, y: 1.54 + (k - (n - 1) / 2) * 0.84 })))

/** Stage 4 "Pinball Corner": rubber bumpers throw pucks back faster. The break shot (roadmap #13): nine eggs as a rack
 *  leaves them. Measured (scripts/balance/helper-lineups.mjs, 24 matches each): the mindless full-power shot at the
 *  nearest piece wins 13 %. With the diamond's tip to the player and a bomb at the far one it won 88 % (and still 42 %
 *  without the bomb): from stage 3 on that habit has to lose. */
export const pinballCorner: StageDef = {
  id: 'w1-4',
  world: 1,
  index: 4,
  units: 8,
  formation: {
    player: [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), { x: 2.9, y: 6.2 }, { x: 5.1, y: 6.2 }, { x: 0.55, y: 5.9, unit: 'bomb' }],
    npc: RACK
  },
  // Posts sit in the straight lanes: a full-power shot straight up comes back faster.
  // Stage 2's bomb comes back, since 27 Dec 2026 only the player's: one in the rack let any hard shot win. The centre post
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
