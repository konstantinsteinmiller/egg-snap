// #base-52: the preview-video clean feed has no HUD rows, so the board grows
// into the frame (the square Poki clip had it at ~58 %); the player's layout
// is unchanged.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { snapLayout } from '@/game/snap/layout'

describe('clean-feed layout', () => {
  it('fills the square clip and keeps the board inside the frame', () => {
    const base = snapLayout(540, 540)
    const clean = snapLayout(540, 540, true)
    expect(clean.side / 540).toBeGreaterThan(0.75)
    expect(clean.side).toBeGreaterThan(base.side)
    expect(clean.top + clean.side).toBeLessThanOrEqual(540)
    expect(clean.egg.top).toBeGreaterThanOrEqual(0)
  })
  it('leaves the game itself alone', () => {
    for (const [w, h] of [[390, 844], [1280, 800], [540, 540]]) expect(snapLayout(w, h)).toEqual(snapLayout(w, h, false))
    const scene = readFileSync(join(__dirname, '..', '..', 'src', 'views', 'SnapScene.vue'), 'utf8')
    expect(scene).toContain('snapLayout(W.value, H.value, CLEAN_FEED)')
  })
})
