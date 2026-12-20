// The painted board frame (#base-114): drawn round the default board only,
// corners on the frame's outer square, every edge covered without a gap, and
// the edge repeats kept close to the corners' scale (stretched rivets read as
// ovals).
import { afterEach, describe, expect, it } from 'vitest'
import { PAINTED_FRAME_SKIN, renderBoard, setBoardFrameArt } from '@/game/snap/render/boardRenderer'
import { createVfx } from '@/game/snap/render/vfx'
import { createRecorder } from './helpers/recordingContext'

const ART = { img: { width: 492, height: 480 } as unknown as HTMLImageElement, border: 0.15, inset: 0.27 }
const RECT = { x: 20, y: 20, size: 340, cell: 42.5 }

const draw = (boardSkin: string) => {
  const rec = createRecorder()
  renderBoard(rec.ctx, 380, 380, {
    rect: RECT, units: 8, world: null, vfx: createVfx(),
    boardSkin, time: 0, hint: null, selectedId: -1
  })
  return rec.log.filter((l) => l.startsWith('drawImage(')).map((l) => l.slice(10, -1).split(',').slice(-8).map(Number))
}

afterEach(() => setBoardFrameArt(null))

describe('painted board frame', () => {
  it('is drawn only on the default board, and only once the art is set', () => {
    expect(draw(PAINTED_FRAME_SKIN)).toHaveLength(0)
    setBoardFrameArt(ART)
    expect(draw(PAINTED_FRAME_SKIN).length).toBeGreaterThan(4)
    expect(draw('marble')).toHaveLength(0)
  })

  it('puts the corners on the outer square and covers every edge without a gap', () => {
    setBoardFrameArt(ART)
    const calls = draw(PAINTED_FRAME_SKIN) // [sx, sy, sw, sh, dx, dy, dw, dh]
    const pad = RECT.cell * 0.32
    const t = pad / (1 - ART.inset)
    const ox = RECT.x - pad
    const o = RECT.size + pad * 2
    // The corners come last, over the edges' ends (feathered in a browser).
    const corners = calls.slice(-4).map((c) => [c[4], c[5], c[6], c[7]])
    expect(corners).toEqual([
      [ox, ox, t, t].map((v) => Math.round(v * 1000) / 1000),
      [ox + o - t, ox, t, t].map((v) => Math.round(v * 1000) / 1000),
      [ox, ox + o - t, t, t].map((v) => Math.round(v * 1000) / 1000),
      [ox + o - t, ox + o - t, t, t].map((v) => Math.round(v * 1000) / 1000)
    ])
    // Top edge: the repeats sharing the outer top line, end to end.
    const top = calls.slice(0, -4).filter((c) => Math.abs(c[5]! - ox) < 0.01).sort((a, b) => a[4]! - b[4]!)
    let reach = ox + t
    for (const c of top) {
      expect(c[4]!).toBeLessThanOrEqual(reach + 0.01)
      reach = Math.max(reach, c[4]! + c[6]!)
    }
    expect(reach).toBeGreaterThanOrEqual(ox + o - t - 0.01)
  })

  it('keeps each edge repeat within 30 % of the corners\' scale', () => {
    setBoardFrameArt(ART)
    const calls = draw(PAINTED_FRAME_SKIN).slice(0, -4)
    for (const [sw, sh, , , , , dw, dh] of calls.map((c) => [c[2], c[3], 0, 0, 0, 0, c[6], c[7]])) {
      const along = Math.max(dw! / sw!, dh! / sh!)
      const across = Math.min(dw! / sw!, dh! / sh!)
      expect(along / across).toBeLessThan(1.3)
    }
  })
})
