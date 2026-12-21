// Egg Snap UI paint audit (roadmap #15, 21 Dec 2026).
//
// Walks every Egg Snap screen on desktop (1280×720) and phone (390×844 @2×)
// through the dev handle `window.__snap`, screenshots each state and runs the
// paint census (`census.js`) in the page: every visible element (and pseudo
// element) drawn by CSS or SVG with no painted image of its own, mapped to its
// Vue component. Each such element is also cropped to its own picture, so the
// report can show it.
//
//   npx vite --port 5391 --strictPort --host 127.0.0.1     (check the <title> is Egg Snap)
//   node tools/ui-audit/snap-audit.mjs                     (→ tools/ui-audit/out/snap/)
//   node tools/ui-audit/snap-report.mjs                    (→ reports/ui-audit-15/index.html)
//
// UI_AUDIT_URL picks another server, ONLY="desktop" or "phone" one view.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const require = createRequire(new URL('../../package.json', import.meta.url))
const { chromium } = require('playwright-core')
const TOOL = dirname(fileURLToPath(import.meta.url))
const OUT = join(TOOL, 'out', 'snap')
rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'shots'), { recursive: true })
mkdirSync(join(OUT, 'crops'), { recursive: true })
const CENSUS = readFileSync(join(TOOL, 'census.js'), 'utf8')
const URL_ = process.env.UI_AUDIT_URL || 'http://127.0.0.1:5391/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const VIEWS = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
const states = []
const errors = []

