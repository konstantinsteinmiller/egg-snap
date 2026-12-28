// Versus arenas for local 2-player (#base-60). Every arena is mirror-symmetric
// top to bottom, so neither seat has the better side, and each one is built
// from a world-1 idea: an arena unlocks once the campaign has shown that idea
// (its "New!" card was seen), so a pair of players only meets mechanics one of
// them has learned. The first arena is always open.
// The arenas use world-1 mechanics: make sure they are registered.
import '../mechanics/index'
import type { StageDef, StageMechanic, UnitSpawn } from './types'

const U = 8
const row = (xs: number[], y: number, unit?: UnitSpawn['unit']): UnitSpawn[] => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))
/** The top side is the bottom side mirrored across the board's middle. */
const mirror = (side: UnitSpawn[]): UnitSpawn[] => side.map((u) => ({ ...u, y: +(U - u.y).toFixed(3) }))

export interface VersusArena {
  id: string
  /** The campaign idea that unlocks it (null: always open). */
  unlock: string | null
  /** Names it (`snap.stageName.<idea>`) and gives its glyph: the campaign idea it is built on, or its own where the
   *  campaign's stage has become another place since (stages 3 and 4, 28 Dec 2026). */
  idea: string
  stage: StageDef
}

const arena = (id: string, unlock: string | null, bottom: UnitSpawn[], mechanics?: StageMechanic[], idea = unlock ?? 'w1_1'): VersusArena => ({
  id,
  unlock,
  idea,
  stage: {
    id: `vs-${id}`,
    world: 0,
    index: 0,
    units: U,
    formation: { player: bottom, npc: mirror(bottom) },
    ...(mechanics ? { mechanics } : {}),
    ai: { level: 1, profile: 'planner' },
    opener: 'player'
  }
})

export const VERSUS_ARENAS: VersusArena[] = [
  arena('table', null, row([1.6, 2.8, 4, 5.2, 6.4], 7.1)),
  arena('fuse', 'w1_2', [...row([1.2, 2.6, 5.4, 6.8], 7.3), { x: 4, y: 6.6, unit: 'bomb' }, { x: 4, y: 7.6 }]),
  arena('divider', 'w1_3', [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2)],
    [{ id: 'walls', params: { segments: [[1.2, 4, 3.1, 4], [4.9, 4, 6.8, 4]] } }], 'divider'),
  arena('pinball', 'w1_4', [...row([1.1, 2.3, 3.5, 4.5, 5.7, 6.9], 7.3), ...row([2.9, 5.1], 6.2)],
    [{ id: 'bumpers', params: { posts: [[2.9, 4], [5.1, 4], [1.2, 4], [6.8, 4]] } }], 'pinball'),
  arena('yolk', 'w1_5', [{ x: 4, y: 5.4, unit: 'heavy' }, ...row([1.4, 2.6, 5.4, 6.6], 7.3)])
]

export const versusArena = (id: string): VersusArena => VERSUS_ARENAS.find((a) => a.id === id) ?? VERSUS_ARENAS[0]!

/** Arenas open to players who have seen these campaign ideas. */
export const unlockedArenas = (seenIdeas: readonly string[]): VersusArena[] =>
  VERSUS_ARENAS.filter((a) => a.unlock === null || seenIdeas.includes(a.unlock))
