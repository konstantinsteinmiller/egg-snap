import { describe, expect, it } from 'vitest'
import { buildPassTrack } from '@/game/snap/passTrack'

describe('battle pass tier track (#base-113)', () => {
  it('snakes: left to right, down, right to left', () => {
    const n = buildPassTrack(30, 5, 0, 0)
    expect(n.slice(0, 5).map((x) => [x.row, x.col])).toEqual([[1, 1], [1, 2], [1, 3], [1, 4], [1, 5]])
    expect(n.slice(5, 10).map((x) => [x.row, x.col])).toEqual([[2, 5], [2, 4], [2, 3], [2, 2], [2, 1]])
    expect(n.slice(0, 6).map((x) => x.link)).toEqual(['right', 'right', 'right', 'right', 'down', 'left'])
    expect(n[9].link).toBe('down')
    expect(n[29].link).toBeNull()
  })

  it('every tier is next to the one before it (no jumps in the path)', () => {
    for (const cols of [5, 10]) {
      const n = buildPassTrack(30, cols, 0, 0)
      const cells = new Set(n.map((x) => `${x.row},${x.col}`))
      expect(cells.size).toBe(30)
      for (let i = 1; i < n.length; i++) {
        const d = Math.abs(n[i].row - n[i - 1].row) + Math.abs(n[i].col - n[i - 1].col)
        expect(d).toBe(1)
      }
    }
  })

  it('fills the path up to the reached tiers, then by the XP toward the next', () => {
    const n = buildPassTrack(30, 5, 3, 0.4)
    expect(n.slice(0, 5).map((x) => x.fill)).toEqual([1, 1, 0.4, 0, 0])
    expect(buildPassTrack(30, 5, 0, 0.25)[0].fill).toBe(0)
    expect(buildPassTrack(30, 5, 1, 2)[0].fill).toBe(1)
    expect(buildPassTrack(30, 5, 30, 0).every((x) => x.link === null || x.fill === 1)).toBe(true)
  })
})
