// i18n fit sweep (#base-83): every locale × three viewports (desktop 1280×720,
// phone portrait 320×658, phone landscape 740×360) × every Snap screen (HUD,
// shop and its tabs, map, modes, options and its tabs, result, gift prompt,
// "New!" card, a loss). Flags text that spills out of its button or panel,
// leaves the screen where no scroller can bring it back, is cut by an
// ellipsis, or sits under another element in the top dialog.
//
//   vite build --base=./ --outDir <dir>          (the plain web build follows
//                                                 the browser language)
//   node scripts/i18n-sweep/sweep.mjs <dir> <out dir>
//   LOCALES="de ja" SHOOT="ja" PAR=4 node scripts/i18n-sweep/sweep.mjs ...
//
// Screenshots: every screen for the SHOOT locales, any screen with an issue
// for the rest. results.json holds every finding. Own headless Chrome, muted.
import { createRequire } from 'node:module'
import http from 'node:http'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
const require = createRequire(new URL('../../package.json', import.meta.url))
const { chromium } = require('playwright-core')
const dist = resolve(process.argv[2] ?? 'dist'); const out = resolve(process.argv[3] ?? 'i18n-sweep-out')
await (await import('node:fs/promises')).mkdir(out, { recursive: true })
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf' }
const server = http.createServer(async (req, res) => {
  let file = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html') } catch { res.writeHead(404); res.end(); return }
  try { const b = await readFile(file); res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }); res.end(b) } catch { res.writeHead(404); res.end() }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://localhost:${server.address().port}/`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const LOCALES = (process.env.LOCALES ?? 'ar de en es fr hi id it ja kk ko nl pl pt ru th tr uk uz vi zh').split(' ')
const SHOOT = new Set((process.env.SHOOT ?? 'ar ja zh ko th hi de ru').split(' '))
const VIEWS = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  portrait: { viewport: { width: 320, height: 658 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 740, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
}
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })

const AUDIT = () => {
  const issues = []
  const vw = innerWidth; const vh = innerHeight
  const visible = (el) => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05 }
  const container = (el) => {
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p)
      if (p.tagName === 'BUTTON' || p.getAttribute('role') === 'tab' || p.classList.contains('model-container') || /hidden|clip|auto|scroll/.test(cs.overflowX + cs.overflowY)) return p
    }
    return null
  }
  // With a dialog open, only its own text can be covered in a way that matters
  // (the HUD behind its backdrop is meant to be covered).
  const dialogs = [...document.querySelectorAll('.model-container')].filter((d) => d.getBoundingClientRect().width > 0)
  const topDialog = dialogs[dialogs.length - 1] ?? null
  const overlay = document.querySelector('.idea-overlay, .result')
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent.trim()
    if (!text || text.length < 2) continue
    const el = n.parentElement
    // .map-node__new is a sticker meant to sit over its node's edge.
    if (!el || el.closest('[aria-hidden="true"], script, style, noscript, .splash-backdrop, .map-node__new, .special-btn__try, .sr-only')) continue
    let hidden = false
    for (let p = el; p; p = p.parentElement) if (!visible(p)) { hidden = true; break }
    if (hidden) continue
    const range = document.createRange(); range.selectNodeContents(n)
    const r = range.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) continue
    const label = text.slice(0, 40)
    if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
      // Below the fold inside a scroller that is on screen and can scroll: reachable.
      let reachable = false
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p)
        if (/auto|scroll/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) {
          const pr = p.getBoundingClientRect()
          if (pr.top >= -1 && pr.bottom <= vh + 1 && r.left >= -1 && r.right <= vw + 1) reachable = true
          break
        }
      }
      if (!reachable) issues.push({ kind: 'off-screen', text: label, r: [r.left, r.top, r.right, r.bottom].map(Math.round) })
    }
    const c = container(el)
    if (c) {
      const cr = c.getBoundingClientRect()
      const cs = getComputedStyle(c)
      const scrolls = /auto|scroll/.test(cs.overflowX + cs.overflowY)
      // A scroller may hold more than it shows; only its horizontal spill counts.
      const over = Math.max(cr.left - r.left, r.right - cr.right, scrolls ? 0 : cr.top - r.top, scrolls ? 0 : r.bottom - cr.bottom)
      if (over > 2) issues.push({ kind: 'spills', text: label, by: Math.round(over), box: (c.className && typeof c.className === 'string' ? c.className : c.tagName).split(' ').slice(0, 2).join('.') })
    }
    // Covered: the topmost element at the text's ends or centre is something else.
    const my = (r.top + r.bottom) / 2
    // Only the part of the text its scroller shows can be covered.
    let clip = { left: 0, top: 0, right: vw, bottom: vh }
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p)
      if (/auto|scroll|hidden/.test(cs.overflowY)) { const pr = p.getBoundingClientRect(); clip = { left: Math.max(clip.left, pr.left), top: Math.max(clip.top, pr.top), right: Math.min(clip.right, pr.right), bottom: Math.min(clip.bottom, pr.bottom) } }
    }
    const coverScope = topDialog ?? overlay
    if (!coverScope || coverScope.contains(el)) for (const x of [r.left + 2, (r.left + r.right) / 2, r.right - 2]) {
      if (x < clip.left || x > clip.right || my < clip.top || my > clip.bottom) continue
      const top = document.elementFromPoint(x, my)
      if (top && !el.contains(top) && !top.contains(el) && !top.closest('.splash-backdrop, .snap-input')) {
        const cls = (typeof top.className === 'string' ? top.className : top.tagName).split(' ').slice(0, 2).join('.')
        issues.push({ kind: 'covered', text: label, by: cls })
        break
      }
    }
    const ecs = getComputedStyle(el)
    if (ecs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) issues.push({ kind: 'ellipsis', text: label })
  }
  return issues
}

