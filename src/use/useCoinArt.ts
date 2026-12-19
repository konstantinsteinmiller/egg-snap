// The coin picture every coin in the game wears (#base-109): Snap's painted
// Storybook Gouache coin where the build ships it, otherwise the frame's coin.
// One source for the wallet (IconCoin), the coin-fly VFX and the boot decode,
// so the coin decoded at boot is the coin that paints.
import { prependBaseUrl } from '@/utils/function'
// The manifest directly, not useArtOverrides: useAssets imports this at module
// load, and useArtOverrides imports useAssets (a cycle that could hit TDZ).
import { publicAssetExists } from '@/use/usePublicManifest'

const SNAP_COIN = 'images/snap/ui/icons/coin.webp'
const FRAME_COIN = 'images/props/coin_128x128.webp'

/** The public path, without the build's base (for callers that add it). */
export const coinArtPath = (): string => (publicAssetExists(SNAP_COIN) ? SNAP_COIN : FRAME_COIN)

/** The URL to paint, with the build's base. */
export const coinArtSrc = (): string => prependBaseUrl(coinArtPath())
