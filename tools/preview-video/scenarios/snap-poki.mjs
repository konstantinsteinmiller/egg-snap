// Poki's animated thumbnail (#base-89): square, 5 s, 60 fps, two scenes from
// the comeback story. Already pulling on frame 0: the double sends two
// enemies off the table; cut; the long diagonal takes the last one.
import { STORIES, at, boot, cutTo, drag, stage, state, until } from './_snap.mjs'

const story = STORIES.success
export default {
  id: 'snap-poki',
  label: 'double, then the winner',
  async setup(ctx) {
    await boot(ctx, story.stage)
    await stage(ctx, story)
    await cutTo(ctx, story, 2)
    await ctx.wait(300)
  },
  async record(ctx) {
    const s = story.shots
    ctx.beat('poster')
    await drag(ctx, s[2], { pullMs: 420, holdMs: 80 })
    await until(ctx, 2.35); ctx.log.info(`scene 1 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 4)
    await drag(ctx, s[4], { pullMs: 400, holdMs: 80 })
    await until(ctx, 4.9); ctx.log.info(`scene 2 @${at(ctx)}: ${await state(ctx)}`)
  }
}
