import { describe, expect, it } from 'vitest'
import { ribbonInkEm } from '@/use/ribbonInk'

// The display face 'Angry' (upm 2048): ascent 1921, descent 436, cap 1603.
const angry = (px: number, inkAsc: number, inkDesc: number) => ({
  actualBoundingBoxAscent: inkAsc * px,
  actualBoundingBoxDescent: inkDesc * px,
  fontBoundingBoxAscent: (1921 / 2048) * px,
  fontBoundingBoxDescent: (436 / 2048) * px
})

describe('ribbonInkEm (owner 21 Dec 2026: labels centred on the ribbon band)', () => {
  it('moves caps that sit above the line-box centre down by their offset', () => {
    // caps from the baseline to the cap height: 0.029em above the line-box centre
    const em = ribbonInkEm(angry(32, 1603 / 2048, 0), 32)!
    expect(em).toBeCloseTo(((1603 - (1921 - 436)) / 2) / 2048, 4)
    expect(em).toBeGreaterThan(0.02)
    expect(em).toBeLessThan(0.04)
  })

  it('is independent of the font size (an em offset)', () => {
    expect(ribbonInkEm(angry(12, 0.78, 0.02), 12)).toBeCloseTo(ribbonInkEm(angry(60, 0.78, 0.02), 60)!, 6)
  })

  it('moves ink that hangs low (a descender-heavy fallback face) up', () => {
    expect(ribbonInkEm(angry(20, 0.5, 0.3), 20)!).toBeLessThan(0)
  })

  it('gives up (null → CSS fallback) on empty or broken metrics', () => {
    expect(ribbonInkEm(angry(20, 0, 0), 20)).toBeNull()
    expect(ribbonInkEm({ ...angry(20, 0.7, 0), fontBoundingBoxAscent: Number.NaN }, 20)).toBeNull()
    expect(ribbonInkEm(angry(20, 0.7, 0), 0)).toBeNull()
  })
})
