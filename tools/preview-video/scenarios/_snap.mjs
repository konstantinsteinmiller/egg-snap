/**
 * ─── Driving Egg Snap for the preview clips (#base-89) ─────────────
 *
 * The stories are written down shot by shot. Each shot was found offline
 * through the real sim (the same `createWorld` / `launchPuck` / `stepWorld`
 * the game runs) and kept only if its outcome holds for ±1.2° of aim and ±4 %
 * of power, so the small rounding of a pointer drag can't change who falls.
 * A shot names its puck by side and staging index: ['p', 1] is the second
 * player puck as staged.
 *
 * The player's shots are real pointer drags: the pull band, the power arrow
 * and the guide are on screen, as a player sees them. The egg's shots are
 * handed to the match through its brain, so it still "thinks", aims and
 * reacts like in a real game.
 */

/** Board units are 8 × 8; y grows towards the player (bottom). Angles in degrees, 270 = straight up. */
export const STORIES = {
  success: {
    stage: 'w1-1',
    player: [[2.4, 6.2], [4.0, 6.8], [5.6, 6.3], [6.6, 7.2]],
    npc: [[2.2, 1.6], [3.8, 2.4], [4.6, 1.3], [6.0, 2.1]],
    shots: [
      { by: ['p', 1], deg: 268.5, power: 1 }, // up the middle: the centre enemy flies off the top
      { by: ['n', 2], deg: 66, power: 0.9 }, // the egg takes that puck back off the board
      { by: ['p', 2], deg: 241.5, power: 1 }, // a double: two enemies off at once
      { by: ['n', 3], deg: 159, power: 0.35 }, // a near miss: our puck stops at the left edge
      { by: ['p', 2], deg: 312, power: 1 } // and that puck takes the last enemy: the comeback
    ],
    // The board before each shot (and after the last), as the sim leaves it at rest.
    states: [
      {p: [[2.4, 6.2], [4, 6.8], [5.6, 6.3], [6.6, 7.2]], n: [[2.2, 1.6], [3.8, 2.4], [4.6, 1.3], [6, 2.1]]},
      {p: [[2.4, 6.2], [5.2191, 2.4894], [5.6, 6.3], [6.6, 7.2]], n: [[2.2, 1.6], null, [4.6, 1.3], [6, 2.1]]},
      {p: [[2.4, 6.2], null, [5.6, 6.3], [6.6, 7.2]], n: [[2.2, 1.6], null, [3.782, 3.0795], [6, 2.1]]},
      {p: [[2.4, 6.2], null, [4.7664, 2.7793], [6.6, 7.2]], n: [null, null, null, [6, 2.1]]},
      {p: [[2.4, 6.2], null, [0.7544, 5.6837], [6.6, 7.2]], n: [null, null, null, [4.4978, 1.4134]]},
      {p: [[2.4, 6.2], null, [5.3472, 2.38], [6.6, 7.2]], n: [null, null, null, null]}
    ]
  },
  fail: {
    stage: 'w1-1',
    player: [[2.6, 6.4], [4.2, 6.9], [5.8, 6.2]],
    npc: [[3.3, 1.9], [4.3, 2.4], [6.0, 1.5]],
    shots: [
      { by: ['p', 0], deg: 286, power: 1 }, // a double: 3 against 1, this looks won
      { by: ['n', 1], deg: 88, power: 0.9 }, // the egg's last puck comes all the way down
      { by: ['p', 1], deg: 334, power: 1 }, // THE MISTAKE: it stops at the top edge, ours flies off
      { by: ['n', 1], deg: 110, power: 0.85 } // and the egg takes the last one
    ],
    states: [
      {p: [[2.6, 6.4], [4.2, 6.9], [5.8, 6.2]], n: [[3.3, 1.9], [4.3, 2.4], [6, 1.5]]},
      {p: [[2.7556, 2.5802], [4.2, 6.9], [5.8, 6.2]], n: [null, [5.5596, 1.9293], null]},
      {p: [[2.7556, 2.5802], [4.1996, 6.9022], null], n: [null, [4.3337, 6.1123], null]},
      {p: [[2.7556, 2.5802], null, null], n: [null, [3.7755, 0.4443], null]},
      {p: [null, null, null], n: [null, [5.9926, 4.7036], null]}
    ]
  }
}

const SNAP = () => /** @type {any} */ (window).__snap

