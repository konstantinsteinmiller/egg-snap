// Portal build smoke + QA (#base-88, #base-90). Boots a BUILT bundle under a
// portal-like hostname with a stand-in SDK that logs every call, then:
//   - size: total bytes, file count, the biggest files, bytes downloaded until
//     the first gameplayStart (CrazyGames' "initial download");
//   - requests to any host other than the game's own and the portal SDK's;
//   - console errors and page errors;
//   - the SDK lifecycle: loading start/stop, gameplay start/stop around the
//     result card, happytime on a win, and every ad call;
//   - one real shot (mouse drag) on desktop, the result card, Next;
//   - screenshots on desktop 1280×720, CrazyGames' 1080×607, phone portrait
//     390×844 and phone landscape 844×390 (touch + mobile UA);
//   - visible copy that still names the donor game.
//
//   node scripts/portal-qa/qa.mjs <dist> <crazy|poki|gamepix|playgama|itch|wavedash|gamemonetize> <out dir>
//
// Own headless Chrome, muted. The debug handle (`window.__snap`) exists on
// localhost only, so the desktop run that plays the result flow is served under
// a routed http://localhost URL (nothing listens there: Playwright answers).
// The other views boot under the portal hostname with no handle.
import { createRequire } from 'node:module'
import { readFile, readdir, stat, mkdir, writeFile } from 'node:fs/promises'
import { extname, join, resolve, relative } from 'node:path'
const require = createRequire(new URL('../../package.json', import.meta.url))
const { chromium } = require('playwright-core')

const dist = resolve(process.argv[2]); const platform = process.argv[3]; const out = resolve(process.argv[4] ?? 'portal-qa-out')
await mkdir(out, { recursive: true })

// The stand-in SDKs: each logs to window.__sdkLog as { k, t }.
const LOG = `window.__sdkLog = []; const __log = (k) => window.__sdkLog.push({ k, t: Math.round(performance.now()) });
  const __any = (name) => new Proxy(function () { __log(name); return Promise.resolve(undefined) }, { get (t, k) { if (k === 'then') return undefined; return __any(name + '.' + String(k)) } });
  const __wrap = (o, name) => new Proxy(o, { get (t, k) { if (k in t) return t[k]; if (k === 'then') return undefined; return __any(name + '.' + String(k)) } });`
const SDKS = {
  crazy: {
    host: 'https://game-files.crazygames.com/snap-duel/',
    sdk: 'https://sdk.crazygames.com/**',
    body: `;(() => { ${LOG}
      const store = {}
      const SDK = __wrap({ environment: 'crazygames', isQaTool: false,
        init: async () => { __log('init'); await new Promise((r) => setTimeout(r, 120)) },
        data: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] }, clear: () => {} },
        game: __wrap({ settings: { disableChat: false, muteAudio: false }, isMuted: false, isInstantMultiplayer: false,
          addSettingsChangeListener () {}, addMuteListener () {},
          gameplayStart: () => __log('gameplayStart'), gameplayStop: () => __log('gameplayStop'),
          loadingStart: () => __log('loadingStart'), loadingStop: () => __log('loadingStop'),
          happytime: () => __log('happytime') }, 'game'),
        ad: __wrap({ hasAdblock: async () => false, requestAd: (type, cb) => { __log('ad.requestAd:' + type); setTimeout(() => cb?.adError?.('no fill'), 50) } }, 'ad'),
        user: __wrap({ getUser: async () => null, systemInfo: { countryCode: 'US', locale: 'en-US', device: { type: 'desktop' } }, getSystemInfo: () => ({ countryCode: 'US', locale: 'en-US', device: { type: 'desktop' } }), isUserAccountAvailable: false, addAuthListener () {} }, 'user')
      }, 'SDK')
      window.CrazyGames = { SDK }
    })()`
  },
  poki: {
    host: 'https://games.poki.com/snap-duel/',
    sdk: 'https://game-cdn.poki.com/**',
    body: `;(() => { ${LOG}
      window.PokiSDK = __wrap({ init: () => { __log('init'); return Promise.resolve() },
        gameLoadingFinished: () => __log('loadingStop'), gameplayStart: () => __log('gameplayStart'), gameplayStop: () => __log('gameplayStop'),
        commercialBreak: () => { __log('ad.commercialBreak'); return Promise.resolve() }, rewardedBreak: () => { __log('ad.rewardedBreak'); return Promise.resolve(false) },
        getLanguage: () => 'en', isAdBlocked: () => false }, 'PokiSDK')
    })()`
  },
  gamepix: { host: 'https://play.gamepix.com/snap-duel/', sdk: 'https://integration.gamepix.com/**', body: null },
  playgama: { host: 'https://playgama.com/snap-duel/', sdk: null, body: null },
  gamemonetize: { host: 'https://html5.gamemonetize.co/snap-duel/', sdk: null, body: null },
  itch: { host: 'https://html-classic.itch.zone/html/snap-duel/', sdk: null, body: null },
  wavedash: { host: 'https://wavedash.gg/play/snap-duel/', sdk: null, body: null }
}
const P = SDKS[platform]
if (!P) throw new Error('unknown platform ' + platform)
if (platform === 'gamepix') P.body = await readFile(new URL('../save-proof/gp-mock-sdk.js', import.meta.url), 'utf8')

