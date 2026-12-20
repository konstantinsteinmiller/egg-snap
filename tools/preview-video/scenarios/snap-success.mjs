// SUCCESS, "the comeback" (#base-89), 18 s in five cut beats: score up the
// middle, the egg knocks that puck off, a double, the egg's near miss leaves
// our puck at the edge, and that puck takes the last enemy. Each beat starts
// from the board exactly as the sim left the one before.
import { STORIES, at, boot, cutTo, drag, stage, state, until } from './_snap.mjs'

const story = STORIES.success
// Cut times (s of video): each beat ends once its outcome has read.
const CUTS = [2.9, 6.0, 9.4, 12.2]

export default {
  id: 'snap-success',
  label: 'the comeback',
  async setup(ctx) {
    await boot(ctx, story.stage)
    await stage(ctx, story)
    await ctx.wait(300)
  },
  async record(ctx) {
    const s = story.shots
    ctx.beat('poster')
    await drag(ctx, s[0], { pullMs: 550, holdMs: 120 })
    await until(ctx, CUTS[0]); ctx.log.info(`beat 1 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 1) // the egg's reply
    await until(ctx, CUTS[1]); ctx.log.info(`beat 2 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 2)
    await ctx.wait(150)
    await drag(ctx, s[2], { pullMs: 550, holdMs: 120 })
    ctx.beat('double')
    await until(ctx, CUTS[2]); ctx.log.info(`beat 3 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 3) // the egg's near miss
    await until(ctx, CUTS[3]); ctx.log.info(`beat 4 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 4)
    await ctx.wait(150)
    await drag(ctx, s[4], { pullMs: 600, holdMs: 150 })
    ctx.beat('payoff')
    await ctx.stepUntil(() => /** @type {any} */ (window).__snap.phase() === 'game_over', { timeoutMs: 4000 })
    ctx.log.info(`verdict @${at(ctx)}: ${await state(ctx)}`)
  }
}