/** Boot to a quiet player turn on `stageId`, tutorial done, no New! card. */
export const boot = async (ctx, stageId) => {
  await ctx.waitFor(() => !!(/** @type {any} */ (window).__snap?.phase), null, { timeout: 90_000 })
  await ctx.waitFor(() => ['player_turn', 'tap_to_start'].includes(/** @type {any} */ (window).__snap.phase()), null, { timeout: 90_000 })
  await ctx.evaluate(() => { const s = /** @type {any} */ (window).__snap; s.finishTutorial(); s.setLevel(3) })
  await ctx.evaluate((id) => /** @type {any} */ (window).__snap.loadStage(id), stageId)
  await ctx.wait(1200)
  for (let i = 0; i < 3 && await ctx.page.$('.idea-overlay'); i++) { await ctx.page.keyboard.press('Escape'); await ctx.wait(400) }
  await ctx.waitFor(() => /** @type {any} */ (window).__snap.phase() === 'player_turn', null, { timeout: 20_000 })
  const at = await ctx.evaluate(() => /** @type {any} */ (window).__snap.stage())
  if (at !== stageId) throw new Error(`booted into ${at}, wanted ${stageId}`)
}

/**
 * Stages the stories replay on exactly as on w1-1 (same pucks fall, every board
 * at rest within 0.02 u, through the real sim: scripts/preview-video-design/
 * worlds.mts). They let a clip change worlds: another table, frame and egg.
 */
export const REPLAYS = { success: ['w1-1', 'w1-2', 'w5-3'], fail: ['w1-1', 'w1-2', 'w5-3', 'w6-1', 'w6-3'] }

/**
 * Visit a stage off camera (setup only): its "New!" lesson card is seen and
 * gone, its table, frame and egg paintings are loaded, so a later switch to it
 * on camera shows neither a card nor a picture arriving.
 */
export const visit = async (ctx, stageId) => {
  await ctx.evaluate((id) => /** @type {any} */ (window).__snap.loadStage(id), stageId)
  await ctx.wait(1500)
  for (let i = 0; i < 3 && await ctx.page.$('.idea-overlay'); i++) { await ctx.page.keyboard.press('Escape'); await ctx.wait(400) }
  await ctx.waitFor(() => /** @type {any} */ (window).__snap.phase() === 'player_turn', null, { timeout: 20_000 })
  await ctx.wait(800)
}

/**
 * Switch to another stage on camera (record only): a hard cut to `stageId`
 * with the story's board before shot `i`. The stage was visited in setup.
 */
export const switchTo = async (ctx, stageId, story, i) => {
  await ctx.evaluate((id) => /** @type {any} */ (window).__snap.loadStage(id), stageId)
  await stage(ctx, story)
  await cutTo(ctx, story, i)
}

/** Put the story's pucks on the board and hand the egg its written shots. */
export const stage = async (ctx, story) => {
  const ok = await ctx.evaluate(({ player, npc, shots }) => {
    const m = /** @type {any} */ (window).__snap.match()
    const w = m.world
    const place = (owner, spots) => {
      const mine = w.pucks.filter((p) => p.owner === owner)
      mine.forEach((p, i) => {
        if (i < spots.length) { p.x = spots[i][0]; p.y = spots[i][1]; p.vx = 0; p.vy = 0 } else p.alive = false
      })
      return mine.slice(0, spots.length).map((p) => p.id)
    }
    const ids = { p: place('player', player), n: place('npc', npc) }
    w.pucks = w.pucks.filter((p) => p.alive)
    // The egg's written shots, by story index: a cut (cutTo) points the queue
    // at the shots from its beat on, so a clip may skip beats.
    const all = shots.map((s, k) => {
      if (s.by[0] !== 'n') return null
      const a = (s.deg * Math.PI) / 180
      return { k, puckId: ids.n[s.by[1]], vx: Math.cos(a) * s.power * 27, vy: Math.sin(a) * s.power * 27 }
    }).filter(Boolean)
    const clip = /** @type {any} */ (window)
    clip.__clipShots = all
    clip.__clipQueue = all.slice()
    m.brain.decide = () => { const q = clip.__clipQueue.shift(); return q ? { puckId: q.puckId, vx: q.vx, vy: q.vy } : null }
    m.idleSince = 1e9 // no idle lesson in the clip
    ;/** @type {any} */ (window).__clipIds = ids
    return ids
  }, story)
  ctx.log.info(`staged ${JSON.stringify(ok)}`)
}

/**
 * A hard cut: the board jumps to the story's state before shot `i` (exactly
 * where the sim leaves it at rest) and the turn goes to that shot's side, so
 * the glide-out of the last shot and the turn banner are skipped. An egg's
 * turn starts at once: it thinks, aims and shoots its written shot.
 */