// ── Size ──
const files = []
const walk = async (d) => { for (const e of await readdir(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) await walk(p); else files.push({ p: relative(dist, p).replace(/\\/g, '/'), b: (await stat(p)).size }) } }
await walk(dist)
const totalBytes = files.reduce((a, f) => a + f.b, 0)
const report = { platform, dist, files: files.length, totalMB: +(totalBytes / 1e6).toFixed(2), biggest: [...files].sort((a, b) => b.b - a.b).slice(0, 8).map((f) => `${f.p} ${(f.b / 1e6).toFixed(2)} MB`), runs: [] }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const VIEWS = [
  { name: 'desktop', viewport: { width: 1280, height: 720 }, play: true },
  { name: 'cg-1080x607', viewport: { width: 1080, height: 607 } },
  { name: 'portrait', viewport: { width: 390, height: 844 }, mobile: true },
  { name: 'landscape', viewport: { width: 844, height: 390 }, mobile: true }
]
const DONOR = /merge legions|legion|garrison|war chest/i

try {
  for (const v of VIEWS) {
    const ctx = await browser.newContext({
      viewport: v.viewport, locale: 'en-US',
      ...(v.mobile ? { isMobile: true, hasTouch: true, userAgent: MOBILE_UA, deviceScaleFactor: 3 } : {})
    })
    const run = { view: v.name, external: new Set(), errors: [], bytesUntilStart: null, log: [], notes: [] }
    let bytes = 0
    const own = new URL(v.play ? 'http://localhost:4599/snap-duel/' : P.host)
    await ctx.route(`${own.origin}/**`, async (r) => {
      const u = new URL(r.request().url())
      if (!u.pathname.startsWith(own.pathname)) return r.fulfill({ status: 404, body: '' })
      let f = join(dist, decodeURIComponent(u.pathname.slice(own.pathname.length)) || 'index.html')
      try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html') } catch { return r.fulfill({ status: 404, body: '' }) }
      const body = await readFile(f)
      bytes += body.length
      return r.fulfill({ status: 200, contentType: MIME[extname(f)] ?? 'application/octet-stream', body })
    })
    if (P.sdk && P.body) await ctx.route(P.sdk, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: P.body }))
    // Everything else is recorded, then refused (a QA console shows it either way).
    await ctx.route((url) => !url.href.startsWith(own.origin) && !(P.sdk && new RegExp(P.sdk.replace(/[.]/g, '\\.').replace(/\*\*/g, '.*')).test(url.href)) && !url.href.startsWith('data:') && !url.href.startsWith('blob:'), (r) => {
      run.external.add(new URL(r.request().url()).host); return r.abort()
    })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => run.errors.push('pageerror: ' + e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED|no fill/.test(m.text())) run.errors.push(m.text().slice(0, 200)) })
    await page.addInitScript(() => { try { localStorage.setItem('debug', 'true'); localStorage.setItem('cheat', 'true') } catch {} })
    const t0 = Date.now()
    await page.goto(own.href + 'index.html')
    run.title = await page.title()
    try {
      await page.waitForFunction((needHandle) => (!needHandle || !!window.__snap) && !!document.querySelector('canvas.snap-board'), !!v.play, { timeout: 90000 })
    } catch (e) {
      await page.screenshot({ path: join(out, `${platform}-${v.name}-STUCK.png`) })
      console.log('STUCK', v.name, 'errors:', run.errors.slice(0, 5), 'external:', [...run.external], 'sdk:', await page.evaluate(() => (window.__sdkLog ?? []).map((e) => e.k)))
      throw e
    }
    run.secondsToBoard = +((Date.now() - t0) / 1000).toFixed(1)
    // ≈ CrazyGames' "initial download": the first gameplayStart fires as the loader goes.
    run.bytesAtBoard = bytes
    await sleep(2500)
    const visible = await page.evaluate(() => document.body.innerText)
    const donor = visible.split('\n').filter((l) => /merge legions|legion|garrison|war chest/i.test(l))
    if (donor.length) run.notes.push('donor copy on screen: ' + donor.slice(0, 3).join(' | '))
    await page.screenshot({ path: join(out, `${platform}-${v.name}-board.png`) })
    if (v.play) {
      // One real shot: pull a near puck back and release.
      const box = await page.locator('canvas.snap-board').boundingBox()
      // A tap first (it closes stage 1's "New!" card, which holds the match), then pull the middle puck straight
      // back by 2.5 board units, as a player would. Up to three tries.
      if (process.env.QA_NOTAP) await sleep(Number(process.env.QA_NOTAP))
      else { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(1500) }
      const shot0 = await page.evaluate(() => window.__snap.playerPucks().length)
      let seen = []
      for (let attempt = 0; attempt < 3 && !seen.includes('player_launched'); attempt++) {
        const ends = await page.evaluate(() => {
          const u = window.__snap.playerPucks().sort((a, b) => a.x - b.x)[2]
          return u ? [window.__snap.toClient(u.x, u.y), window.__snap.toClient(u.x + 0.05, u.y + 2.5)] : null
        })
        const [from, to] = ends ?? [{ x: box.x + box.width / 2, y: box.y + box.height * 0.86 }, { x: box.x + box.width / 2, y: box.y + box.height * 1.1 }]
        await page.mouse.move(from.x, from.y)
        await page.mouse.down()
        for (let i = 1; i <= 8; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 8, from.y + (to.y - from.y) * i / 8); await sleep(16) }
        await sleep(120)
        run.aimMid = await page.evaluate(() => { const a = window.__snap.aim?.(); return a ? JSON.stringify(a).slice(0, 120) : String(a) })
        if (process.env.QA_DEBUG) await page.screenshot({ path: join(out, `${platform}-${v.name}-middrag.png`) })
        await page.mouse.up()
        if (attempt === 0) run.bytesUntilStart = bytes
        seen = []
        for (let i = 0; i < 40; i++) { const ph = await page.evaluate(() => window.__snap.phase()); if (seen.at(-1) !== ph) seen.push(ph); await sleep(100) }
        run.notes.push(`try ${attempt + 1}: ${seen.join('>')}`)
      }
      run.phaseAfterShot = seen.join('>')
      run.shotFired = seen.includes('player_launched')
      run.notes.push(`player pucks before the shot: ${shot0}`)
      await page.evaluate(() => window.__snap.win())
      await page.waitForSelector('.result__buttons', { timeout: 15000 })
      await sleep(1200)
      await page.screenshot({ path: join(out, `${platform}-${v.name}-result.png`) })
      const nextBtn = page.locator('.result__buttons button').last()
      await nextBtn.click()
      await sleep(1500)
      for (let i = 0; i < 3 && await page.locator('.model-container:visible').count(); i++) { await page.keyboard.press('Escape'); await sleep(700) }
      // The next stage's "New!" card: a player taps it away.
      if (await page.locator('.idea-overlay:visible').count()) { run.notes.push('New! card shown after Next'); await sleep(900); await page.keyboard.press('Space') }
      await sleep(1500)
      run.phaseAfterNext = await page.evaluate(() => window.__snap.phase())
      // Modes: is online play offered?
      const modeBtn = page.locator('.snap-corner.is-left .mode-btn').first()
      if (await modeBtn.count()) {
        await modeBtn.click(); await sleep(900)
        run.modesText = (await page.locator('.model-container').last().innerText()).replace(/\s+/g, ' ').slice(0, 200)
        await page.screenshot({ path: join(out, `${platform}-${v.name}-modes.png`) })
        // Local 2-player: the versus card, then the first open arena.
        await page.locator('.mode-card.is-versus').click(); await sleep(700)
        await page.locator('.arena-card:not(.is-locked)').first().click().catch(() => {}); await sleep(2500)
        run.versus = await page.evaluate(() => { const v = window.__snap.versus?.(); return v ? `arena ${v.arenaId ?? '?'}, phase ${window.__snap.phase()}, side ${window.__snap.activeSide?.()}` : null })
        await page.screenshot({ path: join(out, `${platform}-${v.name}-versus.png`) })
        if (!run.versus) await page.keyboard.press('Escape')
        await sleep(600)
      }
    }
    run.log = await page.evaluate(() => (window.__sdkLog ?? []).map((e) => e.k))
    run.external = [...run.external]
    report.runs.push(run)
    await ctx.close()
  }
} finally { await browser.close() }

