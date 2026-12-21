// FAIL, 30 s (#vid-3): a different story from the 18 s one: a won round, then
// "so close" in another world, and straight back in. World 1: the double, the
// egg's near miss, our winner. Cut to world 6: a double puts us 3 against 1,
// the egg answers, our full-power shot stops its last puck at the top edge
// while ours flies off, the egg takes the last one, and the stage starts again
// with a fresh pull under way.
import { STORIES, at, boot, cutTo, drag, stage, state, switchTo, until, visit } from './_snap.mjs'

const won = STORIES.success
const lost = STORIES.fail
const FIRST = 'w1-1'
const SECOND = 'w6-1'

export default {
  id: 'snap-fail-30s',
  label: 'a win, then so close',
  async setup(ctx) {
    await boot(ctx, SECOND)
    await visit(ctx, FIRST)
    await stage(ctx, won)
    await cutTo(ctx, won, 2)
    await ctx.wait(300)
  },
  async record(ctx) {
    ctx.beat('poster')
    await drag(ctx, won.shots[2], { pullMs: 480, holdMs: 100 })
    await until(ctx, 3.3); ctx.log.info(`won 1 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, won, 3) // the egg's near miss
    await until(ctx, 6.0); ctx.log.info(`won 2 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, won, 4)
    await ctx.wait(120)
    await drag(ctx, won.shots[4], { pullMs: 520, holdMs: 120 })
    await ctx.stepUntil(() => /** @type {any} */ (window).__snap.phase() === 'game_over', { timeoutMs: 4000 })
    ctx.log.info(`won @${at(ctx)}: ${await state(ctx)}`)
    await until(ctx, 10.2)
    // So close, in world 6.
    const s = lost.shots
    await switchTo(ctx, SECOND, lost, 0)
    ctx.beat('next')
    await ctx.wait(150)
    await drag(ctx, s[0], { pullMs: 500, holdMs: 100 })
    await until(ctx, 13.2); ctx.log.info(`lost 1 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, lost, 1) // the egg's reply
    await until(ctx, 16.3); ctx.log.info(`lost 2 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, lost, 2)
    await ctx.wait(200)
    await drag(ctx, s[2], { pullMs: 800, holdMs: 300 }) // a long, sure pull: the mistake
    ctx.beat('mistake')
    await until(ctx, 20.8); ctx.log.info(`lost 3 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, lost, 3) // the egg's finish
    await ctx.stepUntil(() => /** @type {any} */ (window).__snap.phase() === 'game_over', { timeoutMs: 5000 })
    ctx.log.info(`verdict @${at(ctx)}: ${await state(ctx)}`)
    await until(ctx, 26.6)
    // Back in: the stage again, a fresh pull already under way.
    await switchTo(ctx, SECOND, lost, 0)
    await ctx.wait(250)
    await drag(ctx, s[0], { pullMs: 1300, holdMs: 1400 })
    ctx.log.info(`retry @${at(ctx)}: ${await state(ctx)}`)
  }
}
