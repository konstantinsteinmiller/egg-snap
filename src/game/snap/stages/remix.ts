// Remix (#worlds-31): after the Grandmaster, endless boards that mix two or
// three ideas the player has met in worlds 1-6. A seed decides everything (the
// table, the formation, the blocks, the egg's special), so a board is the same
// on every device and in the balance harness. Only seeds that passed the
// harness ship (REMIX_SEEDS, written by `pnpm remix:vet`): the straight bot
// below 25 %, the lookahead bot above 60 %, both openers.
//
// Blocks come in three kinds, at most one of each, so nothing is ever stacked
// on top of something else: an OBJECT row across the middle (walls, bumpers,
// crates, holes, gum, swirls, magnets), a FLOOR (ice, fizz) and an EDGE (cut
// corners or side notches). Every block is point-symmetric about the board's
// centre, so neither side is favoured by the layout.
import type { StageDef, StageMechanic, UnitSpawn, NpcSpecialId } from './types'
import { createRng } from '../sim/rng'
import { validateStage } from './validate'
import { REMIX_SEEDS } from './remixSeeds'

export const REMIX_PREFIX = 'remix-'
/** The stage index Remix boards show (after stage 30). */
export const REMIX_INDEX = 31

interface Block { id: string; world: number; kind: 'object' | 'floor' | 'edge'; mechanics: StageMechanic[] }

const OUT = 0.6
const BLOCKS: Block[] = [
  { id: 'walls', world: 1, kind: 'object', mechanics: [{ id: 'walls', params: { segments: [[1.2, 4, 3.0, 4], [5.0, 4, 6.8, 4]] } }] },
  { id: 'bumpers', world: 1, kind: 'object', mechanics: [{ id: 'bumpers', params: { posts: [[2.6, 4], [5.4, 4], [4, 3.2], [4, 4.8]] } }] },
  { id: 'crates', world: 2, kind: 'object', mechanics: [{ id: 'crates', params: { crates: [[2.0, 4, 1.0, 0.7], [6.0, 4, 1.0, 0.7], [4, 4, 0.8, 0.8]] } }] },
  { id: 'holes', world: 2, kind: 'object', mechanics: [{ id: 'holes', params: { holes: [[4, 4, 0.5], [1.7, 3.6, 0.42], [6.3, 4.4, 0.42]] } }] },
  { id: 'gum', world: 4, kind: 'object', mechanics: [{ id: 'gum', params: { drops: [[2.6, 4, 0.5], [5.4, 4, 0.5]] } }] },
  { id: 'portals', world: 4, kind: 'object', mechanics: [{ id: 'portals', params: { pairs: [[1.2, 4.6, 6.8, 3.4]] } }] },
  { id: 'magnets', world: 5, kind: 'object', mechanics: [{ id: 'magnets', params: { posts: [[2.4, 4, 1], [5.6, 4, 1]] } }] },
  { id: 'ice', world: 3, kind: 'floor', mechanics: [{ id: 'ice', params: { patches: [[4, 4, 8, 2.2]] } }] },
  { id: 'wind', world: 4, kind: 'floor', mechanics: [{ id: 'wind', params: { lanes: [[4, 3.3, 8, 0.9, 5, 0], [4, 4.7, 8, 0.9, -5, 0]] } }] },
  { id: 'corners', world: 6, kind: 'edge', mechanics: [{ id: 'voids', params: { rects: [[-OUT, -OUT, 1.5, 1.5], [6.5, -OUT, 8 + OUT, 1.5], [-OUT, 6.5, 1.5, 8 + OUT], [6.5, 6.5, 8 + OUT, 8 + OUT]] } }] },
  { id: 'notches', world: 6, kind: 'edge', mechanics: [{ id: 'voids', params: { rects: [[-OUT, 3.3, 1.0, 4.7], [7.0, 3.3, 8 + OUT, 4.7]] } }] }
]

const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))
/** The player's half; the egg's is the same turned through the centre. */
const FORMATIONS: UnitSpawn[][] = [
  [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.3, 5.7], 6.2)],
  [...row([2.0, 3.0, 4, 5.0, 6.0], 7.2), ...row([2.9, 5.1], 6.1)],
  [...row([1.6, 2.8, 4, 5.2, 6.4], 7.2), ...row([2.2, 5.8], 6.1), { x: 4, y: 6.1, unit: 'bomb' }],
  [...row([2.0, 3.2, 4.8, 6.0], 7.25), ...row([2.6, 5.4], 6.2, 'light'), { x: 4, y: 6.15, unit: 'bomb' }]
]
const turned = (u: UnitSpawn): UnitSpawn => ({ ...u, x: Math.round((8 - u.x) * 100) / 100, y: Math.round((8 - u.y) * 100) / 100 })
const SPECIALS: NpcSpecialId[] = ['bomb', 'glue', 'orbit']

export const isRemixId = (id: string): boolean => id.startsWith(REMIX_PREFIX)
export const remixSeedOf = (id: string): number => Number(id.slice(REMIX_PREFIX.length))

/** The board for a seed (or null if the seed's draw does not make a valid board). */
export const remixStage = (seed: number): StageDef | null => {
  if (!Number.isInteger(seed) || seed < 1) return null
  const r = createRng(seed * 7919 + 13)
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]!
  const objects = BLOCKS.filter((b) => b.kind === 'object')
  const floors = BLOCKS.filter((b) => b.kind === 'floor')
  const edges = BLOCKS.filter((b) => b.kind === 'edge')
  const chosen: Block[] = [pick(objects)]
  // two or three blocks: an object plus a floor and/or an edge
  const shape = Math.floor(r() * 3)
  if (shape !== 1) chosen.push(pick(floors))
  if (shape !== 0) chosen.push(pick(edges))
  const player = pick(FORMATIONS)
  const theme = pick([1, 2, 3, 4, 5, 6])
  const special = pick(SPECIALS)
  const level = 1.8 + Math.floor(r() * 3) * 0.2
  const stage: StageDef = {
    id: `${REMIX_PREFIX}${seed}`,
    world: theme,
    index: REMIX_INDEX,
    units: 8,
    formation: { player: player.map((u) => ({ ...u })), npc: player.map(turned) },
    mechanics: chosen.flatMap((b) => b.mechanics.map((m) => ({ id: m.id, params: structuredClone(m.params ?? {}) }))),
    ai: { level, profile: 'planner', specials: { [special]: 1 } },
    newIdea: 'remix',
    stars: { pucksLeft: 4, shots: 5 }
  }
  return validateStage(stage).length ? null : stage
}

/** The block ids a seed's board mixes (for the result card and the analytics). */
export const remixBlocks = (stage: StageDef): string[] =>
  BLOCKS.filter((b) => b.mechanics.every((m) => stage.mechanics?.some((x) => x.id === m.id && JSON.stringify(x.params) === JSON.stringify(m.params)))).map((b) => b.id)

/** The n-th Remix board a player gets: the vetted seeds in turn. */
export const remixIdFor = (n: number): string => `${REMIX_PREFIX}${REMIX_SEEDS[((Math.floor(n) % REMIX_SEEDS.length) + REMIX_SEEDS.length) % REMIX_SEEDS.length]}`

export { REMIX_SEEDS }
