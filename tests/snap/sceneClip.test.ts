// 21 Dec 2026: the board's frame reaches past the scene's edge on a phone, and
// a dialog control taking focus scrolled the clipped scene 48 px sideways for
// good (board and left HUD cut off). The scene must be unscrollable.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = readFileSync(join(__dirname, '..', '..', 'src', 'views', 'SnapScene.vue'), 'utf8')

describe('snap scene clipping', () => {
  it('clips with overflow: clip and undoes any scroll on older browsers', () => {
    const rule = src.slice(src.indexOf('\n.snap-scene\n'), src.indexOf('\n.snap-input'))
    expect(rule).toMatch(/overflow: clip/)
    expect(src).toMatch(/@scroll="onSceneScroll"/)
    expect(src).toMatch(/el\.scrollTo\(0, 0\)/)
  })
})
