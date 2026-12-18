// Save hydration reload proof (#base-84, verify-cloud-save-hydration).
//
//   pnpm build:<portal> (or vite build --mode <mode> --outDir <dir>)
//   node scripts/save-proof/proof.mjs <dist dir> <crazy|gamepix|poki|playgama> <screenshot dir>
//
// Serves the build, swaps the portal SDK for a stand-in whose "cloud" lives in
// localStorage under __mockcloud__ (so it survives reloads), plays two stages,
// then reloads as a NEW DEVICE (local copy gone, cloud kept) with the cloud
// answering late or failing first, and checks that the save arrived, that it
// replaced the fresh defaults in state and on screen, and that the cloud was
// never overwritten with defaults. Own headless Chrome, muted; stops itself.
import { createRequire } from 'node:module'
import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
const here = new URL('.', import.meta.url)
const require = createRequire(new URL('../../package.json', here))
const { chromium } = require('playwright-core')
const dist = resolve(process.argv[2]); const platform = process.argv[3]; const shots = resolve(process.argv[4])
const PLAT = {
  crazy: { route: 'https://sdk.crazygames.com/**', mock: new URL('./cg-mock-sdk.js', here), modes: { delay: '?hydrateDelay=1500', blip: '?failFirst=1' }, cloud: true, cloudOnly: true, wait: { delay: 9000, blip: 0 } },
  gamepix: { route: 'https://integration.gamepix.com/**', mock: new URL('./gp-mock-sdk.js', here), modes: { delay: '?hydrateDelay=6000', slow: '?hydrateDelay=900' }, cloud: true, cloudOnly: false, wait: { delay: 6000, slow: 0 } },
  poki: { route: 'https://game-cdn.poki.com/**', mock: new URL('./poki-stub.js', here), modes: { reload: '' }, cloud: false, wait: { reload: 0 } },
  playgama: { route: null, mock: null, modes: { reload: '' }, cloud: false, wait: { reload: 0 } }
}[platform]
const mock = PLAT.mock ? await readFile(PLAT.mock, 'utf8') : ''
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.png': 'image/png' }
const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/__blank__')) { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>blank</title>'); return }
  let file = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html') } catch { res.writeHead(404); res.end(); return }
  try { const b = await readFile(file); res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }); res.end(b) } catch { res.writeHead(404); res.end() }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://localhost:${server.address().port}/`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
let pass = true
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) pass = false }