const runOne = async (loc, view) => {
  const ctx = await browser.newContext({ ...VIEWS[view], locale: loc })
  await ctx.route(/googletagmanager|google-analytics|doubleclick|imasdk|googlesyndication|crazygames|poki|gamepix|playgama/, (r) => r.abort())
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const res = { loc, view, screens: {}, errors, dir: '', lang: '' }
  const snap = async (name) => {
    await sleep(900)
    const issues = await page.evaluate(AUDIT)
    res.screens[name] = issues
    if (SHOOT.has(loc) || issues.length) await page.screenshot({ path: join(out, `${loc}-${view}-${name}.png`) })
  }
  const press = async (key) => { await page.keyboard.press(key); await sleep(500) }
  /** Open a dialog by its button, snap it and every tab of it (the TOP dialog's tabs). */
  const walkDialog = async (opener, name) => {
    const btn = typeof opener === 'string' ? page.locator(opener).first() : opener
    try { await btn.waitFor({ state: 'visible', timeout: 12000 }) } catch { return false }
    await btn.click({ timeout: 3000 }).catch(() => {})
    try { await page.locator('.model-container').last().waitFor({ state: 'visible', timeout: 12000 }) } catch { return false }
    await snap(name)
    const tabs = page.locator('.model-container').last().locator('[role="tab"]')
    const n = await tabs.count()
    for (let i = 1; i < n; i++) { await tabs.nth(i).click({ timeout: 3000 }).catch(() => {}); await snap(`${name}-tab${i + 1}`) }
    await press('Escape')
    await page.locator('.model-container').last().waitFor({ state: 'hidden', timeout: 4000 }).catch(() => {})
    return true
  }
  const clickSel = async (sel) => { const el = page.locator(sel).first(); if (await el.count()) { await el.click({ timeout: 3000 }).catch(() => {}); return true } return false }
  try {
    await page.goto(base)
    if (await page.title() !== 'Egg Snap') throw new Error('wrong app')
    await page.waitForFunction(() => !!window.__snap && !!document.querySelector('canvas.snap-board') && !document.querySelector('.splash-backdrop:not(.splash-backdrop--out)'), null, { timeout: 60000 })
    await sleep(1800)
    // Every menu on screen: they unlock with stages won (roadmap #16).
    await page.evaluate(() => window.__snap.setLevel(9))
    await sleep(500)
    res.dir = await page.evaluate(() => document.documentElement.dir)
    res.lang = await page.evaluate(() => document.documentElement.lang)
    await snap('hud')
    await walkDialog('.shop-btn', 'shop')
    await walkDialog('.snap-corner.is-left .map-btn:not(.mode-btn)', 'map')
    await walkDialog('.snap-corner.is-left .mode-btn', 'modes')
    await walkDialog(page.locator('.snap-corner.is-left > button').last(), 'options')
    const box = await page.locator('canvas.snap-board').boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await sleep(700)
    await page.evaluate(() => window.__snap.win())
    await sleep(2600)
    await snap('result')
    await sleep(600)
    await press('Space')
    await sleep(1500)
    await snap('after-next')
    await press('Escape')
    await sleep(800)
    await snap('stage2')
    if (!res.screens.shop) {
      // The gift prompt or the "New!" card may still be up over the button.
      for (let i = 0; i < 3 && await page.locator('.model-container:visible, .idea-overlay:visible').count(); i++) await press('Escape')
      await walkDialog('.shop-btn', 'shop')
    }
    await page.evaluate(() => window.__snap.lose())
    await sleep(2600)
    await snap('lose')
  } catch (e) { errors.push('harness: ' + e.message) }
  await ctx.close()
  return res
}

const jobs = []
for (const loc of LOCALES) for (const view of Object.keys(VIEWS)) jobs.push([loc, view])
const results = []
const N = Number(process.env.PAR ?? 4)
let next = 0
await Promise.all(Array.from({ length: N }, async () => {
  while (next < jobs.length) {
    const [loc, view] = jobs[next++]
    const r = await runOne(loc, view)
    results.push(r)
    const count = Object.values(r.screens).reduce((a, s) => a + s.length, 0)
    console.log(`${loc} ${view}: ${Object.keys(r.screens).length} screens, ${count} issues${r.errors.length ? ', errors: ' + r.errors.join(' | ').slice(0, 160) : ''} dir=${r.dir} lang=${r.lang}`)
  }
}))
await writeFile(join(out, 'results.json'), JSON.stringify(results, null, 1))
await browser.close(); server.close()