export const cutTo = async (ctx, story, i) => {
  const side = story.shots[i]?.by[0] ?? 'p'
  await ctx.evaluate(({ state, side, i }) => {
    const clip = /** @type {any} */ (window)
    clip.__clipQueue = (clip.__clipShots ?? []).filter((q) => q.k >= i)
    const m = /** @type {any} */ (window).__snap.match()
    const w = m.world
    const ids = /** @type {any} */ (window).__clipIds
    m.clearTasks()
    for (const key of ['p', 'n']) {
      ids[key].forEach((id, k) => {
        const p = w.pucks.find((q) => q.id === id)
        const at = state[key][k]
        if (!p) return
        if (!at) { p.alive = false; return }
        Object.assign(p, { x: at[0], y: at[1], vx: 0, vy: 0, falling: false, fallT: 0, alive: true, trail: 0 })
      })
    }
    w.pucks = w.pucks.filter((p) => p.alive)
    w.shot = null
    m.npcArmed = null
    m.beginTurn(side === 'p' ? 'player' : 'npc', false)
    m.idleSince = 1e9
  }, { state: story.states[i], side, i })
}

const puckAt = (ctx, ref) => ctx.evaluate(([side, i]) => {
  const s = /** @type {any} */ (window).__snap
  const id = /** @type {any} */ (window).__clipIds[side][i]
  const p = s.match().world.pucks.find((q) => q.id === id && q.alive && !q.falling)
  return p ? { id, x: p.x, y: p.y } : null
}, ref)

const client = (ctx, x, y) => ctx.evaluate(([x, y]) => /** @type {any} */ (window).__snap.toClient(x, y), [x, y])

/**
 * A player shot as a real drag: press on the puck, pull back opposite the
 * shot over `pullMs`, hold, release. The pull length for the wanted power is
 * read off the game's own aim (power grows linearly with the pull).
 */
export const drag = async (ctx, shot, { pullMs = 750, holdMs = 250 } = {}) => {
  const p = await puckAt(ctx, shot.by)
  if (!p) throw new Error(`no puck ${shot.by}`)
  const a = (shot.deg * Math.PI) / 180
  const bx = -Math.cos(a), by = -Math.sin(a) // the pull goes the other way
  const at = async (d) => client(ctx, p.x + bx * d, p.y + by * d)
  const start = await at(0)
  await ctx.page.mouse.move(start.x, start.y)
  await ctx.page.mouse.down()
  // Two samples of the aim fix the pull length for the wanted power.
  const sample = async (d) => { const c = await at(d); await ctx.page.mouse.move(c.x, c.y); await ctx.wait(1000 / ctx.fps); return (await ctx.evaluate(() => /** @type {any} */ (window).__snap.aim()))?.ratio ?? 0 }
  const frames = Math.max(4, Math.round((pullMs / 1000) * ctx.fps))
  const d1 = 0.5, d2 = 0.8
  const r1 = await sample(d1)
  const r2 = await sample(d2)
  const slope = (r2 - r1) / (d2 - d1)
  const target = shot.power >= 1 ? (1.03 - r1) / slope + d1 : (shot.power - r1) / slope + d1
  for (let f = 1; f <= frames; f++) {
    const t = f / frames
    const ease = 1 - (1 - t) * (1 - t)
    const c = await at(d2 + (target - d2) * ease)
    await ctx.page.mouse.move(c.x, c.y)
    await ctx.wait(1000 / ctx.fps)
  }
  const aim = await ctx.evaluate(() => /** @type {any} */ (window).__snap.aim())
  await ctx.wait(holdMs)
  await ctx.page.mouse.up()
  ctx.log.info(`shot ${shot.by} ${shot.deg}° → ratio ${aim?.ratio?.toFixed(3)} (pull ${target.toFixed(2)} u)`)
}

/** Roll the clip on until the player may shoot again (or the match ends). */
export const untilPlayerTurn = (ctx, timeoutMs = 9000) =>
  ctx.stepUntil(() => ['player_turn', 'game_over'].includes(/** @type {any} */ (window).__snap.phase()), { timeoutMs })

export const state = (ctx) => ctx.evaluate(() => {
  const s = /** @type {any} */ (window).__snap
  const w = s.match().world
  const n = (o) => w.pucks.filter((p) => p.owner === o && p.alive && !p.falling).length
  return `${s.phase()} player ${n('player')} npc ${n('npc')} result ${s.result()}`
})

/** Roll the clip on to `seconds` of video (no-op if already past it). */
export const until = async (ctx, seconds) => {
  const ms = seconds * 1000 - (ctx.frame() / ctx.fps) * 1000
  if (ms > 0) await ctx.wait(ms)
}

export const at = (ctx) => (ctx.frame() / ctx.fps).toFixed(2)
