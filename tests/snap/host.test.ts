// The big egg at the 3D table: its place on a landscape screen (view/hostSpot.ts) and the cracks in its shell (view3d/cracks.ts).
import { describe, expect, it } from 'vitest'
import { snapLayout } from '@/game/snap/layout'
import { bodyX, boardBox, HOST_BOX, HOST_FEET, HOST_HALF, hostBox, hostSpot, hudLeft, reachOf } from '@/game/snap/view/hostSpot'
import { fitCamera, project, scaleAt, unproject } from '@/game/snap/view/projection'
import { SLAB } from '@/game/snap/view3d/slab'
import { crackGeometry, CRACKS, GROW } from '@/game/snap/view3d/cracks'

const SIZES = [[1280, 720], [836, 470], [844, 390], [932, 430], [1100, 560], [1024, 768], [1920, 1080], [667, 375]] as const

describe('its place on a landscape screen', () => {
  it.each(SIZES)('%i × %i: beside its own half, off the board, clear of the buttons', (W, H) => {
    const L = snapLayout(W, H), s = hostSpot(W, H, L), c = fitCamera(8, boardBox(W, H, L.side), { reach: reachOf(W, H) })
    const row = unproject(c, s.x - L.left, s.y - L.top, -SLAB).y; expect(row).toBeGreaterThan(2); expect(row).toBeLessThan(4.3)
    const frame = project(c, -0.75, row, -SLAB).x + L.left; const x = bodyX(c, L.left, s.x, s.r, scaleAt(c, 0, row, -SLAB)); expect(s.x + HOST_FEET * s.r).toBeLessThanOrEqual(frame + 1); expect(x - HOST_HALF * s.r).toBeGreaterThanOrEqual(3)
    const b = hudLeft(H).at(-1)!, faceLeft = x - 0.75 * s.r; expect(faceLeft > b.r || s.y < b.t).toBe(true)
    if (H >= 390) expect(s.r / L.side).toBeGreaterThanOrEqual(0.12) // still a face one sees
  })
  it('the 3D view reads the same spot back from its box', () => {
    for (const [W, H] of SIZES) { const s = hostSpot(W, H, snapLayout(W, H)), b = hostBox(s); expect(b.left + b.w / 2).toBeCloseTo(s.x, -0.5); expect(b.top + b.h).toBeCloseTo(s.y, -0.5); expect(b.h / HOST_BOX).toBeCloseTo(s.r, 0) }
  })
})

describe('the cracks', () => {
  it('open one after the other, all of them before it bursts, and never over the eyes', () => {
    const at = CRACKS.map((c) => c.at); expect([...at].sort((a, b) => a - b)).toEqual(at); expect(at[0]).toBeGreaterThan(0); expect(at.at(-1)! + GROW).toBeLessThanOrEqual(1 + GROW)
    for (const c of CRACKS) for (const [az, y] of c.pts) expect(Math.abs(az) < 0.6 && y > 0.75 && y < 1.45, `${az} ${y}`).toBe(false)
  })
  it('lie on the shell: every point a hair over it', () => {
    const p = crackGeometry().attributes.position!
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (y - 0.93) / (y > 0.93 ? 1.47 : 1.02), R = Math.hypot(Math.hypot(p.getX(i), p.getZ(i)), k); expect(R).toBeGreaterThan(1.004); expect(R).toBeLessThan(1.02) }
  })
})
