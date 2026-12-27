// The 30 hatchlings as pictures (result card, album), out of their 3D models: node tools/blender/hatch-art.mjs --port <vite port> [NN …]
// → public/images/snap/hatch/NN.webp. Run it again after changing a hatch-* model (tools/blender/hatchlings.py).
import fs from 'node:fs'; import { createRequire } from 'node:module'
const { chromium } = createRequire(new URL('../../package.json', import.meta.url))('playwright-core')
const a = process.argv.slice(2), p = a.indexOf('--port'), port = a.splice(p, 2)[1], ids = a.length ? a : Array.from({ length: 30 }, (_, i) => String(i + 1).padStart(2, '0'))
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), page = await b.newPage(); page.on('pageerror', (e) => console.log('ERR', e.message))
await page.goto(`http://localhost:${port}/tools/blender/hatch-art.html`); await page.waitForFunction(() => document.title === 'ready')
let sum = 0; for (const n of ids) { const url = await page.evaluate((id) => window.picture(id, 400), `hatch-${n}`), buf = Buffer.from(url.split(',')[1], 'base64'); sum += buf.length; fs.writeFileSync(new URL(`../../public/images/snap/hatch/${n}.webp`, import.meta.url), buf) }
await b.close(); console.log(`${ids.length} pictures, ${Math.round(sum / 1024)} kB`)