const runView = async (view) => {
  const ctx = await browser.newContext({ ...VIEWS[view], locale: 'en-US' })
  // Outside hosts only: the dev server serves source files such as pokiPlugin.ts.
  await ctx.route((u) => !/^(127\.0\.0\.1|localhost|\[::1\])$/.test(u.hostname), (r) => r.abort())
  await ctx.addInitScript(CENSUS)
  const page = await ctx.newPage()
  let at = 'boot'
  page.on('pageerror', (e) => errors.push(`${view} @${at}: ${e.message} ${(e.stack ?? '').split('\n').slice(1, 3).join(' | ')}`))
  const S = (fn, arg) => page.evaluate(fn, arg)
  const press = async (key, ms = 500) => { await page.keyboard.press(key); await sleep(ms) }
  const closeAll = async () => {
    for (let i = 0; i < 4 && await page.locator('.model-container:visible, .idea-overlay:visible').count(); i++) await press('Escape', 600)
  }
  const shoot = async (id, label, opts = {}) => {
    await sleep(opts.wait ?? 900)
    const file = `${view}-${id}.png`
    await page.screenshot({ path: join(OUT, 'shots', file) })
    const items = await S(() => window.__census())
    // One crop per element, padded, for the report.
    let k = 0
    for (const it of items) {
      if (it.kinds.includes('ART') || it.w * it.h < 220) continue
      const pad = 6
      const vw = VIEWS[view].viewport.width; const vh = VIEWS[view].viewport.height
      const x = Math.max(0, it.x - pad); const y = Math.max(0, it.y - pad)
      const w = Math.min(vw - x, it.w + pad * 2); const h = Math.min(vh - y, it.h + pad * 2)
      if (w < 6 || h < 6 || w * h > vw * vh * 0.45) continue
      it.crop = `${view}-${id}-${k++}.png`
      await page.screenshot({ path: join(OUT, 'crops', it.crop), clip: { x, y, width: w, height: h } }).catch(() => { it.crop = undefined })
    }
    states.push({ id: `${view}-${id}`, label, view, shot: file, items })
    console.log(`${view}-${id}: ${items.length} census hits`)
  }
  const step = async (name, fn) => { at = name; try { await fn() } catch (e) { errors.push(`${view} ${name}: ${e.message.split('\n')[0]}`); await closeAll().catch(() => {}) } }
  const open = async (sel) => {
    const el = typeof sel === 'string' ? page.locator(sel).first() : sel
    await el.waitFor({ state: 'visible', timeout: 10000 })
    await el.click({ timeout: 4000, force: true })
    await sleep(900)
  }
  const walkTabs = async (id, label) => {
    await shoot(id, label)
    const tabs = page.locator('.model-container').last().locator('[role="tab"]')
    const n = await tabs.count()
    for (let i = 1; i < n; i++) {
      await tabs.nth(i).click({ timeout: 3000, force: true }).catch(() => {})
      const name = (await tabs.nth(i).innerText().catch(() => '')).trim().slice(0, 20)
      await shoot(`${id}-tab${i + 1}`, `${label}, tab "${name}"`)
    }
  }

  // ── A first-time player ────────────────────────────────────────────────
  await page.goto(URL_, { waitUntil: 'domcontentloaded' })
  await sleep(350)
  await page.screenshot({ path: join(OUT, 'shots', `${view}-loader.png`) })
  states.push({ id: `${view}-loader`, label: 'Loading screen', view, shot: `${view}-loader.png`, items: await S(() => window.__census()).catch(() => []) })
  if (await page.title() !== 'Egg Snap') throw new Error(`wrong app on ${URL_}: ${await page.title()}`)
  await page.waitForFunction(() => !!window.__snap && !!document.querySelector('canvas.snap-board') && !document.querySelector('.splash-backdrop:not(.splash-backdrop--out)'), null, { timeout: 180000 })
  await sleep(1800)
  await step('first card', async () => { await shoot('first-card', 'First screen: the "New!" card of stage 1') })
  await step('first hud', async () => {
    await closeAll(); await press('Space', 1200)
    await shoot('first-hud', 'First match, first-time player: the HUD with no menus yet (#16)')
  })
  await step('first win', async () => {
    await S(() => window.__snap.win()); await sleep(2400)
    await shoot('result-first-win', 'Result card after the first win')
  })
  await step('gift', async () => {
    await press('Space', 1500)
    if (await page.locator('.model-container:visible').count()) await shoot('gift', 'First-win gift prompt')
    await closeAll()
  })

  // ── A returning player: every menu unlocked ────────────────────────────
  await S(() => { const s = window.__snap; s.finishTutorial(); s.setLevel(12); s.setCoins(2500); s.addPassXp(350); s.addSpecial('bomb', 2); s.addSpecial('glue', 1); s.addSpecial('orbit', 1) })
  await step('stage', async () => {
    await S(() => window.__snap.loadStage('w2-4')); await sleep(1500); await closeAll(); await sleep(800)
    await shoot('match-hud', 'In a match, every menu unlocked (stage w2-4, specials bar)')
  })
  await step('lose', async () => {
    await S(() => window.__snap.lose()); await sleep(2600)
    await shoot('result-lose', 'Result card after a loss')
  })
  await step('win', async () => {
    await S(() => window.__snap.loadStage('w2-2')); await sleep(1500); await closeAll()
    await S(() => window.__snap.win()); await sleep(2600)
    await shoot('result-win', 'Result card after a win')
  })
  await step('meta dialogs', async () => {
    // The meta row is up between matches only (before the first pull of a
    // session the player opens, or behind the result card): open its dialogs
    // from the DOM while the result card covers it.
    await S(() => window.__snap.loadStage('w2-3')); await sleep(1500); await closeAll()
    await S(() => window.__snap.lose()); await sleep(2600)
    // "Stages" leaves the card for the map and rebuilds the board unstarted:
    // the meta row is up behind the map; close the map without starting.
    await page.locator('.result__buttons button').first().click({ force: true }); await sleep(1400)
    await S(() => document.querySelector('.model-container .fm-close, .model-container [aria-label="Close"]')?.click()); await sleep(900)
    await shoot('meta-row', 'Between matches: the meta row (achievements, pass, daily, video)')
    for (const [sel, id, label] of [
      ['.snap-ach-btn', 'achievements', 'Achievements'],
      ['.battle-pass-btn', 'pass', 'Egg pass (battle pass)'],
      ['.daily-rewards-btn', 'daily', 'Daily rewards']
    ]) {
      if (!await page.locator(sel).count()) { errors.push(`${view}: ${sel} not in the DOM`); continue }
      await S((sel) => document.querySelector(sel).click(), sel); await sleep(1000)
      await walkTabs(id, label)
      await press('Escape', 700)
    }
    await closeAll()
  })
  await step('hud dialogs', async () => {
    await S(() => window.__snap.loadStage('w3-1')); await sleep(1500); await closeAll(); await sleep(600)
    await shoot('match-w3', 'In a match, world 3 (Frozen Pond)')
    await open('.shop-btn'); await walkTabs('shop', 'Shop'); await closeAll()
    await open('.snap-corner.is-left .map-btn:not(.mode-btn)'); await shoot('map', 'Stage map'); await closeAll()
    await open('.snap-corner.is-left .mode-btn'); await shoot('modes', 'Game modes'); await closeAll()
    await open(page.locator('.snap-corner.is-left > button').last()); await walkTabs('options', 'Options'); await closeAll()
    if (await page.locator('.hud-rank-btn').count()) { await open('.hud-rank-btn'); await shoot('leaderboard', 'Leaderboard'); await closeAll() }
  })
  await step('boss', async () => {
    await S(() => window.__snap.loadStage('w1-5')); await sleep(900)
    await shoot('boss-intro', 'Boss intro (Big Yolk)', { wait: 300 })
    await sleep(2500); await closeAll(); await sleep(800)
    await shoot('boss-hud', 'Boss match HUD')
  })
  await step('ouch', async () => {
    await S(() => window.__snap.ouch(3)); await shoot('ouch', '"Ouch ×3" callout', { wait: 600 })
  })
  await step('idea', async () => {
    await S(() => window.__snap.showIdea('w4_4')); await shoot('idea-w4', '"New!" lesson card (world 4)', { wait: 1400 }); await closeAll()
  })
  await step('versus', async () => {
    await open('.snap-corner.is-left .mode-btn')
    await page.locator('.mode-card.is-versus').click({ force: true }); await sleep(900)
    await shoot('versus-arenas', 'Two players: arena picker')
    await page.locator('.arena-card:not(.is-locked)').first().click({ force: true }); await sleep(2600)
    await shoot('versus-match', 'Two players: match on one device')
    await S(() => window.__snap.win()); await sleep(2600)
    await shoot('versus-result', 'Two players: round result')
    await closeAll()
  })
  await step('lobby', async () => {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => !!window.__snap && !!document.querySelector('.mode-btn'), null, { timeout: 120000 })
    await sleep(1500); await closeAll()
    await open('.snap-corner.is-left .mode-btn')
    const friend = page.locator('.mode-card.is-friend')
    if (await friend.count()) { await friend.click({ force: true }); await sleep(1200); await shoot('lobby', 'Play a friend: lobby') }
    await closeAll()
  })
  await ctx.close()
}

try {
  for (const view of Object.keys(VIEWS)) {
    if (process.env.ONLY && process.env.ONLY !== view) continue
    await runView(view)
  }
} finally {
  await browser.close()
}
writeFileSync(join(OUT, 'states.json'), JSON.stringify({ at: new Date().toISOString(), url: URL_, states, errors }, null, 1))
console.log(`${states.length} states, ${errors.length} harness notes`)
for (const e of errors) console.log('  !', e)
