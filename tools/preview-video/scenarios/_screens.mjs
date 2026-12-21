// #Screen-1: short takes whose PNG frames (--keep-frames) are the store
// screenshots. Each take stages a board and plays one shot; the best frame is
// picked from the frames afterwards (tools/preview-video/screens.mjs).
import { STORIES, boot, cutTo, drag, stage } from './_snap.mjs'

/** The king egg's stage (w4-5): our shot takes the king and one more off
 *  (found through the real sim, holds at ±1.2° and ±4 %: scripts/preview-video-design/boss.mts). */
export const BOSS = {
  stage: 'w4-5',
  player: [[3.6, 4.9], [5.3, 5.9], [2.1, 6.4]],
  npc: [[4.3, 1.7], [2.9, 1.1], [5.7, 1.2], [6.6, 2.6]],
  shots: [{ by: ['p', 0], deg: 292, power: 0.9 }],
  states: [{ p: [[3.6, 4.9], [5.3, 5.9], [2.1, 6.4]], n: [[4.3, 1.7], [2.9, 1.1], [5.7, 1.2], [6.6, 2.6]] }]
}

/** One shot of a story on a stage: staged at the board before shot `i`. */
export const take = ({ id, stageId, story, i, pullMs = 600, holdMs = 150 }) => ({
  id,
  label: `${stageId} shot ${i}`,
  async setup(ctx) {
    await boot(ctx, stageId)
    await stage(ctx, story)
    await cutTo(ctx, story, i)
    await ctx.wait(400)
  },
  async record(ctx) {
    ctx.beat('poster')
    await ctx.wait(150)
    await drag(ctx, story.shots[i], { pullMs, holdMs })
    await ctx.stepUntil(() => !(/** @type {any} */ (window).__snap.shotPuck?.()), { timeoutMs: 3500 })
  }
})

export { STORIES }
