// @vitest-environment node
// Balance harness (#base-7): the playout reproduces the 17 Dec 2026
// evaluation baseline (straight-shot bot vs the old NPC at level 1 on the
// classic board: 77 % when it opens). Full sample: `pnpm balance classic --npc legacy`.
import { describe, expect, it } from 'vitest'
import { classicStage } from '@/game/snap/stages'
import { playMatch, randomBot, straightBot } from '@/game/snap/sim/bots'

describe('balance playout', () => {
  it('reproduces the straight-shot baseline against the old NPC', () => {
    const stage = classicStage(8)
    let wins = 0
    let firstKills = 0
    const N = 300
    for (let i = 0; i < N; i++) {
      const r = playMatch({ stage, bot: straightBot, seed: 1 + i * 7919, playerFirst: true, npcProfile: 'legacy', npcLevel: 1 })
      if (r.result === 'win') wins++
      if (r.firstShotKill) firstKills++
    }
    expect(wins / N).toBeGreaterThan(0.7)
    expect(wins / N).toBeLessThan(0.84)
    expect(firstKills / N).toBeGreaterThan(0.95)
  })

  it('a random bot rarely wins', () => {
    let wins = 0
    for (let i = 0; i < 100; i++) {
      if (playMatch({ stage: classicStage(8), bot: randomBot, seed: 5 + i, playerFirst: true, npcProfile: 'legacy' }).result === 'win') wins++
    }
    expect(wins).toBeLessThan(15)
  })
})
