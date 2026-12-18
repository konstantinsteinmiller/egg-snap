/**
 * Feeds `SnapAnalytics` (#base-50) from the scene, a clock, the player's presses and the page's lifecycle, and sends
 * it to Poki's `measure()`. Poki builds only: on every other build `installSnapAnalytics()` returns a tracker whose
 * calls go nowhere, and Rollup drops the bridge (an `import.meta.env` literal guards it).
 *
 * The scene calls the tracker's methods itself (match start, launches, result …); this module owns only what no scene
 * event announces: active seconds, the last press, tab hidden and page close.
 */
import { watch } from 'vue'
import { SnapAnalytics, type Emit } from '@/game/snap/analytics'
import { listStages } from '@/game/snap/stages/index'
import { isGamePaused, isVisibilityHidden, USES_PAGE_VISIBILITY } from '@/use/useGamePause'
import { emitPokiAnalytics } from '@/utils/pokiAnalytics'

const TICK_MS = 500

/** A stage's play-order number: world 1 stage 1 is 1; the classic baseline board is 0. */
export const stageOrder = (id: string): number => {
  const campaign = listStages().filter((s) => s.index > 0)
  const i = campaign.findIndex((s) => s.id === id)
  return i < 0 ? 0 : i + 1
}

const NOOP_STATS = new SnapAnalytics(() => {})

export interface SnapAnalyticsHandle {
  stats: SnapAnalytics
  dispose: () => void
}

export const installSnapAnalytics = (opts: { first: boolean, emit?: Emit, force?: boolean }): SnapAnalyticsHandle => {
  if (import.meta.env.VITE_APP_POKI !== 'true' && !opts.force) return { stats: NOOP_STATS, dispose: () => {} }

  const stats = new SnapAnalytics(opts.emit ?? emitPokiAnalytics)
  const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false
  stats.sessionStart(touch, opts.first)

  let last = performance.now()
  const timer = window.setInterval(() => {
    const now = performance.now()
    const dt = Math.min((now - last) / 1000, 1) // a throttled or suspended tab is not play
    last = now
    if (isGamePaused.value) return // hidden, ad, modal
    stats.play(dt)
  }, TICK_MS)

  const onInput = (): void => stats.input()
  const offHidden = watch(isVisibilityHidden, (hidden) => { if (hidden) stats.leave() })
  const onPageHide = (): void => stats.quit()
  window.addEventListener('pointerdown', onInput, true)
  window.addEventListener('keydown', onInput, true)
  if (USES_PAGE_VISIBILITY) window.addEventListener('pagehide', onPageHide)

  return {
    stats,
    dispose: () => {
      window.clearInterval(timer)
      window.removeEventListener('pointerdown', onInput, true)
      window.removeEventListener('keydown', onInput, true)
      offHidden()
      if (USES_PAGE_VISIBILITY) window.removeEventListener('pagehide', onPageHide)
    }
  }
}
