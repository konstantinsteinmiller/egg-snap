/**
 * `v-fit-text`: a one-line label that is wider than its box shrinks its font
 * until it fits, down to a floor (default 70 %, or the binding's value), and
 * only past that floor may the box's own overflow rule (an ellipsis) cut it.
 * Long words in long languages need it: German "Geschenk zum ersten Sieg!" on
 * a 320 px phone, Russian "Классическое" in a shop card, a third tab next to a
 * dialog's close button (#base-83).
 *
 * The element must have a width of its own (block, inline-block or a flex
 * item). It re-fits when its box or its text changes and once the web font
 * has loaded (the face changes the width).
 */
import type { Directive, DirectiveBinding } from 'vue'

const DEFAULT_MIN_SCALE = 0.7

interface FitState { min: number; ro: ResizeObserver | null }
const states = new WeakMap<HTMLElement, FitState>()

export const fitTextTo = (el: HTMLElement, minScale = DEFAULT_MIN_SCALE): void => {
  el.style.fontSize = ''
  const room = el.clientWidth
  const need = el.scrollWidth
  if (room <= 0 || need <= room + 1) return
  const base = parseFloat(getComputedStyle(el).fontSize)
  if (!Number.isFinite(base) || base <= 0) return
  el.style.fontSize = `${(base * Math.max(minScale, room / need)).toFixed(2)}px`
}

const minOf = (b: DirectiveBinding<number | undefined>): number =>
  typeof b.value === 'number' && b.value > 0 && b.value <= 1 ? b.value : DEFAULT_MIN_SCALE

const refit = (el: HTMLElement): void => {
  const s = states.get(el)
  if (s) fitTextTo(el, s.min)
}

export const vFitText: Directive<HTMLElement, number | undefined> = {
  mounted (el, binding) {
    const state: FitState = { min: minOf(binding), ro: null }
    states.set(el, state)
    refit(el)
    void document.fonts?.ready.then(() => refit(el))
    if (typeof ResizeObserver !== 'undefined') {
      // Watch the parent: the element's own width does not change when only
      // its text grows past it.
      state.ro = new ResizeObserver(() => refit(el))
      state.ro.observe(el.parentElement ?? el)
    }
  },
  updated (el, binding) {
    const s = states.get(el)
    if (s) s.min = minOf(binding)
    refit(el)
  },
  unmounted (el) {
    states.get(el)?.ro?.disconnect()
    states.delete(el)
  }
}

export default vFitText
