/**
 * The painted pucks (owner 2026-12-20): one round picture per skin and side,
 * `public/images/snap/pucks/<skin>-<side>.webp`, cut by scripts/art/cut-pucks.py.
 * The board, the shop, the gift prompt and the loading screen all show these;
 * a skin without a painting keeps its drawn gradient.
 */
import { shippedSrc } from '@/use/useArtOverrides'
import type { PuckOwner } from './types'

export const puckArtPath = (skin: string, side: PuckOwner): string =>
  // The opponent's egg pieces have one picture, not one per side.
  skin.startsWith('egg') ? `images/snap/pucks/${skin}.webp` : `images/snap/pucks/${skin}-${side}.webp`

/** The campaign opponent's pieces: its world's baby eggs, the boss itself on a
 *  boss stage; the classic pucks while that painting is not shipped. */
export const eggPuckSkin = (stageId: string, boss: boolean, world?: number): string => {
  // A Remix board (#worlds-31) has no world in its id: it brings its theme world.
  const w = /^w(\d+)/.exec(stageId)?.[1] ?? (world ? String(world) : undefined)
  const id = w ? `${boss ? 'eggboss' : 'egg'}-w${w}` : null
  return id && shippedSrc(`images/snap/pucks/${id}.webp`) ? id : 'classic'
}

/** The shipped painting's URL, or null while a skin has none. */
export const puckArtSrc = (skin: string, side: PuckOwner): string | null => shippedSrc(puckArtPath(skin, side))
