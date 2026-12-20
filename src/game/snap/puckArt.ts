/**
 * The painted pucks (owner 2026-12-20): one round picture per skin and side,
 * `public/images/snap/pucks/<skin>-<side>.webp`, cut by scripts/art/cut-pucks.py.
 * The board, the shop, the gift prompt and the loading screen all show these;
 * a skin without a painting keeps its drawn gradient.
 */
import { shippedSrc } from '@/use/useArtOverrides'
import type { PuckOwner } from './types'

export const puckArtPath = (skin: string, side: PuckOwner): string => `images/snap/pucks/${skin}-${side}.webp`

/** The shipped painting's URL, or null while a skin has none. */
export const puckArtSrc = (skin: string, side: PuckOwner): string | null => shippedSrc(puckArtPath(skin, side))
