// Egg Surprise (owner 27 Dec 2026): a broken one leaves half a shell and Tock, the wind-up toy (view3d/hatch.ts); and
// the close-up of an egg teetering on the edge (view3d/closeUp.ts).
import { existsSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PUCK_SKIN_MAP } from '@/game/snap/cosmetics'
import type { Puck } from '@/game/snap/types'
import { CLOSE_IN, CLOSE_S, closeUpAt } from '@/game/snap/view3d/closeUp'
import { HATCHES, HATCH_AT, HATCH_S, Hatchery, hatchPose } from '@/game/snap/view3d/hatch'

const puck = (over: Partial<Puck>): Puck => ({ id: 1, skin: 'egg-surprise', radius: 0.4, falling: true, fallT: 0, ...over }) as Puck

describe('Egg Surprise', () => {
  it('is a skin of the shop, and what it leaves has models in both weights', () => {
    for (const [skin, h] of Object.entries(HATCHES)) {
      expect(PUCK_SKIN_MAP[skin]?.egg).toBe(true)
      for (const id of [h.shell, h.toy]) for (const f of [`eggs/${id}.egg`, `eggs/${id}.webp`, `lo/${id}.egg`]) { expect(existsSync(`public/models/${f}`), f).toBe(true); expect(statSync(`public/models/${f}`).size, f).toBeLessThan(80_000) }
      expect(PUCK_SKIN_MAP[h.toy]).toBeUndefined() // the toy is no skin
    }
  })
  it('breaks open half way through its fall, once, and stays gone; other skins never do', () => {
    const h = new Hatchery()
    expect(h.fell(puck({ fallT: HATCH_AT - 0.01 }), 10, 1, 2, 3)).toBe(false)
    expect(h.fell(puck({ fallT: HATCH_AT }), 10, 1, 2, 3)).toBe(true)
    expect(h.fell(puck({ fallT: 0.9 }), 10.2, 1, 2, 3)).toBe(true)
    expect(h.fell(puck({ id: 2, skin: 'egg-knight', fallT: 0.9 }), 10, 0, 0, 0)).toBe(false)
    const seen: number[] = []; h.each(10.5, (q, t) => { seen.push(q.id); expect(t).toBeCloseTo(0.5) }); expect(seen).toEqual([1])
    h.each(10.01 + HATCH_S, () => { throw new Error('it is gone by then') })
  })
  it('the toy pops out, hops, and never sinks into the ground; with reduced motion it only stands there', () => {
    let top = 0
    for (let t = 0; t < HATCH_S; t += 0.01) { const q = hatchPose(t)!; expect(q.up).toBeGreaterThanOrEqual(-1e-9); expect(q.size).toBeGreaterThanOrEqual(0); top = Math.max(top, q.up) }
    expect(top).toBeGreaterThan(1)
    expect(hatchPose(HATCH_S)).toBeNull()
    expect(hatchPose(0.3, true)).toMatchObject({ yaw: 0, tall: 1 })
  })
})

describe('the close-up of a teetering egg', () => {
  it('never goes in on the big egg (owner 28 Dec 2026: annoying after the first time)', () => {
    expect(readFileSync('src/views/SnapScene.vue', 'utf8')).not.toMatch(/\.closeUp\(/)
    expect(readFileSync('src/game/snap/view3d/index.ts', 'utf8')).toMatch(/closeUp\(piece: number\)/)
  })
  it('goes in, holds and comes back within a second, never past the stage\'s edges', () => {
    const W = 1280, H = 720, at = { x: 170, y: 330 }
    expect(CLOSE_S).toBeLessThanOrEqual(1)
    for (let t = 0; t < CLOSE_S; t += 0.02) {
      const q = closeUpAt(t, at, W, H)!
      expect(q.scale).toBeGreaterThanOrEqual(1); expect(q.x).toBeLessThanOrEqual(0); expect(q.y).toBeLessThanOrEqual(0)
      expect(q.x + W * q.scale).toBeGreaterThanOrEqual(W - 1e-6); expect(q.y + H * q.scale).toBeGreaterThanOrEqual(H - 1e-6)
    }
    const full = closeUpAt(CLOSE_IN + 0.1, at, W, H)!
    expect(full.scale).toBeCloseTo(1.9)
    expect(full.scale * at.x + full.x).toBeLessThan(W * 0.5) // the egg is on screen
    expect(full.scale * at.x + full.x).toBeGreaterThan(at.x)
    expect(closeUpAt(CLOSE_S, at, W, H)).toBeNull()
  })
})
