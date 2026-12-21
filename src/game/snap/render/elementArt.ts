/**
 * Painted board elements and unit emblems (owner 2026-12-20, ui-todo EL-01..03
 * and UN-01). The mechanics draw them when they have decoded and keep their
 * drawn look otherwise. This module imports nothing from the build (the balance
 * runner and the tests load the mechanics in Node): the scene injects the
 * resolver that knows which files the build ships.
 */
import { noteFirstScreenArt } from './firstScreenArt'

export type ArtResolver = (path: string) => string | null

let resolve: ArtResolver | null = null
const cache = new Map<string, HTMLImageElement | null>()

/** Set by the scene (SnapScene): maps a public path to its URL, or null. */
export const setElementArtResolver = (fn: ArtResolver | null): void => {
  resolve = fn
  cache.clear()
}

const load = (path: string): HTMLImageElement | null => {
  if (!resolve || typeof Image === 'undefined') return null
  if (!cache.has(path)) {
    const src = resolve(path)
    if (!src) { cache.set(path, null); return null }
    const img = new Image()
    img.decoding = 'async'
    img.src = src
    cache.set(path, img)
    noteFirstScreenArt(img)
  }
  const img = cache.get(path)
  return img && img.complete && img.naturalWidth > 0 ? img : null
}

/** `images/snap/el/<name>.webp`, decoded, or null. */
export const elementArt = (name: string): HTMLImageElement | null => load(`images/snap/el/${name}.webp`)
/** `images/snap/units/<name>.webp`, decoded, or null. */
export const unitArt = (name: string): HTMLImageElement | null => load(`images/snap/units/${name}.webp`)

/**
 * A horizontal bar painting from (0,0) along +x for `len` px, `thick` px across
 * (centred on the axis): the end caps keep their shape, the middle stretches.
 * `capShare` is each cap's width as a share of the picture's height.
 */
export const drawBar = (g: CanvasRenderingContext2D, img: HTMLImageElement, len: number, thick: number, capShare = 0.5): void => {
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  const capSrc = Math.min(iw / 2 - 1, ih * capShare)
  const capDst = Math.min(len / 2, thick * capShare)
  const y = -thick / 2
  g.drawImage(img, 0, 0, capSrc, ih, 0, y, capDst, thick)
  if (len > capDst * 2) g.drawImage(img, capSrc, 0, iw - capSrc * 2, ih, capDst - 0.5, y, len - capDst * 2 + 1, thick)
  g.drawImage(img, iw - capSrc, 0, capSrc, ih, len - capDst, y, capDst, thick)
}

/**
 * A panel painting stretched over a box with its corners kept: a 9-slice,
 * `inset` the corner size as a share of the picture's shorter side.
 */
export const drawNine = (g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, inset = 0.22): void => {
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  const s = Math.min(iw, ih) * inset
  const d = Math.min(w, h) * inset
  const sx = [0, s, iw - s, iw]
  const sy = [0, s, ih - s, ih]
  const dx = [x, x + d, x + w - d, x + w]
  const dy = [y, y + d, y + h - d, y + h]
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const sw = sx[c + 1]! - sx[c]!
    const sh = sy[r + 1]! - sy[r]!
    const dw = dx[c + 1]! - dx[c]!
    const dh = dy[r + 1]! - dy[r]!
    if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) continue
    // half-pixel overlap hides the seams between the slices
    g.drawImage(img, sx[c]!, sy[r]!, sw, sh, dx[c]! - (c ? 0.5 : 0), dy[r]! - (r ? 0.5 : 0), dw + (c ? 0.5 : 0) + (c < 2 ? 0.5 : 0), dh + (r ? 0.5 : 0) + (r < 2 ? 0.5 : 0))
  }
}

/** A round painting centred at (x, y), `d` px across. */
export const drawRound = (g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, d: number): void => {
  g.drawImage(img, x - d / 2, y - d / 2, d, d)
}
