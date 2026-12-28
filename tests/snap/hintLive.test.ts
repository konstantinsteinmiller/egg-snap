// The idle hint on a board that never stands still (Clank's arm, stage 10). It searched without a pause while the arm shut
// every lane, and the stage ran at 20 fps on a fast desktop (28 Dec 2026).
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { brainFor } from '@/game/snap/sim/ai/index'
import { beginHint, finishHint, hintFound, hintPending, workHint, type HintJob } from '@/game/snap/sim/ai/hint'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { getStage } from '@/game/snap/stages'

const atTurn = (id: string): SnapMatch => {
  const m = new SnapMatch({ stage: getStage(id), playerFirst: true, npcLevel: 1, brain: brainFor('planner'), rng: createRng(3) }); m.start(); while (m.phase !== 'player_turn') m.step(FIXED_DT); return m
}
/** Plays the whole search one step at a time; how many steps it took. */
const search = (job: HintJob): number => { let n = 0; while (hintPending(job)) { workHint(job, 1); if (++n > 400) throw new Error('the search never ends') } return n }

describe("the hint on Clank's board", () => {
  it('a search is short: no fan after a fruitless one, eight good shots are enough, one playout a step', () => {
    const m = atTurn('w2-5'); let found = 0
    for (let k = 0; k < 8; k++) {
      const job = beginHint(m.world, 'player', 5), lines = job.todo.length, n = search(job); expect(job.later.length).toBe(4); expect(n).toBeLessThanOrEqual(lines + 8 * 4)
      if (hintFound(job)) { found++; const h = finishHint(job)!; expect(h.play.ownLost).toBe(0); expect(h.play.hitEnemy).toBe(true) }
      for (let i = 0; i < 100; i++) m.step(FIXED_DT)
    }
    expect(found).toBeGreaterThan(0)
  })
  it('a board at rest is still searched to the end', () => { const job = beginHint(atTurn('w3-1').world, 'player', 5), lines = job.todo.length; expect(job.later).toHaveLength(0); expect(search(job)).toBeGreaterThanOrEqual(lines); expect(finishHint(job)!.play.hitEnemy).toBe(true) })
})
