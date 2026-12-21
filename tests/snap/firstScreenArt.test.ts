import { describe, expect, it } from 'vitest'

// #hot-1: the scene waits for the board art its first frames requested, and
// only that (after the first screen the tracker is off).
const fakeImg = (complete: boolean) => {
  let decoded = false
  const img = { complete, naturalWidth: complete ? 10 : 0, decode: () => { decoded = true; return Promise.resolve() } }
  return { img: img as unknown as HTMLImageElement, wasDecoded: () => decoded }
}

describe('first-screen board art (#hot-1)', () => {
  it('waits for pictures still loading, not for ones already in, and stops after the first screen', async () => {
    const m = await import('@/game/snap/render/firstScreenArt')
    const loading = fakeImg(false)
    const done = fakeImg(true)
    m.noteFirstScreenArt(loading.img)
    m.noteFirstScreenArt(done.img)
    await m.firstScreenArtSettled()
    expect(loading.wasDecoded()).toBe(true)
    expect(done.wasDecoded()).toBe(false)
    m.closeFirstScreenArt()
    const late = fakeImg(false)
    m.noteFirstScreenArt(late.img)
    await m.firstScreenArtSettled()
    expect(late.wasDecoded()).toBe(false)
  })
})
