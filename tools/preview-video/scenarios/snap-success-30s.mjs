// SUCCESS, 30 s (#vid-3): a different story from the 18 s one: a lost round,
// then the comeback in another world. World 1: our double puts us 3 against
// 1, then the full-power shot that stops the egg's puck at the edge while ours
// flies off, and the egg takes the last one. Cut to world 5's magnet table:
// the whole comeback, five beats, up to the shot that takes the egg's last
// puck, then the egg's wail.
import { STORIES, at, boot, cutTo, drag, stage, state, switchTo, until, visit } from './_snap.mjs'

const lost = STORIES.fail
const won = STORIES.success
const FIRST = 'w1-1'
const SECOND = 'w5-3'

export default {
  id: 'snap-success-30s',
  label: 'lost, then the comeback',
  async setup(ctx) {
    await boot(ctx, SECOND)
    await visit(ctx, FIRST)
    await stage(ctx, lost)
    await ctx.wait(300)
  },
  async record(ctx) {
    ctx.beat('poster')
    await drag(ctx, lost.shots[0], { pullMs: 480, holdMs: 100 })
    await until(ctx, 2.8); ctx.log.info(`lost 1 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, lost, 2)
    await ctx.wait(150)
    await drag(ctx, lost.shots[2], { pullMs: 750, holdMs: 250 })
    await until(ctx, 7.3); ctx.log.info(`lost 2 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, lost, 3) // the egg's finish
    await ctx.stepUntil(() => /** @type {any} */ (window).__snap.phase() === 'game_over', { timeoutMs: 5000 })
    ctx.log.info(`lost @${at(ctx)}: ${await state(ctx)}`)
    // A breath on the loss, then the comeback in world 5. The beats count from
    // the switch: the egg's finish lands a little later or earlier per size.
    await ctx.wait(700)
    const s = won.shots
    await switchTo(ctx, SECOND, won, 0)
    const t0 = ctx.frame() / ctx.fps
    ctx.beat('comeback')
    await ctx.wait(150)
    await drag(ctx, s[0], { pullMs: 500, holdMs: 100 })
    await until(ctx, t0 + 3.05); ctx.log.info(`won 1 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, won, 1) // the egg's reply
    await until(ctx, t0 + 6.1); ctx.log.info(`won 2 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, won, 2)
    await ctx.wait(150)
    await drag(ctx, s[2], { pullMs: 550, holdMs: 120 })
    ctx.beat('double')
    await until(ctx, t0 + 9.5); ctx.log.info(`won 3 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, won, 3) // the egg's near miss
    await until(ctx, t0 + 12.2); ctx.log.info(`won 4 @${at(ctx)}: ${await state(ctx)}`)
    await cutTo(ctx, won, 4)
    await ctx.wait(150)
    await drag(ctx, s[4], { pullMs: 600, holdMs: 150 })
    ctx.beat('payoff')
    await ctx.stepUntil(() => /** @type {any} */ (window).__snap.phase() === 'game_over', { timeoutMs: 4000 })
    ctx.log.info(`verdict @${at(ctx)}: ${await state(ctx)}`)
  }
}
