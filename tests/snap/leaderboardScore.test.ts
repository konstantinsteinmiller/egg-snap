import { describe, expect, it } from 'vitest'
import { snapRankFlair, snapRankScore } from '@/game/snap/leaderboard'

describe('Snap leaderboard score (#base-87)', () => {
  it('ranks lifetime wins, cleans junk from a restored save', () => {
    expect(snapRankScore({ wins: 12 })).toBe(12)
    expect(snapRankScore({ wins: -3 })).toBe(0)
    expect(snapRankScore({ wins: Number.NaN })).toBe(0)
  })
  it('flair is the total of stars, each capped at 3', () => {
    expect(snapRankFlair({ stars: { w1_1: 3, w1_2: 2, w2_1: 9 as number } })).toBe(8)
    expect(snapRankFlair({ stars: {} })).toBe(0)
  })
})
