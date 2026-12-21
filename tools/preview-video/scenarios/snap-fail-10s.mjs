// FAIL, 10 s (#vid-3): "so close" on world 6's table. A double puts us 3
// against 1; cut to our full-power shot, which drives the egg's last puck to
// the top edge, where it stops, while ours flies off; the egg takes the last
// one. It ends on the loss, the board one puck from won.
import { STORIES, at, boot, cutTo, drag, stage, state, until } from './_snap.mjs'

const story = STORIES.fail
const STAGE = 'w6-1'
const CUTS = [2.8, 7.3]

export default {
  id: 'snap-fail-10s',
  label: 'so close, short',
  async setup(ctx) {
    await boot(ctx, STAGE)
    await stage(ctx, story)
    await ctx.wait(300)
  },
  async record(ctx) {
    const s = story.shots
    ctx.beat('poster')
    await drag(ctx, s[0], { pullMs: 480, holdMs: 100 })
    await until(ctx, CUTS[0]); ctx.log.info(`beat 1 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 2) // straight to the mistake
    await ctx.wait(150)
    await drag(ctx, s[2], { pullMs: 750, holdMs: 250 })
    ctx.beat('mistake')
    await until(ctx, CUTS[1]); ctx.log.info(`beat 2 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 3) // the egg's finish
    await ctx.stepUntil(() => /** @type {any} */ (window).__snap.phase() === 'game_over', { timeoutMs: 5000 })
    ctx.log.info(`verdict @${at(ctx)}: ${await state(ctx)}`)
  }
}
