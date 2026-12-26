/** Does this visit get the 3D table (roadmap #3d)? Kept apart from it, so that the boot can ask before the match screen is there. */
import { softwareGpu } from '@/use/useQuality'

/** `?view=2d` / `?view=3d` force one of them. */
export const forcedView = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('view')
/** Without a GPU: measured (PERF-LEDGER.md), the light 3D table is quicker than the 2D board on a phone's small, fine
 *  screen and slower on a laptop's big, coarse one. There the 2D board stays. */
const lightEnough = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && innerWidth * innerHeight <= 450_000
export const wants3d = (): boolean => forcedView !== '2d' && typeof WebGL2RenderingContext !== 'undefined' && (forcedView === '3d' || !softwareGpu() || lightEnough())
