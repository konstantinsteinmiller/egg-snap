// The contact sheet of every indicator the 3D table draws, on pale, dark and board ground, at four moments.
//   pnpm dev --port 5391   then   node tools/view3d/marks.mjs <out.png> [port]
import { chromium } from 'playwright-core'
const [,, out = 'marks.png', port = '5391'] = process.argv
const b = await chromium.launch({ channel: 'chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1230, height: 1070 }, deviceScaleFactor: 1.6 })
p.on('pageerror', (e) => console.error(e.message)); p.on('console', (m) => { if (m.type() === 'error') console.error(m.text()) })
await p.goto(`http://localhost:${port}/tools/view3d/marks.html`)
await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 })
await p.screenshot({ path: out }); await b.close()
