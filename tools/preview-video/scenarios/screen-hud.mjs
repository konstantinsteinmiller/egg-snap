// #Screen-1, WITH the HUD: world 2's conveyor workshop, the stage's own
// opening board, a full-power pull held on the middle puck (pull band, arrow
// and guide on screen), the menus of a player some stages in.
const SNAP = () => /** @type {any} */ (window).__snap
export default {
  id: 'screen-hud',
  label: 'w2-4 opening pull, HUD on',
  async setup(ctx) {
    await ctx.waitFor(() => !!(/** @type {any} */ (window).__snap?.phase), null, { timeout: 90_000 })
    await ctx.waitFor(() => ['player_turn', 'tap_to_start'].includes(/** @type {any} */ (window).__snap.phase()), null, { timeout: 90_000 })
    await ctx.evaluate(() => { const s = /** @type {any} */ (window).__snap; s.finishTutorial(); s.setLevel(9); s.setCoins(1240) })
    await ctx.evaluate(() => /** @type {any} */ (window).__snap.loadStage('w2-4'))
    await ctx.wait(1500)
    for (let i = 0; i < 3 && await ctx.page.$('.idea-overlay'); i++) { await ctx.page.keyboard.press('Escape'); await ctx.wait(400) }
    await ctx.waitFor(() => /** @type {any} */ (window).__snap.phase() === 'player_turn', null, { timeout: 20_000 })
    await ctx.evaluate(() => { const m = /** @type {any} */ (window).__snap.match(); m.idleSince = 1e9 })
    await ctx.wait(2500) // the turn banner goes
  },
  async record(ctx) {
    ctx.beat('poster')
    // The middle back-row puck, pulled straight down: the shot aims up the board.
    const p = await ctx.evaluate(() => {
      const ps = /** @type {any} */ (window).__snap.playerPucks()
      return ps.slice().sort((a, b) => Math.abs(a.x - 4) - Math.abs(b.x - 4) + (b.y - a.y) * 0.01)[0]
    })
    const at = (d) => ctx.evaluate(([x, y]) => /** @type {any} */ (window).__snap.toClient(x, y), [p.x + 0.35 * d, p.y + d])
    const s0 = await at(0)
    await ctx.page.mouse.move(s0.x, s0.y)
    await ctx.page.mouse.down()
    for (let f = 1; f <= 24; f++) {
      const c = await at(2.1 * (1 - (1 - f / 24) ** 2))
      await ctx.page.mouse.move(c.x, c.y)
      await ctx.wait(1000 / ctx.fps)
    }
    await ctx.wait(1200) // held: the frames to pick from
    await ctx.page.mouse.up()
  }
}
