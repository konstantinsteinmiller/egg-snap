// World 1 "Toy Table": stages 1-5 (#base-24..28). Each brings one new idea,
// named by its "New!" card (#base-29). Layouts are balance-tested
// (`pnpm balance w1-N`): from stage 3 a full-power shot at the nearest puck
// must lose (< 25 %), a deliberate player must win (> 60 %).
//
// Since 28 Dec 2026 stages 2-5 are PLACES (`place`, roadmap "Places and formations"), each with one rule of its own:
// a bowling lane with gutters, a breakfast table, an ice hockey rink, a park bench with a pigeon. Both line-ups are
// made for the place, no two of the player's are alike, and each side has a helper that suits its line-up
// (setup.ts: when you change a line-up here, look at who brings it).
//
// The same day (roadmap #lineups): short rails stand on the board's edge, a few to a stage and never the same on both
// sides: an egg that runs into one bounces back instead of dropping. The middle stays open for play.
import { railAt } from '../mechanics/walls'
import type { StageDef, UnitSpawn } from './types'

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))

/** Stage 1 "First Flick", the chessboard: 5 against 5, the enemy close to the far edge. The player's stand as an
 *  arrowhead, its tip a bomb (owner 22 Dec 2026: the first shot can blow three of the egg's off at once, the surprise of
 *  the first seconds), a good step ahead of the others (at 0.7 a wild beginner's own shots set it off, thrown-stage
 *  test 87 %), so a neighbour's shot does not touch it. The egg has none. */
export const firstFlick: StageDef = {
  id: 'w1-1',
  world: 1,
  index: 1,
  units: 8,
  formation: {
    player: [...row([1.3, 2.6, 5.4, 6.7], 7.4).map((p, i) => (i === 1 || i === 2 ? { ...p, y: 6.85 } : p)), { x: 4, y: 5.55, unit: 'bomb' }],
    npc: row([1.6, 2.8, 4, 5.2, 6.4], 0.75)
  },
  // Toy fence round the player's right corner: it only ever saves their own.
  mechanics: [{ id: 'rails', params: { segments: [railAt('bottom', 5.6, 8.17), railAt('right', 6, 7.86)], look: 'fence' } }],
  ai: { level: 1, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_1',
  stars: { pucksLeft: 3, shots: 2 }
}

/** Ten bowling pins, the tip towards the player: rows of four, three, two and one. */
const PINS: UnitSpawn[] = [4, 3, 2, 1].flatMap((n, i) => row(Array.from({ length: n }, (_, k) => 4 + (k - (n - 1) / 2) * 0.96), 0.8 + i * 0.84))

/** Stage 2 "Ten Pins", the bowling lane: ten eggs stand like bowling pins, one of the back row a bomb, and the player's
 *  first shot is loaded with one of the two free Bomb Pucks (owner 27 Dec 2026: "more interesting than another row of
 *  eggs"). The rule of the place: left and right of the lane is a gutter, and what rolls into it is gone.
 *  The player's six stand in a zigzag with a tip, far apart, so the egg cannot take two or three at once (#rec-20), and carry no
 *  bomb unit of their own. With the bomb in the middle of the triangle the first shot took 9.7 and the match was over at once. */
export const shortFuse: StageDef = {
  id: 'w1-2',
  world: 1,
  index: 2,
  units: 8,
  place: 'bowling',
  formation: {
    player: [...row([1.4, 4, 6.6], 7.4), ...row([2.7, 5.3], 6.7), { x: 4, y: 6 }],
    npc: PINS.map((p, i) => (i === 0 ? { ...p, unit: 'bomb' as const } : p))
  },
  mechanics: [
    { id: 'voids', params: { rects: [[-1, -1, 0.7, 9], [7.3, -1, 9, 9]] } },
    // the bumpers children get: long ones beside the player's eggs, the right one a little further up
    { id: 'rails', params: { segments: [[0.8, 4.6, 0.8, 7.9], [7.2, 3.4, 7.2, 7.9]], look: 'bumper' } }
  ],
  ai: { level: 1, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_2',
  stars: { pucksLeft: 2, shots: 3 }
}

/** Eight places round a plate. */
const PLATE: UnitSpawn[] = Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return { x: +(4 + Math.sin(a) * 1.42).toFixed(2), y: +(6.15 - Math.cos(a) * 1.18).toFixed(2) } })

/** Stage 3 "Breakfast", the kitchen table: ten eggs stand as in an egg box, two rows of five close to the far edge, the
 *  front middle one a bomb (without it 13 and 28 % instead of 30 and 35: a tight block protects itself); the player's
 *  eight sit round a plate. Rules of the place: a slice of toast stands in the way, a patch of butter lets
 *  everything slide on, and what gets into the frying pan is fried. */
