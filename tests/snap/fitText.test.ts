// v-fit-text (#base-83): a label wider than its box shrinks to fit, never
// below its floor; one that fits is left alone. jsdom has no layout, so the
// box and text widths are stubbed.
import { describe, expect, it } from 'vitest'
import { fitTextTo } from '@/directives/fitText'

const label = (room: number, need: number, fontPx = 20): HTMLElement => {
  const el = document.createElement('span')
  el.style.fontSize = `${fontPx}px`
  document.body.appendChild(el)
  Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => room })
  // The text's width scales with the font size the directive sets.
  Object.defineProperty(el, 'scrollWidth', {
    configurable: true,
    get: () => need * (parseFloat(el.style.fontSize || `${fontPx}`) / fontPx)
  })
  // The directive resets the inline size before measuring: keep the base size
  // in a class-like rule instead.
  el.style.fontSize = ''
  const css = document.createElement('style')
  css.textContent = `span { font-size: ${fontPx}px }`
  document.head.appendChild(css)
  return el
}

describe('fitTextTo', () => {
  it('leaves a label that fits alone', () => {
    const el = label(200, 150)
    fitTextTo(el)
    expect(el.style.fontSize).toBe('')
  })

  it('shrinks a long label to its box', () => {
    const el = label(160, 200)
    fitTextTo(el)
    expect(parseFloat(el.style.fontSize)).toBeCloseTo(16, 1)
  })

  it('never goes below the floor; the box may then cut the rest', () => {
    const el = label(100, 200)
    fitTextTo(el)
    expect(parseFloat(el.style.fontSize)).toBeCloseTo(14, 1)
    fitTextTo(el, 0.6)
    expect(parseFloat(el.style.fontSize)).toBeCloseTo(12, 1)
  })

  it('grows back when the box gets wider again', () => {
    const el = label(160, 200)
    fitTextTo(el)
    Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => 400 })
    fitTextTo(el)
    expect(el.style.fontSize).toBe('')
  })
})
