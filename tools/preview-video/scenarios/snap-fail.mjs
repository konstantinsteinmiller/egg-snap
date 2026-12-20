// FAIL, "so close" (#base-89), 18 s in cut beats: a double puts the player
// 3 against 1, the egg answers, the player's full-power shot drives the egg's
// last puck to the top edge, where it stops, while ours flies off, and the
// egg takes the last one. Then straight back in: the stage starts again.
import { STORIES, at, boot, cutTo, drag, stage, state, until } from './_snap.mjs'

const story = STORIES.fail
const CUTS = [3.0, 6.1, 10.6, 15.6]

export default {
  id: 'snap-fail',
  label: 'so close',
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
    await ctx.wait(200)
    await drag(ctx, s[2], { pullMs: 800, holdMs: 300 }) // a long, sure pull: the mistake
    ctx.beat('mistake')
    await until(ctx, CUTS[2]); ctx.log.info(`beat 3 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, story, 3) // the egg's finish
    await ctx.stepUntil(() => /** @type {any} */ (window).__snap.phase() === 'game_over', { timeoutMs: 4000 })
    ctx.log.info(`verdict @${at(ctx)}: ${await state(ctx)}`)
    await until(ctx, CUTS[3])
    // Back in: the stage again, a fresh pull already under way.
    // (The game alternates the opener after a loss, so the turn is handed to
    // the player: the clip shows the retry's first pull.)
    await ctx.evaluate((id) => /** @type {any} */ (window).__snap.loadStage(id), story.stage)
    await stage(ctx, story) // at once: the stage's own 5 v 5 never shows
    await cutTo(ctx, story, 0)
    await ctx.wait(250)
    await drag(ctx, s[0], { pullMs: 1100, holdMs: 900 })
    ctx.log.info(`retry @${at(ctx)}: ${await state(ctx)}`)
  }
}