export const theDivider: StageDef = {
  id: 'w1-3',
  world: 1,
  index: 3,
  units: 8,
  place: 'kitchen',
  formation: {
    player: PLATE,
    npc: [...row([2.1, 3.05, 4, 4.95, 5.9], 0.45), ...row([2.1, 3.05], 1.35), { x: 4, y: 1.35, unit: 'bomb' }, ...row([4.95, 5.9], 1.35)]
  },
  mechanics: [
    // The slice turns by its own −10° to 23° every match (owner 22 Dec 2026: two level bars were dull).
    { id: 'walls', params: { segments: [[4.0, 3.7, 5.6, 3.7]], look: 'toast' }, turn: { key: 'segments', minDeg: -10, maxDeg: 23 } },
    { id: 'ice', params: { patches: [[1.05, 2.6, 1.5, 1.3]], look: 'butter' } },
    { id: 'holes', params: { holes: [[7, 4.9, 0.6]], look: 'pan' } },
    // rolling pins: one at the player's back, two round the egg box (17 % for full shots alone; 31 % without the back one)
    { id: 'rails', params: { segments: [railAt('bottom', 1.2, 3.2), railAt('right', 0.9, 2.9), railAt('top', 1.4, 3.4)], look: 'pin' } }
  ],
  ai: { level: 2.6, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_3',
  stars: { pucksLeft: 5, shots: 3 }
}

/** Nine in a diamond on its side, touching each other, as a rack leaves them. Stage 4's until 28 Dec 2026, with four
 *  bumpers; it waits for a place of its own (roadmap #tables), and its helper, the rack, with it. */
export const RACK: UnitSpawn[] = [1, 2, 3, 2, 1].flatMap((n, i) => Array.from({ length: n }, (_, k) => ({ x: 4 + (i - 2) * 0.75, y: 1.54 + (k - (n - 1) / 2) * 0.84 })))

/** A hockey team seen from its own goal: goalie, two defenders close in front of the goalie,
 *  three forwards. */
const TEAM: UnitSpawn[] = [{ x: 4, y: 0.75 }, ...row([3.1, 4.9], 1.5), ...row([1.6, 6.4], 2.7), { x: 4, y: 2.6 }]

/** Stage 4 "Face-Off", the ice hockey rink: six against six in the same line-up, mirrored. Rules of the place: everything
 *  glides on the ice, the boards throw it back, and the way out is a goal
 *  mouth, or one of the two doors in the boards (each side has one). */
export const pinballCorner: StageDef = {
  id: 'w1-4',
  world: 1,
  index: 4,
  units: 8,
  place: 'rink',
  formation: {
    player: TEAM.map((p) => ({ ...p, y: 8 - p.y })),
    npc: TEAM
  },
  mechanics: [
    { id: 'rails', params: { segments: [[-0.17, -0.17, -0.17, 1.8], [-0.17, 3.6, -0.17, 8.17], [8.17, -0.17, 8.17, 4.4], [8.17, 6.2, 8.17, 8.17], [0.12, -0.17, 2.6, -0.17], [5.4, -0.17, 7.88, -0.17], [0.12, 8.17, 1.9, 8.17], [6.1, 8.17, 7.88, 8.17]], look: 'boards' } },
    { id: 'ice', params: { patches: [[4, 4, 9, 9]], friction: 0.6, look: 'rink' } }
  ],
  // a narrower goal behind the rival than behind the player, and a rival a little better: of 168 matches of nothing but plain
  // full shots 13 % are won (26 % with a mouth 5 wide and level 2)
  ai: { level: 2.6, profile: 'planner' },
  opener: 'player',
  newIdea: 'w1_4',
  stars: { pucksLeft: 4, shots: 4 }
}

/** Stage 5 "Big Yolk" (boss), the park bench: one huge, heavy egg that takes several hits, four pensioners in a row
 *  behind it. Rules of the place: two slats are broken, and a pigeon takes one of the row now and then
 *  (mechanics/pigeon.ts). The player's come as pigeons fly: a wedge. */
export const bigYolk: StageDef = {
  id: 'w1-5',
  world: 1,
  index: 5,
  units: 8,
  place: 'bench',
  formation: {
    player: [{ x: 4, y: 5.5 }, ...row([3.1, 4.9], 6.1), ...row([2.2, 5.8], 6.7), ...row([1.3, 6.7], 7.3), { x: 4, y: 7.3 }],
    // The egg stands forward: hit it head-on at full power and the striker
    // bounces straight back off your own edge; glancing hits walk it out.
    npc: [{ x: 4, y: 2.8, unit: 'heavy' }, ...row([1.9, 3.3, 4.7, 6.1], 0.95)]
  },
  mechanics: [
    { id: 'voids', params: { rects: [[0.7, 4, 2.1, 4.67], [5.9, 4, 7.3, 4.67]] } },
    { id: 'pigeon', params: { every: 3 } },
    // the armrests
    { id: 'rails', params: { segments: [railAt('left', 4.9, 7.6), railAt('right', 2.6, 4)], look: 'iron' } }
  ],
  ai: { level: 1.8, profile: 'planner', specials: { glue: 1 } },
  opener: 'player',
  newIdea: 'w1_5',
  stars: { pucksLeft: 4, shots: 5 }
}

export const WORLD1_STAGES: StageDef[] = [firstFlick, shortFuse, theDivider, pinballCorner, bigYolk]
