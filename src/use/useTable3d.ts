/**
 * The 3D table beside the 2D board (roadmap #3d): starts it on demand (three.js
 * is a chunk of its own), hands the engine its projection, and falls back to the
 * 2D canvas when there is no WebGL, only a software GPU, or the context is lost.
 * `?view=2d` / `?view=3d` force one of them.
 */
import { setBoardProjection } from '@/game/snap/engine'
import type { BoardScene } from '@/game/snap/render/boardRenderer'
import { aimFeed, hostFeed, view3dOn } from '@/game/snap/view3d/feed'
import { early, earlyPicture } from '@/game/snap/view3d/files'
import type { View3d } from '@/game/snap/view3d'
import { puckArtSrc } from '@/game/snap/puckArt'
import type { PuckOwner } from '@/game/snap/types'
import { shippedSrc } from '@/use/useArtOverrides'
import { softwareGpu } from '@/use/useQuality'
import { firstStep, Ladder, rememberStep, STEPS, stepsFree } from '@/use/tableTier'
import { forcedView, wants3d } from '@/use/wants3d'
import { IS_POKI_BUILD } from '@/utils/pokiRecording'

export interface TableBox { width: number; height: number; left: number; top: number; side: number }
type Wear = { skin: string; side: PuckOwner }

const load = (): Promise<typeof import('@/game/snap/view3d')> => import('@/game/snap/view3d')

export const useTable3d = () => {
  // on its way while the match is still being built
  if (wants3d()) void load().catch(() => undefined)
  let view: View3d | null = null
  let gone = false
  const ladder = new Ladder(firstStep(), (step) => { const s = STEPS[step]!; rememberStep(step); view?.detail(s.tier, s.cap) })
  const stop = (): void => {
    if (view) { view.dispose(); view = null }
    if (view3dOn.value) { view3dOn.value = false; setBoardProjection(null) }
    aimFeed.clear(); hostFeed.current = null
  }
  /** Builds the table and waits for the pieces it opens with. False: stay flat. */
  const start = async (canvas: HTMLCanvasElement | null, back: HTMLCanvasElement | null, box: () => TableBox, wear: () => Wear[], world: () => number): Promise<boolean> => {
    if (!canvas || !wants3d()) return false
    const { tier, cap } = STEPS[ladder.step]!, lo = tier !== 'high', soft = softwareGpu(), light = (file: string): string | null => shippedSrc(`models/lo/${file}`)
    try {
      // the opening pieces' files travel beside the chunk, not after it
      for (const w of wear()) if (w.skin.startsWith('egg')) { early((lo ? light(`${w.skin}.egg`) : null) ?? shippedSrc(`models/eggs/${w.skin}.egg`)); earlyPicture(shippedSrc(`models/eggs/${w.skin}.webp`)) }
      early((lo ? light(`w${world()}.egg`) : null) ?? shippedSrc(`models/table/w${world()}.egg`)); early((lo ? light('hand.bin') : null) ?? shippedSrc('models/hand.bin'))
      const { createView3d } = await load()
      if (gone) return false
      view = createView3d(canvas, {
        model: (file) => shippedSrc(`models/eggs/${file}`), light, puck: puckArtSrc, picture: shippedSrc, table: (w) => shippedSrc(`models/table/w${w}.egg`), hand: () => shippedSrc('models/hand.bin'),
        // smooth edges on the pieces: not where a CPU draws, and not where a weak GPU meets pixels too small to see
        tier, cap, back, smooth: !soft && !(tier === 'low' && (window.devicePixelRatio || 1) >= 2), keepFrame: IS_POKI_BUILD, force: soft || forcedView === '3d',
        calm: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      })
      view.onTurn = () => { if (view && view3dOn.value) setBoardProjection(view.projection) }
      await view.prepare(wear(), world())
      if (gone || !view || view.lost) { stop(); return false }
      view3dOn.value = true
      resize(box())
      return true
    } catch (e) {
      if (import.meta.env.DEV) console.warn('[3d] staying on the 2D board:', e)
      stop()
      return false
    }
  }
  const resize = (b: TableBox): void => {
    if (!view || !view3dOn.value || b.width < 2) return
    view.resize(b.width, b.height, Math.min(window.devicePixelRatio || 1, 3), b)
    setBoardProjection(view.projection)
  }
  /** One frame. False: the table is not up, draw the 2D board. */
  const render = (f: { scene: BoardScene; zoom: number; flip: boolean }, time: number, world: number): void => {
    if (!view) return
    if (view.lost) { stop(); return }
    view.render(f.scene, time, f.zoom, f.flip, world)
  }
  /** One frame of a running match took this long (s): too slow, and the table draws less from the next one on. */
  const note = (dt: number): void => { if (view3dOn.value && stepsFree()) ladder.note(dt) }
  const dispose = (): void => { gone = true; stop() }
  return { start, resize, render, note, step: (): number => ladder.step, want: (w: Wear[]): void => view?.want(w), view: () => view, dispose }
}