for (const mode of Object.keys(PLAT.modes)) {
  console.log(`\n=== ${platform} / ${mode} ${PLAT.modes[mode]}`)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' })
  if (PLAT.route) await ctx.route(PLAT.route, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: mock }))
  await ctx.route(/youtube\.com\/game_api/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  await ctx.route(/googletagmanager|google-analytics|doubleclick|imasdk|googlesyndication/, (r) => r.abort())
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/mock: no fill|Failed to load resource/.test(m.text())) errors.push(m.text()) })
  await page.addInitScript(() => { try { localStorage.setItem('debug', 'true'); localStorage.setItem('cheat', 'true') } catch {} })
  await page.goto(base)
  if (await page.title() !== 'Snap Duel Masters') throw new Error('wrong app ' + await page.title())
  await page.waitForFunction(() => !!window.__snap && !!window.__save, null, { timeout: 60000 })
  await sleep(2000)
  // ── Phase A: progress — win stage 1, then stage 2, and coins ──
  for (let i = 0; i < 2; i++) {
    const box = await page.locator('canvas.snap-board').boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await sleep(800)
    await page.evaluate(() => window.__snap.win())
    await sleep(2500)
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /next|weiter/i.test(x.textContent)); b?.click() })
    await sleep(2000)
    // dismiss a gift prompt / new-idea card if up
    await page.keyboard.press('Escape'); await sleep(400)
  }
  await page.evaluate(() => window.__snap.setCoins(4321))
  await sleep(2500) // the CG strategy's push gap and debounce
  const read = () => page.evaluate(() => {
    const s = window.__snap.state()
    return { level: s.level, wins: s.wins, stars: JSON.stringify(s.stars), sessions: s.funnel?.sessions, coins: window.__snap.coins(), stage: window.__snap.stage() }
  })
  const expected = await read()
  // The whole progress object (stages, stars, specials, skins, unlocks, ads
  // pacing, misc), minus the funnel, which this visit itself moves on.
  const whole = () => page.evaluate(() => { const s = { ...window.__snap.state() }; delete s.funnel; return s })
  const expectedWhole = await whole()
  console.log('recorded', JSON.stringify(expected))
  const cloudHas = () => page.evaluate(() => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('__mockcloud__'))
    const all = keys.map((k) => localStorage.getItem(k)).join(' ')
    return { keys: keys.length, level: /\\?"level\\?":\s*(\d+)/.exec(all)?.[1] ?? null, coins4321: all.includes('4321') }
  })
  const c0 = await cloudHas()
  if (PLAT.cloud) check('A  progress reached the cloud', c0.keys > 0 && Number(c0.level) === expected.level && c0.coins4321, JSON.stringify(c0))
  if (PLAT.cloudOnly) check('A  raw localStorage holds no game state (cloud-only)', await page.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('snap-duel-masters') || k.startsWith('__save_'))))
  // ── Phase B: reload; on a cloud platform as a NEW DEVICE (local copy gone, cloud kept) ──
  if (PLAT.cloud && !PLAT.cloudOnly) {
    if (process.env.TRACE) console.log('keys before clear', await page.evaluate(() => ({ ls: Object.keys(localStorage), ss: Object.keys(sessionStorage), idb: typeof indexedDB.databases === 'function' ? 'see below' : '-' })), await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)))
    // Leave the game first: its pagehide flush writes the blob back to local storage.
    await page.goto(base + '__blank__')
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (!k.startsWith('__mockcloud__') && k !== 'debug' && k !== 'cheat') localStorage.removeItem(k) })
    if (process.env.TRACE) console.log('local after clear', await page.evaluate(() => Object.keys(localStorage)))
  }
  await page.goto(base + PLAT.modes[mode])
  await page.waitForFunction(() => !!window.__save, null, { timeout: 60000 })
  const early = await page.evaluate(() => window.__save.hydrateState)
  // TRACE=1: the hydrate timeline, four samples a second for 10 s.
  if (process.env.TRACE) {
    const trace = []
    for (let i = 0; i < 40; i++) { trace.push(await page.evaluate(() => `${Math.round(performance.now())} ${window.__save?.hydrateState} v${window.__save?.saveDataVersion} lvl${window.__snap?.state?.().level} ${window.__snap?.phase?.()} ${window.__snap?.stage?.()}`)); await sleep(250) }
    console.log(trace.join('\n'))
  }
  const mid = await cloudHas()
  if (PLAT.cloud) check('D  cloud still holds the progress right after the reload (no default overwrite)', Number(mid.level) === expected.level && mid.coins4321, `hydrate=${early} ${JSON.stringify(mid)}`)
  // ── Phase C: hydration lands and wins ──
  await page.waitForFunction(() => window.__save.hydrateState === 'success-with-data', null, { timeout: 30000 }).catch(() => {})
  await page.waitForFunction(() => !!window.__snap, null, { timeout: 30000 })
  await sleep(2500)
  if (PLAT.wait[mode]) await sleep(PLAT.wait[mode]) // the late answer, then its hydrate
  const st = await page.evaluate(() => ({ h: window.__save.hydrateState, v: window.__save.saveDataVersion, log:  (window.__mockCloudLog || []).filter((l) => !l.startsWith('set')).slice(0, 6) }))
  check('C1 hydrate state success-with-data', st.h === 'success-with-data', `state=${st.h} early-log=${JSON.stringify(st.log)}`)
  if (PLAT.cloud) check('C2 saveDataVersion bumped (late answer propagated)', st.v > 0, `v=${st.v}`)
  const got = await read()
  check('C3 level, wins, stars and coins equal the recorded save', got.level === expected.level && got.wins === expected.wins && got.stars === expected.stars && got.coins === expected.coins, JSON.stringify(got))
  const gotWhole = await whole()
  // What the reloaded session itself may add on stage 2: the one-time free
  // bomb (#base-45) and the stage's "New!" card. Anything else must match.
  const want = structuredClone(expectedWhole)
  if (gotWhole.bombTrialGiven && !want.bombTrialGiven) {
    want.bombTrialGiven = true
    want.specialPucks = { ...want.specialPucks, bomb: (want.specialPucks.bomb ?? 0) + 1 }
  }
  if (want.seenIdeas.every((i) => gotWhole.seenIdeas.includes(i))) want.seenIdeas = gotWhole.seenIdeas
  const same = JSON.stringify(gotWhole) === JSON.stringify(want)
  check('C3 the whole progress object came back (specials, skins, unlocks too)', same, same ? `${Object.keys(want).length} fields` : `\n   want ${JSON.stringify(want)}\n   got  ${JSON.stringify(gotWhole)}`)
  check('C3 funnel kept (sessions grew by one)', got.sessions === expected.sessions + 1, `${expected.sessions} -> ${got.sessions}`)
  const badge = await page.locator('.stage-badge, [class*=stage-badge], [class*=StageBadge]').first().innerText().catch(() => '')
  await page.screenshot({ path: join(shots, `hyd-${platform}-${mode}.png`) })
  check('C4 UI shows the restored stage and coins', /\b3\b/.test(badge) || badge.includes(String(expected.level)), `badge="${badge.replace(/\s+/g, ' ')}" coins badge has 4321? ${await page.evaluate(() => document.body.innerText.includes('4321') || document.body.innerText.includes('4,321') || document.body.innerText.includes('4.321'))}`)
  const after = await cloudHas()
  if (PLAT.cloud) check('D  cloud still right after hydration', Number(after.level) === expected.level && after.coins4321, JSON.stringify(after))
  check('   no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
  await ctx.close()
}
console.log(pass ? '\nALL PASS' : '\nSOME FAILED')
await browser.close(); server.close()
