// SUCCESS, 10 s (#vid-3): the comeback's last three beats on world 5's
// magnet table. Already pulling on frame 0: the double sends two enemies off,
// the egg's near miss leaves our puck at the edge, and that puck takes the
// last enemy.
import { STORIES, at, boot, cutTo, drag, stage, state, until } from './_snap.mjs'

const story = STORIES.success
const STAGE = 'w5-3'
const CUTS = [3.3, 6.0]

export default {
  id: 'snap-success-10s',
  label: 'double, near miss, the winner',
  async setup(ctx) {
    await boot(ctx, STAGE)
    await stage(ctx, story)
    await cutTo(ctx, story, 2)
    await ctx.wait(300)
  },
  async record(ctx) {
    const s = story.shots
    ctx.beat('poster')
    await drag(ctx, s[2], { pullMs: 480, holdMs: 100 })
    ctx.beat('double')
    await until(ctx, CUTS[0]); ctx.log.info(`beat 1 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 3) // the egg's near miss
    await until(ctx, CUTS[1]); ctx.log.info(`beat 2 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 4)
    await ctx.wait(120)
    await drag(ctx, s[4], { pullMs: 520, holdMs: 120 })
    ctx.beat('payoff')
    await ctx.stepUntil(() => /** @type {any} */ (window).__snap.phase() === 'game_over', { timeoutMs: 4000 })
    ctx.log.info(`verdict @${at(ctx)}: ${await state(ctx)}`)
  }
}
