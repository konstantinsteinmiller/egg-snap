/**
 * The 3D table beside the 2D board (roadmap #3d): starts it on demand (three.js
 * is a chunk of its own), hands the engine its projection, and falls back to the
 * 2D canvas when there is no WebGL, only a software GPU, or the context is lost.
 * `?view=2d` / `?view=3d` force one of them.
 */
import { setBoardProjection } from '@/game/snap/engine'
import type { BoardScene } from '@/game/snap/render/boardRenderer'
import { aimFeed, hostFeed, view3dOn } from '@/game/snap/view3d/feed'
import type { View3d } from '@/game/snap/view3d'
import { puckArtSrc } from '@/game/snap/puckArt'
import type { PuckOwner } from '@/game/snap/types'
import { shippedSrc } from '@/use/useArtOverrides'
import { lowFx, softwareGpu } from '@/use/useQuality'
import { IS_POKI_BUILD } from '@/utils/pokiRecording'

export interface TableBox { width: number; height: number; left: number; top: number; side: number }
type Wear = { skin: string; side: PuckOwner }

const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('view')
export const wants3d = (): boolean => forced !== '2d' && typeof WebGL2RenderingContext !== 'undefined' && (forced === '3d' || !softwareGpu())

const load = (): Promise<typeof import('@/game/snap/view3d')> => import('@/game/snap/view3d')

export const useTable3d = () => {
  // on its way while the match is still being built
  if (wants3d()) void load().catch(() => undefined)
  let view: View3d | null = null
  let gone = false
  const asked = new Set<string>()
  const stop = (): void => {
    if (view) { view.dispose(); view = null }
    if (view3dOn.value) { view3dOn.value = false; setBoardProjection(null) }
    aimFeed.clear(); hostFeed.current = null
  }
  /** Builds the table and waits for the pieces it opens with. False: stay flat. */
  const start = async (canvas: HTMLCanvasElement | null, box: () => TableBox, wear: () => Wear[], world: () => number): Promise<boolean> => {
    if (!canvas || !wants3d()) return false
    try {
      // the opening pieces' files travel beside the chunk, not after it
      for (const w of wear()) if (w.skin.startsWith('egg')) for (const ext of ['egg', 'webp']) { const u = shippedSrc(`models/eggs/${w.skin}.${ext}`); if (u && !asked.has(u)) { asked.add(u); void fetch(u).catch(() => undefined) } }
      const things = shippedSrc(`models/table/w${world()}.egg`); if (things && !asked.has(things)) { asked.add(things); void fetch(things).catch(() => undefined) }
      const hand = shippedSrc('models/hand.bin'); if (hand && !asked.has(hand)) { asked.add(hand); void fetch(hand).catch(() => undefined) }
      const { createView3d } = await load()
      if (gone) return false
      view = createView3d(canvas, {
        model: (file) => shippedSrc(`models/eggs/${file}`), puck: puckArtSrc, picture: shippedSrc, table: (w) => shippedSrc(`models/table/w${w}.egg`), hand: () => shippedSrc('models/hand.bin'),
        lite: lowFx.value, keepFrame: IS_POKI_BUILD, force: forced === '3d',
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
  const dispose = (): void => { gone = true; stop() }
  return { start, resize, render, want: (w: Wear[]): void => view?.want(w), view: () => view, dispose }
}
