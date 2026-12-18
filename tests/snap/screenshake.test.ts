// The screen shake moves the stage by whole device pixels only: a fractional
// offset resamples the board canvas and blurs it for the whole shake.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useScreenshake } from '@/use/useScreenshake'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('screen shake', () => {
  it('offsets are whole device pixels at 3×, and it ends at rest with no eased return', () => {
    vi.stubGlobal('devicePixelRatio', 3)
    let frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return 1 })
    let now = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const { shakeStyle, triggerShake } = useScreenshake()
    triggerShake('strong')
    const seen: number[] = []
    for (let i = 0; i < 60 && frames.length; i++) {
      now += 16
      const due = frames
      frames = []
      for (const f of due) f(now)
      const m = String(shakeStyle.value.transform).match(/translate\((-?[\d.e-]+)px, (-?[\d.e-]+)px\)/)!
      seen.push(Number(m[1]), Number(m[2]))
    }
    expect(seen.some((v) => v !== 0)).toBe(true)
    for (const v of seen) expect(Math.abs(v * 3 - Math.round(v * 3))).toBeLessThan(1e-9)
    expect(shakeStyle.value).toEqual({ transform: 'translate(0px, 0px)', transition: 'none' })
  })
})
