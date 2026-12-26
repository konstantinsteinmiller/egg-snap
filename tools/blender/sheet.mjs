// Photographs tools/blender/sheet.html: node tools/blender/sheet.mjs <out.png> "<query>" [more out/query pairs] --port <vite port>
import { createRequire } from 'node:module'
const require = createRequire(new URL('../../package.json', import.meta.url))
const { chromium } = require('playwright-core')
const a = process.argv.slice(2); const p = a.indexOf('--port'); const port = a.splice(p, 2)[1]
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
await Promise.all(Array.from({ length: a.length / 2 }, async (_, i) => {
  const page = await b.newPage({ viewport: { width: 1800, height: 1200 } }); page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)) })
  await page.goto(`http://localhost:${port}/tools/blender/sheet.html?${a[i * 2 + 1]}`); await page.waitForFunction(() => document.title === 'ready', null, { timeout: 45000 }).catch(() => console.log('not ready', a[i * 2]))
  await page.locator('#c').screenshot({ path: a[i * 2] })
}))
await b.close()
