/**
 * `v-ribbon-ink` — centres a painted ribbon label by its real ink
 * (owner 21 Dec 2026). Pairs with `+snap-ribbon-label` (_snap-ribbon.sass),
 * whose line box is exactly the ribbon's fabric band: this sets
 * `--ribbon-ink`, the distance (em) from the line box's centre to the centre
 * of the string's glyph bounds, measured with canvas `measureText` in the
 * element's own font stack — so Arabic, Devanagari, Thai and CJK fallback
 * faces are measured in the face the browser actually draws, and no language
 * needs an offset of its own.
 *
 *   ink centre above the baseline       = (inkAscent − inkDescent) / 2
 *   line-box centre above the baseline  = (fontAscent − fontDescent) / 2
 *   --ribbon-ink                        = their difference (down is +)
 *
 * `v-ribbon-ink="{ fit: true }"` also shrinks the label (`--ribbon-fit`, a
 * font-size factor the component multiplies in) when it would be wider than
 * 92 % of the viewport.
 */
import type { Directive } from 'vue'

type Opts = { fit?: boolean } | undefined
type InkEl = HTMLElement & { __ribbonInk?: { text: string; fit: boolean; off: () => void } }

const FIT_SHARE = 0.92
const MEASURE_PX = 200
let ctx: CanvasRenderingContext2D | null | undefined

/** --ribbon-ink in em for the given metrics (exported for tests). */
export const ribbonInkEm = (m: {
  actualBoundingBoxAscent: number
  actualBoundingBoxDescent: number
  fontBoundingBoxAscent: number
  fontBoundingBoxDescent: number
}, fontPx: number): number | null => {
  const ink = m.actualBoundingBoxAscent - m.actualBoundingBoxDescent
  const box = m.fontBoundingBoxAscent - m.fontBoundingBoxDescent
  if (!(fontPx > 0) || !Number.isFinite(ink) || !Number.isFinite(box)) return null
  if (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent <= 0) return null
  return (ink - box) / 2 / fontPx
}

const measure = (el: InkEl): void => {
  const state = el.__ribbonInk
  if (!state || !el.isConnected) return
  if (ctx === undefined) ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return
  const cs = getComputedStyle(el)
  const px = parseFloat(cs.fontSize)
  let text = (el.textContent ?? '').trim()
  state.text = text
  if (!text) return
  if (cs.textTransform === 'uppercase') text = text.toLocaleUpperCase(document.documentElement.lang || undefined)
  // Measured at a large size: canvas rounds its metrics to whole pixels, which
  // at a 10 px label is a tenth of an em.
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${MEASURE_PX}px ${cs.fontFamily}`
  const em = px > 0 ? ribbonInkEm(ctx.measureText(text), MEASURE_PX) : null
  if (em === null) el.style.removeProperty('--ribbon-ink')
  else el.style.setProperty('--ribbon-ink', `${em.toFixed(4)}em`)
  if (state.fit) {
    const was = parseFloat(el.style.getPropertyValue('--ribbon-fit')) || 1
    const natural = el.offsetWidth / was
    const room = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth) * FIT_SHARE
    const fit = natural > room && room > 0 ? Math.max(0.5, room / natural) : 1
    if (Math.abs(fit - was) > 0.005) el.style.setProperty('--ribbon-fit', fit.toFixed(3))
  }
}

export const vRibbonInk: Directive<HTMLElement, Opts> = {
  mounted (el: InkEl, binding) {
    const again = (): void => measure(el)
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined
    fonts?.addEventListener('loadingdone', again)
    if (binding.value?.fit) window.addEventListener('resize', again)
    el.__ribbonInk = {
      text: '',
      fit: !!binding.value?.fit,
      off: () => {
        fonts?.removeEventListener('loadingdone', again)
        window.removeEventListener('resize', again)
      }
    }
    measure(el)
    void fonts?.ready.then(again)
  },
  updated (el: InkEl) {
    // A locale switch or a new count re-renders the text.
    if (el.__ribbonInk && (el.textContent ?? '').trim() !== el.__ribbonInk.text) measure(el)
  },
  unmounted (el: InkEl) {
    el.__ribbonInk?.off()
    delete el.__ribbonInk
  }
}