await writeFile(join(out, `${platform}-qa.json`), JSON.stringify(report, null, 2))
console.log(`${platform}: ${report.files} files, ${report.totalMB} MB`)
for (const r of report.runs) {
  console.log(`\n[${r.view}] title="${r.title}" board in ${r.secondsToBoard}s, ${(r.bytesAtBoard / 1e6).toFixed(2)} MB fetched by then` + (r.bytesUntilStart != null ? `, ${(r.bytesUntilStart / 1e6).toFixed(2)} MB by the first shot` : ''))
  console.log('  sdk:', r.log.join(' → ') || '(none)')
  if (r.phaseAfterShot) console.log('  after shot:', r.phaseAfterShot, r.shotFired ? '(fired)' : '(NOT fired)', '| after Next:', r.phaseAfterNext)
  if (r.aimMid) console.log('  aim mid-drag:', r.aimMid)
  if (r.modesText) console.log('  modes:', r.modesText)
  if (r.view === 'desktop') console.log('  local 2-player:', r.versus ?? 'NOT STARTED')
  console.log('  external hosts:', r.external.join(', ') || 'none')
  console.log('  errors:', r.errors.length ? r.errors.slice(0, 4).join(' || ') : 'none')
  for (const n of r.notes) console.log('  NOTE', n)
}
